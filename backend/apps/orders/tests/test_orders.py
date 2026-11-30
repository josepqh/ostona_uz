from unittest import mock

import pytest
from django.test import override_settings

from apps.catalog.models import ProductVariant
from apps.orders import services
from apps.orders.models import Order, PromoCode
from tests.factories import PromoFactory, UserFactory

URL = "/api/v1/orders/"


def payload(**over):
    data = {
        "items": [{"variant": "OST-BODOM-WH", "qty": 2}],
        "name": "Rustam Karimov",
        "phone": "90 123 45 67",
        "delivery": "courier",
        "street": "Amir Temur 15",
        "payment": "cash",
        "agree": True,
    }
    return {**data, **over}


def stock(sku):
    return ProductVariant.objects.get(sku=sku).stock


# ---- quote: same rules as frontend/src/cart.test.ts ----


@pytest.mark.django_db
class TestQuote:
    def q(self, api, **body):
        return api.post("/api/v1/checkout/quote/", {"items": [{"variant": "OST-IPAK-GR", "qty": 1}], **body}, format="json")

    def test_free_courier_above_threshold_and_paid_regional(self, api, sofa):
        assert self.q(api).json()["delivery"] == 0
        assert self.q(api, delivery="regional").json()["delivery"] == 350_000

    def test_assembly_three_percent_unless_free_or_pickup(self, api, sofa):
        assert self.q(api, assembly=True).json()["assembly"] == 0
        assert self.q(api, assembly=True, delivery="regional").json()["assembly"] == 435_000
        assert self.q(api, assembly=True, delivery="pickup").json()["assembly"] == 0

    def test_courier_below_threshold_and_minimum_assembly(self, api, product):
        r = api.post("/api/v1/checkout/quote/", {"items": [{"variant": "OST-BODOM-WH", "qty": 1}], "assembly": True}, format="json").json()
        assert (r["delivery"], r["assembly"], r["total"]) == (150_000, 100_000, 1_890_000 + 250_000)

    def test_promo_states(self, api, sofa, product):
        PromoFactory()
        ok = self.q(api, promo=" ostona10 ").json()
        assert (ok["promo_status"], ok["discount"]) == ("ok", 1_450_000)
        assert self.q(api, promo="NOPE").json()["promo_status"] == "unknown"
        small = api.post(
            "/api/v1/checkout/quote/", {"items": [{"variant": "OST-BODOM-WH", "qty": 1}], "promo": "OSTONA10"}, format="json"
        ).json()
        assert (small["promo_status"], small["promo_min"], small["discount"]) == ("min", 3_000_000, 0)

    def test_unknown_variant_is_conflict(self, api, product):
        r = api.post("/api/v1/checkout/quote/", {"items": [{"variant": "NOPE", "qty": 1}]}, format="json")
        assert r.status_code == 409 and r.json()["fields"] == {"items": ["NOPE"]}


# ---- placing orders ----


