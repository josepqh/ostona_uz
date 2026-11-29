from django.db.models import Q
from django_filters import rest_framework as filters

from .models import Product

SORTS = {"popular": ("-popularity", "id"), "new": ("-created_at", "id"), "price-asc": ("price", "id"), "price-desc": ("-price", "id")}


class CsvFilter(filters.BaseInFilter, filters.CharFilter):
    pass


class ProductFilter(filters.FilterSet):
    category = filters.CharFilter(field_name="category__slug")
    material = CsvFilter(field_name="materials__slug", distinct=True)
    color = CsvFilter(field_name="variants__color__slug", distinct=True)
    min = filters.NumberFilter(field_name="price", lookup_expr="gte")
    max = filters.NumberFilter(field_name="price", lookup_expr="lte")
    stock = filters.BooleanFilter(method="filter_stock")
    sale = filters.BooleanFilter(method="filter_sale")
    tab = filters.ChoiceFilter(choices=[("trend", "trend"), ("top", "top"), ("new", "new")], method="filter_tab")
    q = filters.CharFilter(method="filter_q")
    sort = filters.ChoiceFilter(choices=[(k, k) for k in SORTS], method="filter_sort")

    class Meta:
        model = Product
        fields: list[str] = []

    def filter_stock(self, qs, name, value):
        return qs.filter(total_stock__gt=0) if value else qs

    def filter_sale(self, qs, name, value):
        return qs.filter(old_price__isnull=False) if value else qs

    def filter_tab(self, qs, name, value):
        return qs.filter(**{f"is_{value}": True})

    def filter_q(self, qs, name, value):
        value = value.strip()[:80]
        if not value:
            return qs
        return qs.filter(
            Q(name_uz__icontains=value) | Q(name_ru__icontains=value) | Q(name_en__icontains=value) | Q(variants__sku__iexact=value)
        ).distinct()

    def filter_sort(self, qs, name, value):
        return qs.order_by(*SORTS[value])
