from modeltranslation.translator import TranslationOptions, register

from .models import Category, Color, Material, Product, ProductImage


@register(Category)
class CategoryTR(TranslationOptions):
    fields = ("name",)


@register(Material)
class MaterialTR(TranslationOptions):
    fields = ("name",)


@register(Color)
class ColorTR(TranslationOptions):
    fields = ("name",)


@register(Product)
class ProductTR(TranslationOptions):
    fields = ("name", "description", "care")


@register(ProductImage)
class ProductImageTR(TranslationOptions):
    fields = ("alt",)