@pytest.mark.django_db(transaction=True)
class TestPlaceOrder:
    def test_creates_order_with_server_prices_and_reserves_stock(self, api, product):
        r = api.post(URL, payload(items=[{"variant": "OST-BODOM-WH", "qty": 2, "price": 1}], subtotal=1, total=1), format="json")
        assert r.status_code == 201, r.json()
        body = r.json()
        assert body["number"].startswith("OST-") and len(body["number"]) == 15
        assert (body["subtotal"], body["delivery_price"], body["total"]) == (3_780_000, 150_000, 3_930_000)
        assert body["phone"] == "+998901234567"
        assert body["items"][0]["made_to_order"] is False
        assert stock("OST-BODOM-WH") == 8
        assert Order.objects.get().status_log.count() == 1

    def test_made_to_order_variant_does_not_touch_stock(self, api, product):
        r = api.post(URL, payload(items=[{"variant": "OST-BODOM-OL", "qty": 3}]), format="json")
        assert r.status_code == 201 and r.json()["items"][0]["made_to_order"] is True
        assert stock("OST-BODOM-OL") == 0

    def test_insufficient_stock_is_conflict_and_nothing_saved(self, api, product):
        r = api.post(URL, payload(items=[{"variant": "OST-BODOM-WH", "qty": 11}]), format="json")
        assert r.status_code == 409 and r.json()["code"] == "insufficient_stock"
        assert Order.objects.count() == 0 and stock("OST-BODOM-WH") == 10

    def test_duplicate_skus_are_merged_before_stock_check(self, api, product):
        r = api.post(URL, payload(items=[{"variant": "OST-BODOM-WH", "qty": 6}, {"variant": "OST-BODOM-WH", "qty": 6}]), format="json")
        assert r.status_code == 409

    def test_inactive_product_cannot_be_ordered(self, api, product):
        product.is_active = False
        product.save()
        assert api.post(URL, payload(), format="json").status_code == 409

    def test_promo_applied_and_counted(self, api, product):
        PromoFactory()
        r = api.post(URL, payload(promo="ostona10"), format="json")
        assert r.status_code == 201 and r.json()["discount"] == 378_000
        assert PromoCode.objects.get().used_count == 1

    def test_invalid_promo_rejects_order(self, api, product):
        r = api.post(URL, payload(promo="FAKE"), format="json")
        assert r.status_code == 400 and r.json()["code"] == "promo_invalid"

    def test_idempotency_key_returns_same_order(self, api, product):
        h = {"HTTP_IDEMPOTENCY_KEY": "a1b2c3d4e5f6g7h8"}
        first = api.post(URL, payload(), format="json", **h)
        again = api.post(URL, payload(), format="json", **h)
        assert (first.status_code, again.status_code) == (201, 200)
        assert first.json()["number"] == again.json()["number"]
        assert Order.objects.count() == 1 and stock("OST-BODOM-WH") == 8

    def test_idempotency_key_of_another_guest_reveals_nothing(self, api, product):
        h = {"HTTP_IDEMPOTENCY_KEY": "a1b2c3d4e5f6g7h8"}
        api.post(URL, payload(), format="json", **h)
        r = api.post(URL, payload(phone="+998 93 000 00 00", name="Boshqa"), format="json", **h)
        assert r.status_code == 409 and r.json()["code"] == "idempotency_conflict"
        assert "Rustam" not in r.content.decode() and "number" not in r.json()
        assert Order.objects.count() == 1

    def test_idempotency_key_of_another_account_reveals_nothing(self, api, product):
        h = {"HTTP_IDEMPOTENCY_KEY": "k9k9k9k9k9k9k9k9"}
        api.force_authenticate(UserFactory())
        api.post(URL, payload(), format="json", **h)
        api.force_authenticate(UserFactory())
        r = api.post(URL, payload(), format="json", **h)
        assert r.status_code == 409 and "items" not in r.json()

    def test_bad_idempotency_key_rejected(self, api, product):
        assert api.post(URL, payload(), format="json", HTTP_IDEMPOTENCY_KEY="x").status_code == 400

    @pytest.mark.parametrize(
        ("over", "fields"),
        [
            ({"delivery": "regional"}, {"region", "city"}),
            ({"delivery": "regional", "region": "tashkent-city", "city": "X"}, {"region", "city"}),
            ({"street": ""}, {"street"}),
            ({"phone": "+998 90 12", "agree": False, "name": " "}, {"phone", "agree", "name"}),
            ({"email": "x@"}, {"email"}),
        ],
    )
    def test_validation_mirrors_frontend(self, api, product, over, fields):
        r = api.post(URL, payload(**over), format="json")
        assert r.status_code == 400 and set(r.json()["fields"]) == fields

    def test_pickup_needs_no_address(self, api, product):
        r = api.post(URL, payload(delivery="pickup", street=""), format="json")
        assert r.status_code == 201 and r.json()["address"] == {} and r.json()["delivery_price"] == 0

    def test_control_characters_are_stripped_and_nul_rejected(self, api, product):
        r = api.post(URL, payload(name="Rustam\x1b\x07", street="Amir Temur 15\x08"), format="json")
        assert r.status_code == 201 and r.json()["customer_name"] == "Rustam"
        assert api.post(URL, payload(name="Rus\x00tam"), format="json").status_code == 400

    def test_quick_order(self, api, product):
        r = api.post("/api/v1/orders/quick/", {"name": "Dilnoza", "phone": "+998 90 765 43 21", "variant": "OST-BODOM-WH"}, format="json")
        assert r.status_code == 201
        order = Order.objects.get(number=r.json()["number"])
        assert order.is_quick and order.phone == "+998907654321" and stock("OST-BODOM-WH") == 9

    def test_logged_in_order_is_linked_to_user(self, api, product):
        user = UserFactory()
        api.force_authenticate(user)
        api.post(URL, payload(), format="json")
        assert Order.objects.get().user == user


# ---- status changes ----


@pytest.mark.django_db(transaction=True)
def test_cancel_returns_reserved_stock_only(api, product):
    api.post(URL, payload(items=[{"variant": "OST-BODOM-WH", "qty": 2}, {"variant": "OST-BODOM-OL", "qty": 1}]), format="json")
    order = Order.objects.get()
    services.change_status(order, "cancelled")
    assert stock("OST-BODOM-WH") == 10 and stock("OST-BODOM-OL") == 0
    assert list(order.status_log.values_list("to_status", flat=True)) == ["new", "cancelled"]


@pytest.mark.django_db(transaction=True)
def test_invalid_transition_rejected(api, product):
    api.post(URL, payload(), format="json")
    order = Order.objects.get()
    with pytest.raises(services.OrderError):
        services.change_status(order, "delivered")


# ---- my orders: IDOR ----


@pytest.mark.django_db(transaction=True)
def test_customers_only_see_their_own_orders(api, product):
    alice, bob = UserFactory(), UserFactory()
    api.force_authenticate(alice)
    number = api.post(URL, payload(), format="json").json()["number"]
    assert api.get("/api/v1/me/orders/").json()["count"] == 1
    assert api.get(f"/api/v1/me/orders/{number}/").status_code == 200
    api.force_authenticate(bob)
    assert api.get(f"/api/v1/me/orders/{number}/").status_code == 404
    assert api.get("/api/v1/me/orders/").json()["count"] == 0
    api.force_authenticate(None)
    assert api.get("/api/v1/me/orders/").status_code == 401


# ---- notifications ----


@pytest.mark.django_db(transaction=True)
@override_settings(TELEGRAM_BOT_TOKEN="t", TELEGRAM_MANAGERS_CHAT_ID="-100")
def test_telegram_failure_does_not_break_checkout(api, product):
    import requests

    with mock.patch("apps.orders.services.requests.post", side_effect=requests.ConnectionError) as post:
        r = api.post(URL, payload(), format="json")
    assert r.status_code == 201 and post.call_count == 1
    assert "OST-" in post.call_args.kwargs["json"]["text"]


@pytest.mark.django_db(transaction=True)
@override_settings(TELEGRAM_BOT_TOKEN="123:SECRET-TOKEN", TELEGRAM_MANAGERS_CHAT_ID="-100")
def test_telegram_failure_log_does_not_contain_token(api, product, caplog):
    import requests

    err = requests.ConnectionError("Max retries exceeded with url: /bot123:SECRET-TOKEN/sendMessage")
    with mock.patch("apps.orders.services.requests.post", side_effect=err):
        api.post(URL, payload(), format="json")
    assert "Telegram notification failed" in caplog.text
    assert "SECRET-TOKEN" not in caplog.text
