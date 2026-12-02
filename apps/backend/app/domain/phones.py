"""Phone numbers: the public's accounts are found by them.

Every number is stored in E.164 (`+573001234567`), so `300 123 4567`,
`+57 300-123-4567` and `573001234567` are the same account. Without a country
code the number is taken as a Colombian mobile, which is what nearly everyone
at the Carnival has. The web does the same in `packages/core/src/phone.ts`.
"""

import re

COLOMBIA = "57"
INVALID_PHONE = "Revisá el número: falta algo."

# What people type between digits: spaces, dashes, dots and brackets.
_SEPARATORS = re.compile(r"[\s\-.()]")
# A Colombian mobile: 10 digits starting with 3.
_CO_MOBILE = re.compile(r"3\d{9}")
# Any other country: up to 15 digits in all, never starting with 0.
_E164_DIGITS = re.compile(r"[1-9]\d{7,14}")


def normalize_phone(text: str) -> str:
    """The number in E.164. Raises `ValueError`, with a message for the person."""
    clean = _SEPARATORS.sub("", text.strip())
    if clean.startswith("+"):
        digits = clean[1:]
    elif clean.startswith("00"):
        digits = clean[2:]
    elif _CO_MOBILE.fullmatch(clean):
        digits = COLOMBIA + clean
    elif clean.startswith(COLOMBIA) and _CO_MOBILE.fullmatch(clean[2:]):
        digits = clean
    else:
        raise ValueError(INVALID_PHONE)

    if not _E164_DIGITS.fullmatch(digits):
        raise ValueError(INVALID_PHONE)
    # Within Colombia only mobiles: a short or a landline number is a typo.
    if digits.startswith(COLOMBIA) and not _CO_MOBILE.fullmatch(digits[2:]):
        raise ValueError(INVALID_PHONE)
    return "+" + digits
