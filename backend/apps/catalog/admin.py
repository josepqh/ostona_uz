from django.contrib import admin
from django.utils.html import format_html
from modeltranslation.admin import TabbedTranslationAdmin, TranslationTabularInline

from .models import Category, Color, Material, Product, ProductImage, ProductVariant


class VariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 0
    fields = ["color", "sku", "price", "stock", "is_active", "sort_order"]
    autocomplete_fields = ["color"]


class ImageInline(TranslationTabularInline):
    model = ProductImage
    extra = 0
    fields = ["preview", "image", "alt", "sort_order"]
    readonly_fields = ["preview"]

    @admin.display(description="")
    def preview(self, obj: ProductImage) -> str:
        return format_html('<img src="{}" style="height:64px">', obj.image.url) if obj.image else "—"


@admin.register(Product)
class ProductAdmin(TabbedTranslationAdmin):
    list_display = ["name", "category", "price", "old_price", "is_active", "is_trend", "is_top", "is_new", "popularity"]
    list_editable = ["is_active", "is_trend", "is_top", "is_new"]
    list_filter = ["category", "is_active", "is_trend", "is_top", "is_new", "materials"]
    search_fields = ["name_uz", "name_ru", "name_en", "slug", "variants__sku"]
    prepopulated_fields = {"slug": ("name_en",)}
    filter_horizontal = ["materials"]
    inlines = [VariantInline, ImageInline]
    list_select_related = ["category"]


@admin.register(Category)
class CategoryAdmin(TabbedTranslationAdmin):
    list_display = ["name", "slug", "sort_order", "is_active"]
    list_editable = ["sort_order", "is_active"]


@admin.register(Material)
class MaterialAdmin(TabbedTranslationAdmin):
    list_display = ["name", "slug"]
    search_fields = ["name_uz", "slug"]


@admin.register(Color)
class ColorAdmin(TabbedTranslationAdmin):
    list_display = ["name", "slug", "swatch"]
    search_fields = ["name_uz", "slug"]

    @admin.display(description="Swatch")
    def swatch(self, obj: Color) -> str:
        return format_html('<span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:{}"></span>', obj.hex)
