from django.contrib import admin, messages

from . import services
from .models import Order, OrderItem, OrderStatusLog, PromoCode


class ItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    can_delete = False
    readonly_fields = ["product_name", "color_name", "sku", "unit_price", "qty", "line_total", "made_to_order"]
    exclude = ["variant"]

    def has_add_permission(self, request, obj=None):
        return False


class LogInline(admin.TabularInline):
    model = OrderStatusLog
    extra = 0
    can_delete = False
    readonly_fields = ["from_status", "to_status", "changed_by", "note", "created_at"]

    def has_add_permission(self, request, obj=None):
        return False


def _transition(to: str):
    @admin.action(description=f"Mark as {to}")
    def action(modeladmin, request, queryset):
        done = 0
        for order in queryset:
            try:
                services.change_status(order, to, by=request.user, note="admin")
                done += 1
            except services.OrderError as err:
                modeladmin.message_user(request, f"{order.number}: {err.detail}", messages.WARNING)
        if done:
            modeladmin.message_user(request, f"{done} order(s) → {to}")

    action.__name__ = f"mark_{to}"
    return action


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["number", "created_at", "customer_name", "phone", "status", "is_quick", "delivery_method", "payment_method", "total"]
    list_filter = ["status", "is_quick", "delivery_method", "payment_method", "created_at"]
    search_fields = ["number", "phone", "customer_name"]
    date_hierarchy = "created_at"
    inlines = [ItemInline, LogInline]
    actions = [_transition(s) for s in ("confirmed", "delivering", "delivered", "cancelled")]
    # Money and status change only through the service layer so stock and audit log stay consistent.
    readonly_fields = [
        "number",
        "user",
        "status",
        "subtotal",
        "discount",
        "delivery_price",
        "assembly_price",
        "total",
        "promo",
        "idempotency_key",
        "created_at",
        "updated_at",
        "language",
    ]

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser


@admin.register(PromoCode)
class PromoCodeAdmin(admin.ModelAdmin):
    list_display = ["code", "kind", "value", "min_total", "used_count", "max_uses", "valid_to", "is_active"]
    list_filter = ["kind", "is_active"]
    readonly_fields = ["used_count"]
