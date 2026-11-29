import re

from rest_framework import serializers

from apps.accounts.phone import normalize_uz_phone

from .models import Order, OrderItem

REGIONS = [
    "tashkent-city",
    "tashkent",
    "andijan",
    "bukhara",
    "fergana",
    "jizzakh",
    "khorezm",
    "namangan",
    "navoi",
    "kashkadarya",
    "karakalpakstan",
    "samarkand",
    "syrdarya",
    "surkhandarya",
]
_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def clean_text(value: str) -> str:
    return _CONTROL.sub("", value).strip()


class PhoneField(serializers.CharField):
    def to_internal_value(self, data):
        phone = normalize_uz_phone(super().to_internal_value(data))
        if not phone:
            raise serializers.ValidationError("Enter the full number: +998 90 123 45 67.", code="phone")
        return phone


class ItemIn(serializers.Serializer):
    variant = serializers.CharField(max_length=40)
    qty = serializers.IntegerField(min_value=1, max_value=20)


class QuoteIn(serializers.Serializer):
    items = ItemIn(many=True, allow_empty=False, max_length=50)
    delivery = serializers.ChoiceField(choices=Order.Delivery.choices, default=Order.Delivery.COURIER)
    assembly = serializers.BooleanField(default=False)
    promo = serializers.CharField(max_length=32, required=False, allow_blank=True, default="")


class OrderIn(QuoteIn):
    name = serializers.CharField(min_length=2, max_length=80)
    phone = PhoneField(max_length=32)
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    region = serializers.ChoiceField(choices=REGIONS, required=False, allow_blank=True, default="")
    city = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    street = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    apartment = serializers.CharField(max_length=40, required=False, allow_blank=True, default="")
    landmark = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    payment = serializers.ChoiceField(choices=Order.Payment.choices, default=Order.Payment.CASH)
    comment = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    agree = serializers.BooleanField()

    def validate_agree(self, value):
        # Field-level so it is reported together with the other field errors.
        if not value:
            raise serializers.ValidationError("Please accept the terms of sale.")
        return value

    def validate(self, attrs):
        # Mirrors frontend/src/checkout.ts validate().
        for key in ("name", "city", "street", "apartment", "landmark", "comment"):
            attrs[key] = clean_text(attrs.get(key, ""))
        errors: dict[str, str] = {}
        if len(attrs["name"]) < 2:
            errors["name"] = "Enter your name (at least 2 letters)."
        delivery = attrs["delivery"]
        if delivery == Order.Delivery.REGIONAL:
            if not attrs["region"] or attrs["region"] == "tashkent-city":
                errors["region"] = "Choose a region."
            if len(attrs["city"]) < 2:
                errors["city"] = "Enter a city or district."
        if delivery != Order.Delivery.PICKUP and len(attrs["street"]) < 3:
            errors["street"] = "Enter the street and house number."
        if errors:
            raise serializers.ValidationError(errors)

        if delivery == Order.Delivery.COURIER:
            attrs["region"] = "tashkent-city"
        attrs["address"] = (
            {}
            if delivery == Order.Delivery.PICKUP
            else {k: attrs[k] for k in ("region", "city", "street", "apartment", "landmark") if attrs[k]}
        )
        return attrs


class QuickOrderIn(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=80)
    phone = PhoneField(max_length=32)
    variant = serializers.CharField(max_length=40)
    qty = serializers.IntegerField(min_value=1, max_value=20, default=1)

    def validate_name(self, value):
        value = clean_text(value)
        if len(value) < 2:
            raise serializers.ValidationError("Enter your name (at least 2 letters).")
        return value


class OrderItemOut(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ["product_name", "color_name", "sku", "unit_price", "qty", "line_total", "made_to_order"]


class OrderOut(serializers.ModelSerializer):
    items = OrderItemOut(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "number",
            "status",
            "is_quick",
            "customer_name",
            "phone",
            "delivery_method",
            "address",
            "assembly",
            "payment_method",
            "payment_status",
            "subtotal",
            "discount",
            "delivery_price",
            "assembly_price",
            "total",
            "items",
            "created_at",
        ]
