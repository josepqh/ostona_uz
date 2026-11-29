"""Uniform API error body: {"code": "...", "detail": "...", "fields": {...}} (see docs/TZ.md §11)."""

from django.http import Http404
from rest_framework import exceptions
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None  # unhandled -> Django 500, logged, no internals leaked when DEBUG=False
    data = response.data
    if isinstance(exc, exceptions.ValidationError):
        fields = data if isinstance(data, dict) else {"non_field_errors": data}
        detail = fields.pop("detail", "Validation failed.") if isinstance(fields, dict) else "Validation failed."
        response.data = {"code": "invalid", "detail": str(detail), "fields": fields}
    else:
        code = "not_found" if isinstance(exc, Http404) else getattr(exc, "default_code", "error")
        if isinstance(exc, exceptions.APIException):
            codes = exc.get_codes()
            code = codes if isinstance(codes, str) else code
        detail = data.get("detail", str(exc)) if isinstance(data, dict) else str(exc)
        response.data = {"code": code, "detail": str(detail), "fields": {}}
    return response
