from django.conf import settings
from rest_framework import serializers

from .models import Category, Color, Material, Product, ProductVariant

LANGS = [code for code, _ in settings.LANGUAGES]


def tr(obj, field: str) -> dict[str, str]:
    """All translations at once, so the SPA can switch language without refetching."""
    fallback = getattr(obj, f"{field}_uz", "") or ""
    return {lang: getattr(obj, f"{field}_{lang}", "") or fallback for lang in LANGS}


class TrField(serializers.Field):
    def __init__(self, field: str, **kwargs):
        self.tr_field = field
        super().__init__(source="*", read_only=True, **kwargs)

    def to_representation(self, obj):
        return tr(obj, self.tr_field)


class CategorySerializer(serializers.ModelSerializer):
    name = TrField("name")

    class Meta:
        model = Category
        fields = ["slug", "name"]


class MaterialSerializer(serializers.ModelSerializer):
    name = TrField("name")

    class Meta:
        model = Material
        fields = ["slug", "name"]


class ColorSerializer(serializers.ModelSerializer):
    name = TrField("name")

    class Meta:
        model = Color
        fields = ["slug", "name", "hex"]


class VariantSerializer(serializers.ModelSerializer):
    color = serializers.SlugRelatedField(slug_field="slug", read_only=True)
    price = serializers.IntegerField(source="effective_price", read_only=True)

    class Meta:
        model = ProductVariant
        fields = ["sku", "color", "price", "stock"]


class ProductListSerializer(serializers.ModelSerializer):
    name = TrField("name")
    category = serializers.SlugRelatedField(slug_field="slug", read_only=True)
    materials = serializers.SlugRelatedField(slug_field="slug", many=True, read_only=True)
    images = serializers.SerializerMethodField()
    variants = serializers.SerializerMethodField()
    tabs = serializers.SerializerMethodField()
    total_stock = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Product
        fields = ["slug", "name", "category", "materials", "price", "old_price", "images", "variants", "tabs", "total_stock", "lead_days"]

    def get_images(self, obj: Product) -> list[str]:
        request = self.context.get("request")
        urls = [img.image.url for img in obj.images.all()]  # prefetched
        return [request.build_absolute_uri(u) for u in urls] if request else urls

    def get_variants(self, obj: Product):
        return VariantSerializer([v for v in obj.variants.all() if v.is_active], many=True).data

    def get_tabs(self, obj: Product) -> list[str]:
        return [t for t, on in (("trend", obj.is_trend), ("top", obj.is_top), ("new", obj.is_new)) if on]


class ProductDetailSerializer(ProductListSerializer):
    description = TrField("description")
    care = TrField("care")
    dims = serializers.SerializerMethodField()

    class Meta(ProductListSerializer.Meta):
        fields = [*ProductListSerializer.Meta.fields, "description", "care", "dims", "weight_kg", "warranty_months"]

    def get_dims(self, obj: Product) -> list[int]:
        return [obj.width_cm, obj.depth_cm, obj.height_cm]
