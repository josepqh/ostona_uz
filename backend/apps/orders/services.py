"""Order business logic. Prices are always recomputed here; nothing price-related is trusted from the client."""

import logging
from dataclasses import dataclass, field

import requests
from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone

from apps.catalog.models import ProductVariant

from .models import Order, OrderItem, OrderStatusLog, PromoCode

log = logging.getLogger(__name__)


class OrderError(Exception):
    """Business-rule failure; `code` is returned to the client, `fields` points at the offending input."""

    def __init__(self, code: str, detail: str, fields: dict | None = None):
        super().__init__(detail)
        self.code, self.detail, self.fields = code, detail, fields or {}


@dataclass
class Line:
    variant: ProductVariant
    qty: int

    @property
    def unit_price(self) -> int:
        return self.variant.effective_price

    @property
    def total(self) -> int:
        return self.unit_price * self.qty


@dataclass
class Quote:
    subtotal: int = 0
    discount: int = 0
    delivery: int = 0
    assembly: int = 0
    item_count: int = 0
    promo: PromoCode | None = None
    promo_status: str | None = None  # None | ok | unknown | min | expired
    lines: list[Line] = field(default_factory=list)

    @property
    def total(self) -> int:
        return self.subtotal - self.discount + self.delivery + self.assembly

    def as_dict(self) -> dict:
        return {
            "subtotal": self.subtotal,
            "discount": self.discount,
            "delivery": self.delivery,
            "assembly": self.assembly,
            "total": self.total,
            "item_count": self.item_count,
            "promo_status": self.promo_status,
            "promo_min": self.promo.min_total if self.promo and self.promo_status == "min" else None,
        }


def load_lines(items: list[dict], *, lock: bool = False) -> list[Line]:
    """Resolve [{"variant": sku, "qty": n}] to active variants. Duplicate SKUs are merged."""
    shop = settings.SHOP
    wanted: dict[str, int] = {}
    for it in items:
        wanted[it["variant"]] = wanted.get(it["variant"], 0) + int(it["qty"])
    qs = ProductVariant.objects.select_related("product", "color").filter(
        sku__in=wanted, is_active=True, product__is_active=True, product__category__is_active=True
    )
    if lock:
        # Lock rows in a stable order so concurrent checkouts can't deadlock or oversell.
        qs = qs.select_for_update(of=("self",)).order_by("pk")
    found = {v.sku: v for v in qs}
    missing = [sku for sku in wanted if sku not in found]
    if missing:
        raise OrderError("unavailable", "Some items are no longer available.", {"items": missing})
    lines = []
    for sku, qty in wanted.items():
        if not 1 <= qty <= shop["MAX_QTY"]:
            raise OrderError("invalid_qty", f"Quantity must be between 1 and {shop['MAX_QTY']}.", {"items": [sku]})
        lines.append(Line(found[sku], qty))
    return lines


def resolve_promo(code: str, subtotal: int) -> tuple[PromoCode | None, str | None, int]:
    code = (code or "").strip().upper()
    if not code:
        return None, None, 0
    promo = PromoCode.objects.filter(code=code, is_active=True).first()
    if not promo:
        return None, "unknown", 0
    now = timezone.now()
    if (promo.valid_from and now < promo.valid_from) or (promo.valid_to and now > promo.valid_to):
        return promo, "expired", 0
    if promo.max_uses is not None and promo.used_count >= promo.max_uses:
        return promo, "expired", 0
    if subtotal < promo.min_total:
        return promo, "min", 0
    if promo.kind == PromoCode.Kind.PERCENT:
        discount = round(subtotal * promo.value / 100)
    else:
        discount = min(promo.value, subtotal)
    return promo, "ok", discount


def quote(lines: list[Line], *, delivery: str = "courier", assembly: bool = False, promo: str = "") -> Quote:
    """Same rules as frontend/src/cart.ts computeTotals — keep both in sync (covered by tests on both sides)."""
    shop = settings.SHOP
    q = Quote(lines=lines)
    q.subtotal = sum(line.total for line in lines)
    q.item_count = sum(line.qty for line in lines)
    q.promo, q.promo_status, q.discount = resolve_promo(promo, q.subtotal)
    if not lines:
        return q
    free = q.subtotal >= shop["FREE_DELIVERY_FROM"]
    if delivery == Order.Delivery.COURIER:
        q.delivery = 0 if free else shop["COURIER_PRICE"]
    elif delivery == Order.Delivery.REGIONAL:
        q.delivery = shop["REGIONAL_PRICE"]
    if assembly and delivery != Order.Delivery.PICKUP and not (delivery == Order.Delivery.COURIER and free):
        q.assembly = max(shop["ASSEMBLY_MIN"], round(q.subtotal * shop["ASSEMBLY_RATE_PERCENT"] / 100))
    return q


def _format_number(pk: int) -> str:
    return f"OST-{timezone.localdate().year}-{pk:06d}"


