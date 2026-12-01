"""The public's optional accounts: phone and password, and the person's preferences.

Nothing in the app needs an account: they only keep the alert and the map
layers so they follow the person to another phone. They are not the team's
users and have no roles, so they can never pass a `require(...)`.
"""

import uuid
from typing import Literal

from fastapi import APIRouter, HTTPException, Request, Response, status
from fastapi.concurrency import run_in_threadpool
from pydantic import Field, field_validator

from app.domain.phones import normalize_phone
from app.rate_limits import LoginRateLimitDep, SignupLimitDep, ip_of
from app.repositories.accounts import (
    Account,
    AccountAlreadyExists,
    AccountChanges,
    AccountsRepoDep,
)
from app.schemas import Schema, to_ms
from app.security import (
    CurrentAccountDep,
    create_account_token,
    filler_hash,
    hash_password,
    validate_password,
    verify_password,
)

router = APIRouter(prefix="/api/accounts", tags=["accounts"])

WRONG_CREDENTIALS = "Número o contraseña incorrectos."
MAX_NAME = 80

# The web's map layers. `servicio` is the web's own id for the services layer.
Layer = Literal["parade", "business", "stage", "servicio"]
AlertMinutes = Literal[5, 10, 15]


def _default_layers() -> list[Layer]:
    return ["parade"]


class Preferences(Schema):
    # Minutes before the parade arrives to be told. Empty: no alert.
    alert_minutes: AlertMinutes | None = None
    layers: list[Layer] = Field(default_factory=_default_layers)
    crowd: bool = False

    @field_validator("layers")
    @classmethod
    def _parade_always(cls, layers: list[Layer]) -> list[Layer]:
        # The parade is always on the map; the rest without repeats, in order.
        unique = list(dict.fromkeys(layers))
        return unique if "parade" in unique else ["parade", *unique]


class AccountOut(Schema):
    """Never the password hash."""

    id: uuid.UUID
    name: str
    phone: str
    preferences: Preferences


class AccountSession(Schema):
    token: str
    # Epoch milliseconds.
    expires_at: int
    account: AccountOut


def _name(value: str) -> str:
    name = value.strip()
    if not name:
        raise ValueError("Contanos cómo te llamás.")
    if len(name) > MAX_NAME:
        raise ValueError(f"El nombre puede tener máximo {MAX_NAME} caracteres.")
    return name


class SignupBody(Schema):
    name: str
    phone: str
    password: str
    # The "I accept how my data is used" checkbox.
    accepts_privacy: bool = False
    preferences: Preferences = Field(default_factory=Preferences)

    @field_validator("name")
    @classmethod
    def _check_name(cls, value: str) -> str:
        return _name(value)

    @field_validator("phone")
    @classmethod
    def _check_phone(cls, value: str) -> str:
        return normalize_phone(value)


class LoginBody(Schema):
    phone: str
    password: str


class AccountUpdate(Schema):
    """Only the keys that come are changed. `preferences` goes whole."""

    name: str | None = None
    preferences: Preferences | None = None

    @field_validator("name")
    @classmethod
    def _check_name(cls, value: str | None) -> str | None:
        return None if value is None else _name(value)


def account_out(account: Account) -> AccountOut:
    return AccountOut(
        id=account.id,
        name=account.name,
        phone=account.phone,
        preferences=Preferences(
            alert_minutes=account.alert_minutes,
            layers=list(account.layers),
            crowd=account.crowd,
        ),
    )


def account_session(account: Account) -> AccountSession:
    token, expires_at = create_account_token(account.id)
    return AccountSession(token=token, expires_at=to_ms(expires_at), account=account_out(account))


@router.post("", status_code=status.HTTP_201_CREATED)
async def sign_up(
    body: SignupBody, request: Request, accounts: AccountsRepoDep, limit: SignupLimitDep
) -> AccountSession:
    """Creates the account and answers already logged in."""
    if not body.accepts_privacy:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Para crear la cuenta tenés que aceptar cómo se usan tus datos.",
        )
    try:
        validate_password(body.password)
    except ValueError as error:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(error)) from error
    if not limit.allow(ip_of(request)):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Demasiadas cuentas nuevas desde aquí. Probá más tarde.",
        )

    # Argon2 is slow on purpose: off the event loop.
    password_hash = await run_in_threadpool(hash_password, body.password)
    try:
        account = await accounts.create(
            phone=body.phone,
            name=body.name,
            password_hash=password_hash,
            alert_minutes=body.preferences.alert_minutes,
            layers=body.preferences.layers,
            crowd=body.preferences.crowd,
        )
    except AccountAlreadyExists as error:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Ya hay una cuenta con ese número. Entrá con tu contraseña."
        ) from error
    return account_session(account)


@router.post("/login")
async def log_in(
    body: LoginBody, request: Request, accounts: AccountsRepoDep, rate_limit: LoginRateLimitDep
) -> AccountSession:
    """Exchanges phone and password for a token to send as `Authorization: Bearer`."""
    ip = ip_of(request)
    await rate_limit.wait(ip)

    try:
        phone: str | None = normalize_phone(body.phone)
    except ValueError:
        phone = None
    account = await accounts.by_phone(phone) if phone else None
    # With an unknown number it still verifies, against a hash nobody matches:
    # the answer takes as long and does not tell which numbers have an account.
    password_ok = await run_in_threadpool(
        verify_password, body.password, account.password_hash if account else filler_hash()
    )
    ok = account is not None and password_ok
    rate_limit.record(ip, ok)
    if account is None or not ok:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, WRONG_CREDENTIALS)
    return account_session(account)


@router.get("/me")
async def read_me(account: CurrentAccountDep) -> AccountOut:
    """Whose the token is. The web asks on opening: is my session still alive?"""
    return account_out(account)


@router.patch("/me")
async def update_me(
    body: AccountUpdate, account: CurrentAccountDep, accounts: AccountsRepoDep
) -> AccountOut:
    changes: AccountChanges = {}
    if body.name is not None:
        changes["name"] = body.name
    if body.preferences is not None:
        changes["alert_minutes"] = body.preferences.alert_minutes
        changes["layers"] = body.preferences.layers
        changes["crowd"] = body.preferences.crowd
    return account_out(await accounts.update(account.id, changes))


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(account: CurrentAccountDep, accounts: AccountsRepoDep) -> Response:
    """Deletes the account and everything it keeps. There is no undo."""
    await accounts.delete(account.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
