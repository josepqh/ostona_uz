from django.contrib.auth import authenticate, password_validation
from rest_framework import serializers

from apps.orders.serializers import PhoneField, clean_text

from .models import User


class RegisterIn(serializers.Serializer):
    phone = PhoneField(max_length=32)
    first_name = serializers.CharField(min_length=2, max_length=80)
    password = serializers.CharField(write_only=True, max_length=128, style={"input_type": "password"})

    def validate_phone(self, value):
        if User.objects.filter(phone=value).exists():
            # Same message shape as other errors; phone enumeration is limited by the auth throttle.
            raise serializers.ValidationError("This phone number is already registered.", code="taken")
        return value

    def validate(self, attrs):
        attrs["first_name"] = clean_text(attrs["first_name"])
        password_validation.validate_password(attrs["password"], User(phone=attrs["phone"], first_name=attrs["first_name"]))
        return attrs

    def create(self, validated):
        return User.objects.create_user(**validated)


class LoginIn(serializers.Serializer):
    phone = PhoneField(max_length=32)
    password = serializers.CharField(max_length=128, write_only=True)

    def validate(self, attrs):
        user = authenticate(self.context.get("request"), phone=attrs["phone"], password=attrs["password"])
        if not user:
            raise serializers.ValidationError("Phone number or password is incorrect.", code="credentials")
        attrs["user"] = user
        return attrs


class MeSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["phone", "first_name", "last_name", "email", "language", "role"]
        read_only_fields = ["phone", "role"]
