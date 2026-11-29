"""Upload hygiene: allow only real JPEG/PNG/WebP up to 8 MB, re-encode to WebP (drops EXIF/GPS)."""

from io import BytesIO

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_BYTES = 8 * 1024 * 1024
MAX_SIDE = 2400
ALLOWED = {"JPEG", "PNG", "WEBP"}
Image.MAX_IMAGE_PIXELS = 40_000_000  # decompression-bomb guard


def validate_image(file) -> None:
    if file.size > MAX_BYTES:
        raise ValidationError("Image must be 8 MB or smaller.")
    try:
        file.seek(0)
        with Image.open(file) as img:
            fmt = img.format
            img.verify()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ValidationError("Upload a valid JPEG, PNG or WebP image.") from exc
    finally:
        file.seek(0)
    if fmt not in ALLOWED:
        raise ValidationError("Only JPEG, PNG and WebP images are allowed.")


def clean_image(file) -> ContentFile:
    """Return a WebP copy: orientation applied, resized to MAX_SIDE, metadata removed."""
    file.seek(0)
    with Image.open(file) as img:
        img = ImageOps.exif_transpose(img)
        img.thumbnail((MAX_SIDE, MAX_SIDE))
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")
        out = BytesIO()
        img.save(out, format="WEBP", quality=82, method=4)  # no exif= argument, so metadata is dropped
    return ContentFile(out.getvalue(), name="image.webp")
