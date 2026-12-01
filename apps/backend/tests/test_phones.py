import pytest

from app.domain.phones import INVALID_PHONE, normalize_phone


@pytest.mark.parametrize(
    "typed",
    [
        "3001234567",
        "300 123 4567",
        "300-123-4567",
        "(300) 123.4567",
        "573001234567",
        "+57 300 123 4567",
        "0057 3001234567",
        "  +573001234567  ",
    ],
)
def test_colombian_mobile_in_any_form(typed: str) -> None:
    assert normalize_phone(typed) == "+573001234567"


def test_other_countries_keep_their_code() -> None:
    assert normalize_phone("+1 415 555 0100") == "+14155550100"
    assert normalize_phone("+593 99 123 4567") == "+593991234567"


@pytest.mark.parametrize(
    "typed",
    [
        "",
        "300123456",  # one digit short
        "30012345678",  # one digit too many
        "2001234567",  # not a mobile, and no country code
        "+57 601 234 5678",  # a Colombian landline
        "+0123456789",
        "+1234567",  # too short
        "+1234567890123456",  # too long
        "300abc4567",
    ],
)
def test_rejects_what_is_not_a_number(typed: str) -> None:
    with pytest.raises(ValueError, match=INVALID_PHONE):
        normalize_phone(typed)
