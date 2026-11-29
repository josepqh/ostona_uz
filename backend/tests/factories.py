import factory

from apps.accounts.models import User
from apps.catalog.models import Category, Color, Material, Product, ProductVariant
from apps.orders.models import PromoCode


class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = User
        django_get_or_create = ("phone",)
        skip_postgeneration_save = True

    phone = factory.Sequence(lambda n: f"+99890{n:07d}")
    first_name = "Dilnoza"

    @factory.post_generation
    def password(self, create, extracted, **kwargs):
        self.set_password(extracted or "Kuchli-parol-2026")
        if create:
            self.save(update_fields=["password"])


class CategoryFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Category
        django_get_or_create = ("slug",)

    slug = "chairs"
    name_uz = "Stullar"


class MaterialFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Material
        django_get_or_create = ("slug",)

    slug = "oak"
    name_uz = factory.LazyAttribute(lambda o: o.slug.title())


class ColorFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Color
        django_get_or_create = ("slug",)

    slug = "white"
    name_uz = factory.LazyAttribute(lambda o: o.slug.title())
    hex = "#ffffff"


class ProductFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Product

    slug = factory.Sequence(lambda n: f"product-{n}")
    category = factory.SubFactory(CategoryFactory)
    name_uz = factory.Sequence(lambda n: f"Mahsulot {n}")
    price = 1_000_000
    width_cm, depth_cm, height_cm = 50, 50, 80
    weight_kg = 5


class VariantFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = ProductVariant

    product = factory.SubFactory(ProductFactory)
    color = factory.SubFactory(ColorFactory)
    sku = factory.Sequence(lambda n: f"OST-T-{n}")
    stock = 5


class PromoFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = PromoCode

    code = "OSTONA10"
    kind = "percent"
    value = 10
    min_total = 3_000_000
