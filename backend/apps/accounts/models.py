from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models

from .phone import normalize_uz_phone


class UserManager(BaseUserManager["User"]):
    use_in_migrations = True

    def _create(self, phone: str, password: str | None, **extra) -> "User":
        normalized = normalize_uz_phone(phone)
        if not normalized:
            raise ValueError("A valid Uzbek phone number is required")
        user = self.model(phone=normalized, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, phone: str, password: str | None = None, **extra) -> "User":
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create(phone, password, **extra)

    def create_superuser(self, phone: str, password: str | None = None, **extra) -> "User":
        extra.update(is_staff=True, is_superuser=True, role=User.Role.ADMIN)
        return self._create(phone, password, **extra)


class User(AbstractUser):
    """Customers sign in with their phone number; staff use the same model with a role."""

    class Role(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        MANAGER = "manager", "Manager"
        ADMIN = "admin", "Admin"

    username = None
    phone = models.CharField(max_length=13, unique=True, help_text="E.164, e.g. +998901234567")
    email = models.EmailField(blank=True)
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.CUSTOMER)
    language = models.CharField(max_length=2, choices=[("uz", "uz"), ("ru", "ru"), ("en", "en")], default="uz")

    USERNAME_FIELD = "phone"
    REQUIRED_FIELDS: list[str] = []

    objects = UserManager()

    class Meta:
        ordering = ["-date_joined"]

    def __str__(self) -> str:
        return self.get_full_name() or self.phone


class Address(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="addresses")
    region = models.CharField(max_length=32)
    city = models.CharField(max_length=80, blank=True)
    street = models.CharField(max_length=160)
    apartment = models.CharField(max_length=40, blank=True)
    landmark = models.CharField(max_length=120, blank=True)
    is_default = models.BooleanField(default=False)

    class Meta:
        verbose_name_plural = "addresses"
        constraints = [
            models.UniqueConstraint(fields=["user"], condition=models.Q(is_default=True), name="one_default_address_per_user"),
        ]

    def __str__(self) -> str:
        return ", ".join(x for x in [self.city, self.street, self.apartment] if x)
