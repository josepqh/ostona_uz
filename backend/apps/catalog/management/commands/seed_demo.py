"""Load the demo catalogue and promo codes. Safe to re-run: rows are upserted by slug/SKU/code.

python manage.py seed_demo --images ../frontend/public/images
"""

import json
from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_date

from apps.catalog.models import Category, Color, Material, Product, ProductImage, ProductVariant
from apps.orders.models import PromoCode

FIXTURE = Path(__file__).resolve().parents[2] / "fixtures" / "demo_catalog.json"
LANGS = ("uz", "ru", "en")


def parse_date_tz(value: str):
    d = parse_date(value)
    return timezone.make_aware(timezone.datetime(d.year, d.month, d.day, 12))


def tr(field: str, value: dict) -> dict:
    return {f"{field}_{lang}": value.get(lang, "") for lang in LANGS}


class Command(BaseCommand):
    help = "Seed the demo catalogue (categories, materials, colours, 18 products) and promo codes."

    def add_arguments(self, parser):
        parser.add_argument("--images", type=Path, help="Folder with product photos (frontend/public/images)")
        parser.add_argument(
            "--keep-existing",
            action="store_true",
            help="Only create missing rows; never overwrite prices, stock or promo codes edited in the admin (use on deploy).",
        )

    @transaction.atomic
    def handle(self, *args, images: Path | None = None, keep_existing: bool = False, **opts):
        def upsert(model, defaults, **lookup):
            manager = model.objects
            return (manager.get_or_create if keep_existing else manager.update_or_create)(defaults=defaults, **lookup)

        data = json.loads(FIXTURE.read_text(encoding="utf-8"))
        if images and not images.is_dir():
            raise CommandError(f"Image folder not found: {images}")

        cats = {}
        for i, (slug, name) in enumerate(data["categories"].items()):
            cats[slug], _ = upsert(Category, slug=slug, defaults={**tr("name", name), "sort_order": i})
        mats = {slug: upsert(Material, tr("name", n), slug=slug)[0] for slug, n in data["materials"].items()}
        cols = {
            slug: upsert(Color, slug=slug, defaults={**tr("name", c["name"]), "hex": c["hex"]})[0] for slug, c in data["colors"].items()
        }

        for p in data["products"]:
            w, d, h = p["dims"]
            product, created = upsert(
                Product,
                slug=p["id"],
                defaults={
                    **tr("name", p["name"]),
                    **tr("description", p["desc"]),
                    **tr("care", p["care"]),
                    "category": cats[p["category"]],
                    "price": p["price"],
                    "old_price": p.get("oldPrice"),
                    "width_cm": w,
                    "depth_cm": d,
                    "height_cm": h,
                    "weight_kg": p["weight"],
                    "warranty_months": p["warrantyMonths"],
                    "lead_days": p["leadDays"],
                    "popularity": p["popularity"],
                    "is_trend": "trend" in p["tabs"],
                    "is_top": "top" in p["tabs"],
                    "is_new": "new" in p["tabs"],
                },
            )
            if created or not keep_existing:
                product.materials.set([mats[m] for m in p["materials"]])
                # auto_now_add ignores values on create; set the demo date explicitly so "newest" sorting is meaningful.
                Product.objects.filter(pk=product.pk).update(created_at=parse_date_tz(p["createdAt"]))
            for i, v in enumerate(p["variants"]):
                upsert(
                    ProductVariant,
                    sku=v["sku"],
                    defaults={"product": product, "color": cols[v["color"]], "price": v.get("price"), "stock": v["stock"], "sort_order": i},
                )
            # Re-attach photos whose files are gone too: hosts with an ephemeral disk (Render free) wipe media/ on restart.
            existing = list(product.images.all())
            if images and (not existing or any(not img.image.storage.exists(img.image.name) for img in existing)):
                product.images.all().delete()
                for i, src in enumerate(p["images"]):
                    path = images / Path(src).name
                    with path.open("rb") as fh:
                        img = ProductImage(product=product, sort_order=i, **tr("alt", p["name"]))
                        img.image.save(path.name, File(fh), save=True)

        for code, kind, value, min_total in [("OSTONA10", "percent", 10, 3_000_000), ("YANGIUY", "fixed", 500_000, 5_000_000)]:
            upsert(PromoCode, code=code, defaults={"kind": kind, "value": value, "min_total": min_total, "is_active": True})

        self.stdout.write(self.style.SUCCESS(f"Seeded {Product.objects.count()} products, {ProductVariant.objects.count()} variants."))
