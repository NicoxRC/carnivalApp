"""Courses repository, and the courses the server keeps built in memory."""

import time
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Annotated, Any, Protocol

from fastapi import Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import SessionDep
from app.domain.course import Course
from app.domain.parades import Parade
from app.models import Course as CourseRow
from app.repositories.parades import ParadeListDep, ParadesRepoDep, resolve_parade


@dataclass(frozen=True, slots=True)
class CourseRecord:
    """A course as it is stored: the line and the raw waypoints."""

    id: str
    name: str
    geojson: dict[str, Any]
    waypoints: list[dict[str, Any]]
    official: bool = False
    warning: str | None = None

    def to_course(self) -> Course:
        return Course(
            id=self.id,
            name=self.name,
            official=self.official,
            warning=self.warning,
            geojson=self.geojson,
            waypoints=self.waypoints,
        )


class CoursesRepo(Protocol):
    async def current(self) -> CourseRecord | None:
        """The last course loaded: the one used while there is no parade."""
        ...

    async def list(self) -> Sequence[CourseRecord]:
        """Every course, by name."""
        ...

    async def by_id(self, course_id: str) -> CourseRecord | None: ...

    async def save(self, record: CourseRecord) -> None:
        """Creates it or replaces the one with the same id."""
        ...

    async def delete(self, course_id: str) -> bool:
        """`False` if there was none with that id."""
        ...


def _record(row: CourseRow) -> CourseRecord:
    return CourseRecord(
        id=row.id,
        name=row.name,
        geojson=row.geojson,
        waypoints=row.waypoints,
        official=row.official,
        warning=row.warning,
    )


class CoursesPostgres:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def current(self) -> CourseRecord | None:
        row = await self._session.scalar(
            select(CourseRow).order_by(CourseRow.created_at.desc(), CourseRow.id).limit(1)
        )
        return _record(row) if row else None

    async def list(self) -> Sequence[CourseRecord]:
        rows = await self._session.scalars(select(CourseRow).order_by(CourseRow.name, CourseRow.id))
        return [_record(row) for row in rows]

    async def by_id(self, course_id: str) -> CourseRecord | None:
        row = await self._session.scalar(select(CourseRow).where(CourseRow.id == course_id))
        return _record(row) if row else None

    async def save(self, record: CourseRecord) -> None:
        values = {
            "name": record.name,
            "geojson": record.geojson,
            "waypoints": record.waypoints,
            "length_m": record.to_course().length_metres,
            "official": record.official,
            "warning": record.warning,
        }
        await self._session.execute(
            insert(CourseRow)
            .values(id=record.id, **values)
            .on_conflict_do_update(index_elements=[CourseRow.id], set_=values)
        )
        await self._session.commit()

    async def delete(self, course_id: str) -> bool:
        deleted = await self._session.scalar(
            delete(CourseRow).where(CourseRow.id == course_id).returning(CourseRow.id)
        )
        await self._session.commit()
        return deleted is not None


class CoursesMemory:
    def __init__(self) -> None:
        self._records: dict[str, CourseRecord] = {}

    async def current(self) -> CourseRecord | None:
        return next(reversed(self._records.values()), None)

    async def list(self) -> Sequence[CourseRecord]:
        return sorted(self._records.values(), key=lambda r: (r.name, r.id))

    async def by_id(self, course_id: str) -> CourseRecord | None:
        return self._records.get(course_id)

    async def save(self, record: CourseRecord) -> None:
        # Replacing keeps its place, like the row keeps its `created_at`.
        self._records[record.id] = record

    async def delete(self, course_id: str) -> bool:
        return self._records.pop(course_id, None) is not None


def get_courses_repo(session: SessionDep) -> CoursesRepo:
    return CoursesPostgres(session)


CoursesRepoDep = Annotated[CoursesRepo, Depends(get_courses_repo)]

NOT_LOADED = HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "La senda no está cargada.")

# Courses almost never change and every position is measured against one:
# each is built once (reprojecting the line is not free) and kept in memory.
# Saving one forgets it in this process; the expiry is for any other process
# serving the API, which does not hear about it.
KEEP_SECONDS = 60.0
_loaded: dict[str, tuple[Course, float]] = {}
# The course used while there is no parade, under a key no id can take.
_FALLBACK = ""


def forget_course(course_id: str | None = None) -> None:
    """Drops built courses, so the next request reads them again.

    With an id, that one (and the fallback, which may be it); without, all.
    """
    if course_id is None:
        _loaded.clear()
    else:
        _loaded.pop(course_id, None)
        _loaded.pop(_FALLBACK, None)


async def course_of(courses: CoursesRepo, parade: Parade | None) -> Course:
    """The course a parade walks; the last one loaded if there is no parade.

    Raises 503 if there is none: not remembered as missing, so it shows up as
    soon as someone loads it.
    """
    key = parade.course_id if parade else _FALLBACK
    now = time.monotonic()
    kept = _loaded.get(key)
    if kept is not None and kept[1] > now:
        return kept[0]
    record = await courses.by_id(key) if parade else await courses.current()
    if record is None:
        raise NOT_LOADED
    course = record.to_course()
    _loaded[key] = (course, now + KEEP_SECONDS)
    return course


async def get_course(
    courses: CoursesRepoDep, parades: ParadesRepoDep, parade_list: ParadeListDep
) -> Course:
    """The course of the current parade."""
    return await course_of(courses, await resolve_parade(parades, parade_list))


CourseDep = Annotated[Course, Depends(get_course)]
