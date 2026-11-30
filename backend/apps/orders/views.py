import re

from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import Order
from .serializers import OrderIn, OrderOut, QuickOrderIn, QuoteIn

IDEMPOTENCY_KEY = re.compile(r"^[A-Za-z0-9_-]{16,64}$")


def business_error_response(err: services.OrderError) -> Response:
    http = (
        status.HTTP_409_CONFLICT
        if err.code in {"insufficient_stock", "unavailable", "idempotency_conflict"}
        else status.HTTP_400_BAD_REQUEST
    )
    return Response({"code": err.code, "detail": err.detail, "fields": err.fields}, status=http)


def request_language(request) -> str:
    lang = (request.headers.get("Accept-Language") or "uz")[:2].lower()
    return lang if lang in {"uz", "ru", "en"} else "uz"


class QuoteView(APIView):
    """Server-side totals for the cart / checkout (also validates promo codes)."""

    throttle_scope = "promo"

    def post(self, request):
        data = QuoteIn(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            lines = services.load_lines(data.validated_data["items"])
        except services.OrderError as err:
            return business_error_response(err)
        q = services.quote(
            lines, delivery=data.validated_data["delivery"], assembly=data.validated_data["assembly"], promo=data.validated_data["promo"]
        )
        return Response(q.as_dict())


class OrderCreateView(APIView):
    throttle_scope = "orders"

    def post(self, request):
        key = request.headers.get("Idempotency-Key")
        if key is not None and not IDEMPOTENCY_KEY.match(key):
            raise ValidationError({"idempotency_key": "Must be 16–64 letters, digits, '-' or '_'."})
        data = OrderIn(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            order, created = services.place_order(
                data=data.validated_data, user=request.user, idempotency_key=key, language=request_language(request)
            )
        except services.OrderError as err:
            return business_error_response(err)
        return Response(OrderOut(order).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class QuickOrderView(APIView):
    throttle_scope = "quick"

    def post(self, request):
        data = QuickOrderIn(data=request.data)
        data.is_valid(raise_exception=True)
        v = data.validated_data
        payload = {
            "items": [{"variant": v["variant"], "qty": v["qty"]}],
            "name": v["name"],
            "phone": v["phone"],
            "delivery": Order.Delivery.COURIER,
            "is_quick": True,
            "comment": "Bir klikda buyurtma: manzilni telefon orqali aniqlang.",
        }
        try:
            order, _ = services.place_order(data=payload, user=request.user, language=request_language(request))
        except services.OrderError as err:
            return business_error_response(err)
        return Response({"number": order.number}, status=status.HTTP_201_CREATED)


class MyOrdersView(generics.ListAPIView):
    serializer_class = OrderOut
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Scoped to the caller: other customers' orders are never reachable (no IDOR).
        return Order.objects.filter(user=self.request.user).prefetch_related("items")


class MyOrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderOut
    permission_classes = [IsAuthenticated]
    lookup_field = "number"

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items")
