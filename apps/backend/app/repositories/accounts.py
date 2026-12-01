"""Accounts repository: the public's optional accounts, apart from the team's users.

`AccountsPostgres` is the real one and `AccountsMemory` the one tests use.
The phone arrives already normalized (`app.domain.phones.normalize_phone`).
"""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass, replace
from datetime import UTC, datetime
from typing import Annotated, Protocol, TypedDict

from fastapi import Depends
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import SessionDep
from app.models import Account as AccountRow

DEFAULT_LAYERS: tuple[str, ...] = ("parade",)


class AccountAlreadyExists(Exception):
    """There is already an account with that phone."""


class AccountNotFound(Exception):
    """No account has that id."""


@dataclass(frozen=True, slots=True)
class Account:
    id: uuid.UUID
    phone: str
    name: str
    password_hash: str
    alert_minutes: int | None
    layers: tuple[str, ...]
    crowd: bool
    privacy_accepted_at: datetime
    created_at: datetime


class AccountChanges(TypedDict, total=False):
    """What `update` may change. A key that is absent is left as it is."""

    name: str
    alert_minutes: int | None
    layers: Sequence[str]
    crowd: bool


class AccountsRepo(Protocol):
    async def create(
        self,
        *,
        phone: str,
        name: str,
        password_hash: str,
        alert_minutes: int | None = None,
        layers: Sequence[str] = DEFAULT_LAYERS,
        crowd: bool = False,
    ) -> Account:
        """Raises `AccountAlreadyExists` if the phone is taken."""
        ...

    async def by_phone(self, phone: str) -> Account | None: ...

    async def by_id(self, account_id: uuid.UUID) -> Account | None: ...

    async def update(self, account_id: uuid.UUID, changes: AccountChanges) -> Account:
        """Raises `AccountNotFound`. The phone cannot be changed."""
        ...

    async def delete(self, account_id: uuid.UUID) -> None:
        """Raises `AccountNotFound`."""
        ...


def _account(row: AccountRow) -> Account:
    return Account(
        id=row.id,
        phone=row.phone,
        name=row.name,
        password_hash=row.password_hash,
        alert_minutes=row.alert_minutes,
        layers=tuple(row.layers),
        crowd=row.crowd,
        privacy_accepted_at=row.privacy_accepted_at,
        created_at=row.created_at,
    )


class AccountsPostgres:
    """Every write commits: each operation is complete on its own."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(
        self,
        *,
        phone: str,
        name: str,
        password_hash: str,
        alert_minutes: int | None = None,
        layers: Sequence[str] = DEFAULT_LAYERS,
        crowd: bool = False,
    ) -> Account:
        row = AccountRow(
            phone=phone,
            name=name,
            password_hash=password_hash,
            alert_minutes=alert_minutes,
            layers=list(layers),
            crowd=crowd,
            privacy_accepted_at=datetime.now(UTC),
        )
        self._session.add(row)
        try:
            await self._session.commit()
        except IntegrityError as error:
            await self._session.rollback()
            raise AccountAlreadyExists(phone) from error
        await self._session.refresh(row)
        return _account(row)

    async def by_phone(self, phone: str) -> Account | None:
        row = await self._session.scalar(select(AccountRow).where(AccountRow.phone == phone))
        return _account(row) if row else None

    async def by_id(self, account_id: uuid.UUID) -> Account | None:
        row = await self._session.get(AccountRow, account_id)
        return _account(row) if row else None

    async def update(self, account_id: uuid.UUID, changes: AccountChanges) -> Account:
        values: dict[str, object] = dict(changes)
        if "layers" in values:
            values["layers"] = list(changes["layers"])
        if values:
            await self._session.execute(
                update(AccountRow).where(AccountRow.id == account_id).values(**values)
            )
            await self._session.commit()
        # Read again from the database, not from the session's stale copy.
        row = await self._session.scalar(
            select(AccountRow)
            .where(AccountRow.id == account_id)
            .execution_options(populate_existing=True)
        )
        if row is None:
            raise AccountNotFound(account_id)
        return _account(row)

    async def delete(self, account_id: uuid.UUID) -> None:
        deleted = await self._session.scalar(
            delete(AccountRow).where(AccountRow.id == account_id).returning(AccountRow.id)
        )
        await self._session.commit()
        if deleted is None:
            raise AccountNotFound(account_id)


class AccountsMemory:
    """The fake for tests: a dictionary that behaves like the table."""

    def __init__(self) -> None:
        self._accounts: dict[uuid.UUID, Account] = {}

    async def create(
        self,
        *,
        phone: str,
        name: str,
        password_hash: str,
        alert_minutes: int | None = None,
        layers: Sequence[str] = DEFAULT_LAYERS,
        crowd: bool = False,
    ) -> Account:
        if await self.by_phone(phone) is not None:
            raise AccountAlreadyExists(phone)
        now = datetime.now(UTC)
        account = Account(
            id=uuid.uuid4(),
            phone=phone,
            name=name,
            password_hash=password_hash,
            alert_minutes=alert_minutes,
            layers=tuple(layers),
            crowd=crowd,
            privacy_accepted_at=now,
            created_at=now,
        )
        self._accounts[account.id] = account
        return account

    async def by_phone(self, phone: str) -> Account | None:
        return next((a for a in self._accounts.values() if a.phone == phone), None)

    async def by_id(self, account_id: uuid.UUID) -> Account | None:
        return self._accounts.get(account_id)

    async def update(self, account_id: uuid.UUID, changes: AccountChanges) -> Account:
        account = self._accounts.get(account_id)
        if account is None:
            raise AccountNotFound(account_id)
        values: dict[str, object] = dict(changes)
        if "layers" in values:
            values["layers"] = tuple(changes["layers"])
        self._accounts[account_id] = replace(account, **values)  # type: ignore[arg-type]
        return self._accounts[account_id]

    async def delete(self, account_id: uuid.UUID) -> None:
        if self._accounts.pop(account_id, None) is None:
            raise AccountNotFound(account_id)


def get_accounts_repo(session: SessionDep) -> AccountsRepo:
    return AccountsPostgres(session)


AccountsRepoDep = Annotated[AccountsRepo, Depends(get_accounts_repo)]
