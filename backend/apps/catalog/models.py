"""Catalogue. Text fields marked translatable get name_uz / name_ru / name_en columns via modeltranslation."""

import uuid

from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models
from django.db.models import OuterRef, Q, Subquery, Sum
from django.db.models.functions import Coalesce

from .images import clean_image, validate_image


class Category(models.Model):
    slug = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=80)  # translatable
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["sort_order", "id"]
        verbose_name_plural = "categories"

    def __str__(self) -> str:
        return self.name


class Material(models.Model):
    slug = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=80)  # translatable

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return self.name


class Color(models.Model):
    slug = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=80)  # translatable
    hex = models.CharField(max_length=7, validators=[RegexValidator(r"^#[0-9a-fA-F]{6}$")])

    class Meta:
        ordering = ["id"]

    def __str__(self) -> str:
        return self.name


class ProductQuerySet(models.QuerySet["Product"]):
    def active(self) -> "ProductQuerySet":
        return self.filter(is_active=True, category__is_active=True)

    def for_listing(self) -> "ProductQuerySet":
        return (
            self.select_related("category")
            .prefetch_related("materials", "variants__color", "images")
            # Subquery (not a JOIN + SUM) so later multi-valued filters can't inflate the total.
            .annotate(
                total_stock=Coalesce(
                    Subquery(
                        ProductVariant.objects.filter(product=OuterRef("pk"), is_active=True)
                        .values("product")
                        .annotate(s=Sum("stock"))
                        .values("s")
                    ),
                    0,
                )
            )
        )


class Product(models.Model):
    slug = models.SlugField(max_length=60, unique=True)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    materials = models.ManyToManyField(Material, related_name="products", blank=True)
    name = models.CharField(max_length=120)  # translatable
    description = models.TextField(blank=True)  # translatable
    care = models.TextField(blank=True)  # translatable
    # Whole so‘m; the currency has no minor unit in practice, so integers avoid rounding drift.
    price = models.PositiveBigIntegerField()
    old_price = models.PositiveBigIntegerField(null=True, blank=True)
    width_cm = models.PositiveSmallIntegerField()
    depth_cm = models.PositiveSmallIntegerField()
    height_cm = models.PositiveSmallIntegerField()
    weight_kg = models.DecimalField(max_digits=6, decimal_places=1)
    warranty_months = models.PositiveSmallIntegerField(default=18)
    lead_days = models.PositiveSmallIntegerField(default=14, help_text="Days to make to order when out of stock")
    popularity = models.PositiveIntegerField(default=0)
    is_trend = models.BooleanField(default=False)
    is_top = models.BooleanField(default=False)
    is_new = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = ProductQuerySet.as_manager()

    class Meta:
        ordering = ["-popularity", "id"]
        indexes = [
            models.Index(fields=["category", "is_active"]),
            models.Index(fields=["price"]),
            models.Index(fields=["-created_at"]),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(price__gt=0), name="product_price_positive"),
            models.CheckConstraint(
                condition=Q(old_price__isnull=True) | Q(old_price__gt=models.F("price")),
                name="product_old_price_above_price",
            ),
        ]

    def __str__(self) -> str:
        return self.name


class ProductVariant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="variants")
    color = models.ForeignKey(Color, on_delete=models.PROTECT, related_name="variants")
    sku = models.CharField(max_length=40, unique=True)
    price = models.PositiveBigIntegerField(null=True, blank=True, help_text="Overrides the product price when set")
    stock = models.PositiveIntegerField(default=0, validators=[MaxValueValidator(100_000)])
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]
        constraints = [
            models.UniqueConstraint(fields=["product", "color"], name="variant_unique_color_per_product"),
            models.CheckConstraint(condition=Q(price__isnull=True) | Q(price__gt=0), name="variant_price_positive"),
        ]

    def __str__(self) -> str:
        return self.sku

    @property
    def effective_price(self) -> int:
        return self.price if self.price is not None else self.product.price


def product_image_path(instance: "ProductImage", filename: str) -> str:
    # Never trust the uploaded name: it can contain paths or a misleading extension.
    return f"products/{instance.product_id or 'new'}/{uuid.uuid4().hex}.webp"


class ProductImage(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to=product_image_path, validators=[validate_image])
    alt = models.CharField(max_length=160, blank=True)  # translatable
    sort_order = models.PositiveSmallIntegerField(default=0, validators=[MinValueValidator(0)])

    class Meta:
        ordering = ["sort_order", "id"]

    def __str__(self) -> str:
        return f"{self.product} #{self.sort_order}"

    def save(self, *args, **kwargs) -> None:
        if self.image and not self.image._committed:  # type: ignore[attr-defined]
            self.image = clean_image(self.image)
        super().save(*args, **kwargs)
