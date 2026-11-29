from django.conf import settings
from django.db import models
from django.db.models import F, Q


class PromoCode(models.Model):
    class Kind(models.TextChoices):
        PERCENT = "percent", "Percent"
        FIXED = "fixed", "Fixed amount"

    code = models.CharField(max_length=32, unique=True, help_text="Stored upper-case")
    kind = models.CharField(max_length=8, choices=Kind.choices)
    value = models.PositiveIntegerField(help_text="Percent (1–90) or so‘m")
    min_total = models.PositiveBigIntegerField(default=0)
    valid_from = models.DateTimeField(null=True, blank=True)
    valid_to = models.DateTimeField(null=True, blank=True)
    max_uses = models.PositiveIntegerField(null=True, blank=True)
    used_count = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=~Q(kind="percent") | Q(value__gte=1, value__lte=90), name="promo_percent_range"),
        ]

    def __str__(self) -> str:
        return self.code

    def save(self, *args, **kwargs) -> None:
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)


class Order(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "New"
        CONFIRMED = "confirmed", "Confirmed"
        DELIVERING = "delivering", "Delivering"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    class Delivery(models.TextChoices):
        COURIER = "courier", "Courier, Tashkent"
        REGIONAL = "regional", "Regional"
        PICKUP = "pickup", "Showroom pickup"

    class Payment(models.TextChoices):
        CASH = "cash", "Cash on delivery"
        CARD = "card", "Card on delivery"

    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Unpaid"
        PAID = "paid", "Paid"

    # Allowed manual transitions; anything else is rejected by Order.can_transition.
    TRANSITIONS: dict[str, set[str]] = {
        "new": {"confirmed", "cancelled"},
        "confirmed": {"delivering", "cancelled"},
        "delivering": {"delivered", "cancelled"},
        "delivered": set(),
        "cancelled": set(),
    }

    number = models.CharField(max_length=20, unique=True, blank=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="orders")
    is_quick = models.BooleanField(default=False, help_text="One-click order: manager collects the address by phone")
    customer_name = models.CharField(max_length=80)
    phone = models.CharField(max_length=13)
    email = models.EmailField(blank=True)
    delivery_method = models.CharField(max_length=10, choices=Delivery.choices, default=Delivery.COURIER)
    region = models.CharField(max_length=32, blank=True)
    address = models.JSONField(default=dict, blank=True)
    assembly = models.BooleanField(default=False)
    payment_method = models.CharField(max_length=8, choices=Payment.choices, default=Payment.CASH)
    payment_status = models.CharField(max_length=8, choices=PaymentStatus.choices, default=PaymentStatus.UNPAID)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.NEW, db_index=True)
    promo = models.ForeignKey(PromoCode, null=True, blank=True, on_delete=models.SET_NULL, related_name="orders")
    subtotal = models.PositiveBigIntegerField()
    discount = models.PositiveBigIntegerField(default=0)
    delivery_price = models.PositiveBigIntegerField(default=0)
    assembly_price = models.PositiveBigIntegerField(default=0)
    total = models.PositiveBigIntegerField()
    comment = models.TextField(blank=True, max_length=500)
    language = models.CharField(max_length=2, default="uz")
    idempotency_key = models.CharField(max_length=64, null=True, blank=True, unique=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["user", "-created_at"]), models.Index(fields=["phone"])]
        constraints = [
            models.CheckConstraint(
                condition=Q(total=F("subtotal") - F("discount") + F("delivery_price") + F("assembly_price")),
                name="order_total_consistent",
            ),
        ]

    def __str__(self) -> str:
        return self.number or f"Order {self.pk}"

    def can_transition(self, to: str) -> bool:
        return to in self.TRANSITIONS.get(self.status, set())


class OrderItem(models.Model):
    """Snapshots name/SKU/price at purchase time so later catalogue edits don't rewrite history."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    variant = models.ForeignKey("catalog.ProductVariant", null=True, on_delete=models.SET_NULL, related_name="+")
    product_name = models.CharField(max_length=120)
    color_name = models.CharField(max_length=80)
    sku = models.CharField(max_length=40)
    unit_price = models.PositiveBigIntegerField()
    qty = models.PositiveSmallIntegerField()
    made_to_order = models.BooleanField(default=False)
    line_total = models.PositiveBigIntegerField()

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(qty__gte=1, qty__lte=20), name="order_item_qty_range"),
            models.CheckConstraint(condition=Q(line_total=F("unit_price") * F("qty")), name="order_item_line_total"),
        ]

    def __str__(self) -> str:
        return f"{self.sku} × {self.qty}"


class OrderStatusLog(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="status_log")
    from_status = models.CharField(max_length=12, blank=True)
    to_status = models.CharField(max_length=12)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    note = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self) -> str:
        return f"{self.order}: {self.from_status or '—'} → {self.to_status}"
