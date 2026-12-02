from io import BytesIO

import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from apps.catalog.images import clean_image, validate_image
from tests.factories import MaterialFactory, ProductFactory, VariantFactory


@pytest.mark.django_db
class TestProducts:
    def test_list_and_detail_return_all_languages(self, api, product):
        product.name_ru = "Стул Бодом"
        product.save()
        item = api.get("/api/v1/products/").json()["results"][0]
        assert item["name"] == {"uz": "Bodom stuli", "ru": "Стул Бодом", "en": "Bodom stuli"}  # en falls back to uz
        assert item["total_stock"] == 10
        detail = api.get("/api/v1/products/bodom/").json()
        assert detail["dims"] == [50, 50, 80] and len(detail["variants"]) == 2

    def test_inactive_products_are_hidden(self, api, product):
        product.is_active = False
        product.save()
        assert api.get("/api/v1/products/").json()["count"] == 0
        assert api.get("/api/v1/products/bodom/").status_code == 404

    def test_filters(self, api, product, sofa):
        get = lambda q: sorted(p["slug"] for p in api.get(f"/api/v1/products/?{q}").json()["results"])  # noqa: E731
        assert get("sale=true") == ["ipak"]
        assert get("color=olive,grey") == ["bodom", "ipak"]
        assert get("min=2000000") == ["ipak"]
        assert get("q=bodom") == ["bodom"]
        assert [p["slug"] for p in api.get("/api/v1/products/?sort=price-desc").json()["results"]] == ["ipak", "bodom"]

    def test_stock_total_not_inflated_by_m2m_filter(self, api, product):
        product.materials.add(MaterialFactory(slug="oak"), MaterialFactory(slug="metal"))
        r = api.get("/api/v1/products/?material=oak,metal").json()
        assert r["count"] == 1 and r["results"][0]["total_stock"] == 10

    def test_invalid_sort_is_400(self, api, product):
        r = api.get("/api/v1/products/?sort=;drop")
        assert r.status_code == 400 and r.json()["code"] == "invalid"

    def test_page_size_capped(self, api):
        for _ in range(3):
            VariantFactory(product=ProductFactory())
        assert len(api.get("/api/v1/products/?page_size=1000").json()["results"]) == 3


def _jpeg_with_exif() -> bytes:
    img = Image.new("RGB", (40, 30), "red")
    exif = Image.Exif()
    exif[0x8825] = {2: (41.0, 18.0, 0.0)}  # GPS
    out = BytesIO()
    img.save(out, format="JPEG", exif=exif)
    return out.getvalue()


class TestImages:
    def test_rejects_non_images_and_svg(self):
        for name, data in [("x.jpg", b"not an image"), ("x.svg", b"<svg onload=alert(1)>")]:
            with pytest.raises(ValidationError):
                validate_image(SimpleUploadedFile(name, data))

    def test_rejects_oversized(self):
        f = SimpleUploadedFile("big.jpg", _jpeg_with_exif())
        f.size = 9 * 1024 * 1024
        with pytest.raises(ValidationError):
            validate_image(f)

    def test_clean_image_reencodes_to_webp_without_exif(self):
        src = SimpleUploadedFile("p.jpg", _jpeg_with_exif())
        validate_image(src)
        out = clean_image(src)
        with Image.open(BytesIO(out.read())) as img:
            assert img.format == "WEBP" and not img.getexif()


@pytest.mark.django_db
def test_facets_skip_their_own_group(api, product, sofa):
    product.materials.add(MaterialFactory(slug="oak"))
    sofa.materials.add(MaterialFactory(slug="fabric"))
    f = api.get("/api/v1/products/facets/?material=oak").json()
    # Material counts ignore the material filter; colour counts respect it.
    assert f["materials"] == {"oak": 1, "fabric": 1}
    assert f["colors"] == {"white": 1, "olive": 1, "grey": 0}
    assert api.get("/api/v1/products/facets/?sort=bogus").status_code == 200  # sort is not a facet input
    assert api.get("/api/v1/products/facets/?min=abc").status_code == 400


@pytest.mark.django_db
def test_seed_demo_reattaches_photos_lost_with_an_ephemeral_disk(settings, tmp_path):
    from pathlib import Path

    from django.core.management import call_command

    from apps.catalog.models import Product

    settings.MEDIA_ROOT = tmp_path
    photos = Path(__file__).resolve().parents[4] / "frontend/public/images"
    call_command("seed_demo", images=photos)
    product = Product.objects.get(slug="zomin")
    first = list(product.images.values_list("image", flat=True))
    assert first and all((tmp_path / name).exists() for name in first)

    for name in first:  # simulate a restart that wiped media/
        (tmp_path / name).unlink()
    call_command("seed_demo", images=photos)

    again = list(product.images.values_list("image", flat=True))
    assert len(again) == len(first) and all((tmp_path / name).exists() for name in again)


@pytest.mark.django_db
def test_seed_demo_keep_existing_preserves_admin_edits():
    from django.core.management import call_command

    from apps.catalog.models import Product, ProductVariant
    from apps.orders.models import PromoCode

    call_command("seed_demo")
    Product.objects.filter(slug="zomin").update(price=1)
    variant = ProductVariant.objects.filter(product__slug="zomin").first()
    ProductVariant.objects.filter(pk=variant.pk).update(stock=0)
    PromoCode.objects.filter(code="OSTONA10").update(is_active=False)

    call_command("seed_demo", keep_existing=True)

    assert Product.objects.get(slug="zomin").price == 1
    assert ProductVariant.objects.get(pk=variant.pk).stock == 0
    assert PromoCode.objects.get(code="OSTONA10").is_active is False
