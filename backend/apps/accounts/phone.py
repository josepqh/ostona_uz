import re

_NON_DIGIT = re.compile(r"\D")


def normalize_uz_phone(raw: str | None) -> str | None:
    """Return +998XXXXXXXXX for a 9-digit Uzbek number (with or without 998), else None.

    Mirrors frontend/src/lib.ts so both sides accept exactly the same input.
    """
    if not raw:
        return None
    digits = _NON_DIGIT.sub("", raw)
    local = digits[3:] if digits.startswith("998") else digits
    return f"+998{local}" if len(local) == 9 else None
