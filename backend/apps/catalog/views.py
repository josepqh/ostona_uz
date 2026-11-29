from django.db.models import Count, Q
from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .filters import ProductFilter
from .models import Category, Color, Material, Product
from .serializers import CategorySerializer, ColorSerializer, MaterialSerializer, ProductDetailSerializer, ProductListSerializer


class CatalogMetaView(APIView):
    """Categories, materials and colours in one request for filter UIs."""

    def get(self, request):
        return Response(
            {
                "categories": CategorySerializer(Category.objects.filter(is_active=True), many=True).data,
                "materials": MaterialSerializer(Material.objects.all(), many=True).data,
                "colors": ColorSerializer(Color.objects.all(), many=True).data,
            }
        )


class ProductListView(generics.ListAPIView):
    serializer_class = ProductListSerializer
    filterset_class = ProductFilter

    def get_queryset(self):
        return Product.objects.active().for_listing().order_by("-popularity", "id")


class ProductDetailView(generics.RetrieveAPIView):
    serializer_class = ProductDetailSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return Product.objects.active().for_listing()


class FacetsView(APIView):
    """Filter badges. Options are those present in the category; each count applies every active filter
    except its own group, so ticking "oak" doesn't zero out the other materials (standard faceted search)."""

    def get(self, request):
        base = Product.objects.active().for_listing()
        params = request.query_params.copy()
        for key in ("sort", "page", "page_size"):
            params.pop(key, None)

        def filtered(skip: str):
            p = params.copy()
            p.pop(skip, None)
            fs = ProductFilter(p, queryset=base, request=request)
            if not fs.is_valid():
                raise ValidationError(fs.errors)
            return fs.qs.values("pk")

        in_category = Product.objects.active()
        if category := params.get("category"):
            in_category = in_category.filter(category__slug=category)
        mat_qs, col_qs = filtered("material"), filtered("color")
        materials = (
            Material.objects.filter(products__in=in_category)
            .distinct()
            .annotate(n=Count("products", filter=Q(products__in=mat_qs), distinct=True))
        )
        colors = (
            Color.objects.filter(variants__product__in=in_category)
            .distinct()
            .annotate(n=Count("variants__product", filter=Q(variants__product__in=col_qs), distinct=True))
        )
        return Response({"materials": {m.slug: m.n for m in materials}, "colors": {c.slug: c.n for c in colors}})