def _replay(existing: Order, user, data: dict) -> Order:
    """Return the original order for a retried request — but only to the same customer.

    A key belonging to someone else (different account, or a guest order with a different phone) must not
    reveal that order's details, so it is rejected without echoing anything back.
    """
    same_user = existing.user_id == (user.pk if user and user.is_authenticated else None)
    if not same_user or existing.phone != data.get("phone"):
        raise OrderError("idempotency_conflict", "This Idempotency-Key was already used for a different order.")
    return existing


@transaction.atomic
def place_order(*, data: dict, user=None, idempotency_key: str | None = None, language: str = "uz") -> tuple[Order, bool]:
    """Create an order. Returns (order, created). A repeated idempotency key returns the original order."""
    if idempotency_key:
        existing = Order.objects.filter(idempotency_key=idempotency_key).first()
        if existing:
            return _replay(existing, user, data), False

    lines = load_lines(data["items"], lock=True)
    for line in lines:
        v = line.variant
        # In-stock items can't exceed stock; out-of-stock (0) variants are made to order.
        if 0 < v.stock < line.qty:
            raise OrderError("insufficient_stock", f"Only {v.stock} left for {v.sku}.", {"items": [v.sku]})

    q = quote(lines, delivery=data["delivery"], assembly=data.get("assembly", False), promo=data.get("promo", ""))
    if data.get("promo") and q.promo_status != "ok":
        raise OrderError("promo_invalid", "Promo code cannot be applied.", {"promo": [q.promo_status]})

    order = Order(
        user=user if user and user.is_authenticated else None,
        is_quick=data.get("is_quick", False),
        customer_name=data["name"],
        phone=data["phone"],
        email=data.get("email", ""),
        delivery_method=data["delivery"],
        region=data.get("region", ""),
        address=data.get("address", {}),
        assembly=bool(data.get("assembly")) and data["delivery"] != Order.Delivery.PICKUP,
        payment_method=data.get("payment", Order.Payment.CASH),
        promo=q.promo if q.promo_status == "ok" else None,
        subtotal=q.subtotal,
        discount=q.discount,
        delivery_price=q.delivery,
        assembly_price=q.assembly,
        total=q.total,
        comment=data.get("comment", ""),
        language=language,
        idempotency_key=idempotency_key,
    )
    try:
        with transaction.atomic():
            order.save()
    except IntegrityError:
        # Two identical requests raced past the lookup above; return the winner.
        if idempotency_key:
            return _replay(Order.objects.get(idempotency_key=idempotency_key), user, data), False
        raise
    order.number = _format_number(order.pk)
    order.save(update_fields=["number"])

    OrderItem.objects.bulk_create(
        OrderItem(
            order=order,
            variant=line.variant,
            product_name=line.variant.product.name,
            color_name=line.variant.color.name,
            sku=line.variant.sku,
            unit_price=line.unit_price,
            qty=line.qty,
            made_to_order=line.variant.stock == 0,
            line_total=line.total,
        )
        for line in lines
    )
    for line in lines:
        if line.variant.stock >= line.qty:
            ProductVariant.objects.filter(pk=line.variant.pk).update(stock=F("stock") - line.qty)
    if order.promo_id:
        PromoCode.objects.filter(pk=order.promo_id).update(used_count=F("used_count") + 1)
    OrderStatusLog.objects.create(order=order, to_status=order.status, note="created")

    transaction.on_commit(lambda: notify_managers(order.pk))
    return order, True


@transaction.atomic
def change_status(order: Order, to: str, *, by=None, note: str = "") -> Order:
    order = Order.objects.select_for_update().get(pk=order.pk)
    if not order.can_transition(to):
        raise OrderError("bad_transition", f"Cannot move order from {order.status} to {to}.")
    previous = order.status
    order.status = to
    order.save(update_fields=["status", "updated_at"])
    if to == Order.Status.CANCELLED:
        # Return reserved stock for items that were taken from the warehouse.
        for item in order.items.filter(made_to_order=False, variant__isnull=False):
            ProductVariant.objects.filter(pk=item.variant_id).update(stock=F("stock") + item.qty)
    OrderStatusLog.objects.create(order=order, from_status=previous, to_status=to, changed_by=by, note=note)
    return order


def notify_managers(order_id: int) -> None:
    """Best effort: a Telegram outage must never fail the checkout."""
    token, chat = settings.TELEGRAM_BOT_TOKEN, settings.TELEGRAM_MANAGERS_CHAT_ID
    if not token or not chat:
        return
    order = Order.objects.prefetch_related("items").get(pk=order_id)
    items = "\n".join(f"• {i.product_name} ({i.color_name}) × {i.qty}" for i in order.items.all())
    text = (
        f"{'⚡ Bir klikda' if order.is_quick else '🛒 Yangi'} buyurtma {order.number}\n"
        f"{order.customer_name}, {order.phone}\n{order.get_delivery_method_display()} · {order.get_payment_method_display()}\n"
        f"{items}\nJami: {order.total:,} so‘m".replace(",", " ")
    )
    try:
        requests.post(f"https://api.telegram.org/bot{token}/sendMessage", json={"chat_id": chat, "text": text}, timeout=5)
    except requests.RequestException as exc:
        # No exc_info / str(exc): the request URL contains the bot token and would leak into logs.
        log.warning("Telegram notification failed for %s: %s", order.number, type(exc).__name__)
