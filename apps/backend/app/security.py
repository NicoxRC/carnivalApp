"""Passwords, session tokens and who may call each endpoint.

- Passwords: only the Argon2 hash is ever stored.
- Sessions: a JWT signed with `JWT_SECRET` that carries only the user id.
  Roles and `active` are read from the database on every request, so
  deactivating someone cuts their session instantly.
- The public's accounts get their own token, marked `kind: "account"`. A team
  route never accepts it and an account route never accepts a team token.
- Endpoints ask for a permission with `require(...)`, never for a role.
"""

import uuid
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError

from app.config import get_settings
from app.permissions import Permission, permissions_for
from app.repositories.accounts import Account, AccountsRepoDep
from app.repositories.users import User, UsersRepoDep

MIN_PASSWORD_LENGTH = 10

# Argon2 with the parameters pwdlib recommends. It is slow on purpose: whoever
# steals the database cannot try millions of passwords per second.
_hasher = PasswordHash.recommended()


def hash_password(text: str) -> str:
    """The hash to store. It carries a random salt, so it differs every time."""
    return _hasher.hash(text)


def verify_password(text: str, hashed: str) -> bool:
    """Whether `text` is the password `hashed` came from."""
    try:
        return _hasher.verify(text, hashed)
    except UnknownHashError:
        # A stored value that is not a hash is, for whoever logs in, a wrong password.
        return False


def validate_password(text: str) -> None:
    """Raises `ValueError`, with a message for the person, if it is too short."""
    if len(text) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"La contraseña debe tener al menos {MIN_PASSWORD_LENGTH} caracteres.")


@lru_cache
def filler_hash() -> str:
    """A hash nobody knows the password of.

    Login verifies against it when the email does not exist, so that answer
    takes as long as a wrong password and does not tell which emails exist.
    """
    return hash_password(uuid.uuid4().hex)


JWT_ALGORITHM = "HS256"


def create_token(user_id: uuid.UUID, *, now: datetime | None = None) -> tuple[str, datetime]:
    """A signed token for that user and the moment it stops being valid."""
    settings = get_settings()
    issued_at = now or datetime.now(UTC)
    expires_at = issued_at + timedelta(hours=settings.jwt_hours)
    token = jwt.encode(
        {"sub": str(user_id), "iat": issued_at, "exp": expires_at},
        settings.jwt_secret.get_secret_value(),
        algorithm=JWT_ALGORITHM,
    )
    return token, expires_at


ACCOUNT_KIND = "account"


def create_account_token(
    account_id: uuid.UUID, *, now: datetime | None = None
) -> tuple[str, datetime]:
    """Like `create_token`, for one of the public's accounts."""
    settings = get_settings()
    issued_at = now or datetime.now(UTC)
    expires_at = issued_at + timedelta(days=settings.account_jwt_days)
    token = jwt.encode(
        {"sub": str(account_id), "kind": ACCOUNT_KIND, "iat": issued_at, "exp": expires_at},
        settings.jwt_secret.get_secret_value(),
        algorithm=JWT_ALGORITHM,
    )
    return token, expires_at


def _subject(token: str, kind: str | None) -> uuid.UUID | None:
    try:
        payload = jwt.decode(
            token,
            get_settings().jwt_secret.get_secret_value(),
            # Only ours: a token that names another algorithm is rejected.
            algorithms=[JWT_ALGORITHM],
            options={"require": ["sub", "exp"]},
        )
        # Team tokens carry no kind: they were issued before accounts existed.
        if payload.get("kind") != kind:
            return None
        return uuid.UUID(payload["sub"])
    except (jwt.InvalidTokenError, ValueError, TypeError):
        return None


def read_token(token: str) -> uuid.UUID | None:
    """The user id of a team token, or `None` if it is forged, expired, malformed
    or belongs to an account."""
    return _subject(token, None)


def read_account_token(token: str) -> uuid.UUID | None:
    """The account id of an account token, or `None` for anything else."""
    return _subject(token, ACCOUNT_KIND)


# auto_error=False: without a token the answer is ours (401, in Spanish), not
# the framework's.
_bearer = HTTPBearer(auto_error=False, description="The `token` that `/api/auth/login` returns.")

NOT_LOGGED_IN = "Hace falta iniciar sesión."
FORBIDDEN = "No tenés permiso para esto."


async def optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    users: UsersRepoDep,
) -> User | None:
    """The user of the request, or `None` for an anonymous one.

    For the few routes the public and the team share (a photo that only a
    moderator may see until it is approved). A token that is not valid is the
    same as no token.
    """
    user_id = read_token(credentials.credentials) if credentials else None
    user = await users.by_id(user_id) if user_id else None
    return user if user is not None and user.active else None


OptionalUserDep = Annotated[User | None, Depends(optional_user)]


async def current_user(user: OptionalUserDep) -> User:
    """The user of the request: valid token, the user exists and is active."""
    if user is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            NOT_LOGGED_IN,
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


CurrentUserDep = Annotated[User, Depends(current_user)]


def require(*permissions: Permission) -> Any:
    """Dependency that lets through only users with every permission named.

    On a whole router: `APIRouter(dependencies=[require(Permission.X)])`.
    To also get the user: `user: Annotated[User, require(Permission.X)]`.
    Without a session it is 401; with one but without the permission, 403.
    """

    async def user_with_permission(user: CurrentUserDep) -> User:
        if not set(permissions) <= permissions_for(user.roles):
            raise HTTPException(status.HTTP_403_FORBIDDEN, FORBIDDEN)
        return user

    return Depends(user_with_permission)


def require_any(*permissions: Permission) -> Any:
    """Like `require`, but one of the permissions named is enough."""

    async def user_with_any_permission(user: CurrentUserDep) -> User:
        if not set(permissions) & permissions_for(user.roles):
            raise HTTPException(status.HTTP_403_FORBIDDEN, FORBIDDEN)
        return user

    return Depends(user_with_any_permission)


async def current_account(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    accounts: AccountsRepoDep,
) -> Account:
    """The account of the request: a valid account token whose account still exists."""
    account_id = read_account_token(credentials.credentials) if credentials else None
    account = await accounts.by_id(account_id) if account_id else None
    if account is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            NOT_LOGGED_IN,
            headers={"WWW-Authenticate": "Bearer"},
        )
    return account


CurrentAccountDep = Annotated[Account, Depends(current_account)]
