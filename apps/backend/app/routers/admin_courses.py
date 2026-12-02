"""Courses from the panel: the team draws the course each parade walks."""

import math
import re
from collections.abc import Sequence
from typing import Any

from fastapi import APIRouter, HTTPException, Response, status
from pydantic import Field

from app.domain.course import MAX_USER_OFFSET_M, WAYPOINT_KINDS, Course
from app.domain.parades import Parade
from app.permissions import Permission
from app.repositories.courses import CourseRecord, CoursesRepoDep, forget_course
from app.repositories.parades import ParadesRepoDep
from app.repositories.push_subscriptions import PushSubscriptionsRepoDep
from app.routers.course import CourseOut, course_out
from app.schemas import Schema
from app.security import require

router = APIRouter(
    prefix="/api/admin/courses",
    tags=["admin: courses"],
    dependencies=[require(Permission.COURSES_EDIT)],
)

NOT_FOUND = HTTPException(status.HTTP_404_NOT_FOUND, "No existe esa senda.")
IS_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,39}$")
MAX_NAME = 80
MAX_SHORT = 30
MAX_WARNING = 200
MAX_POINTS = 2000
MAX_WAYPOINTS = 100
# Shorter than this is a slip of the finger, not a parade.
MIN_LENGTH_M = 100
# Degrees are kept to 6 decimals: about 10 cm, more than any GPS gives.
DECIMALS = 6


class CourseSummary(Schema):
    id: str
    name: str
    official: bool
    length_m: float
    waypoint_count: int
    # The parades that walk it.
    parade_ids: list[str]
    # A parade that walks it has started: its line cannot change any more.
    locked: bool


class AdminCourses(Schema):
    courses: list[CourseSummary]


class AdminCourseOut(CourseOut):
    parade_ids: list[str]
    locked: bool


class CourseBody(Schema):
    """Checked by hand in the endpoint, to answer with the panel's own messages."""

    name: str = ""
    official: bool = False
    warning: str | None = None
    # A GeoJSON LineString, bare or inside a Feature.
    geojson: Any = None
    # [{id, name, short, kind, lat, lng}]
    waypoints: Any = Field(default_factory=list)


def bad_request(message: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, message)


def _is_coordinate(lat: object, lng: object) -> bool:
    return (
        isinstance(lat, int | float)
        and isinstance(lng, int | float)
        and not isinstance(lat, bool)
        and not isinstance(lng, bool)
        and math.isfinite(lat)
        and math.isfinite(lng)
        and -90 <= lat <= 90
        and -180 <= lng <= 180
    )


def clean_line(geojson: object) -> dict[str, Any]:
    """The line as it is stored: a Feature with rounded (lng, lat) pairs."""
    geometry = (
        geojson.get("geometry")
        if isinstance(geojson, dict) and geojson.get("type") == "Feature"
        else geojson
    )
    if not isinstance(geometry, dict) or geometry.get("type") != "LineString":
        raise bad_request("Falta la línea de la senda.")
    raw = geometry.get("coordinates")
    if not isinstance(raw, list):
        raise bad_request("Falta la línea de la senda.")
    if len(raw) > MAX_POINTS:
        raise bad_request(f"La senda tiene demasiados puntos (máximo {MAX_POINTS}).")
    coordinates: list[list[float]] = []
    for pair in raw:
        if (
            not isinstance(pair, list | tuple)
            or len(pair) < 2
            or not _is_coordinate(pair[1], pair[0])
        ):
            raise bad_request("La senda tiene un punto que no es una coordenada.")
        coordinates.append([round(float(pair[0]), DECIMALS), round(float(pair[1]), DECIMALS)])
    if len(coordinates) < 2:
        raise bad_request("La senda necesita al menos dos puntos.")
    return {
        "type": "Feature",
        "properties": {},
        "geometry": {"type": "LineString", "coordinates": coordinates},
    }


def clean_waypoints(raw: object, line: Course) -> list[dict[str, Any]]:
    """The waypoints as they are stored, each one checked against the line."""
    if not isinstance(raw, list):
        raise bad_request("Los hitos tienen que ser una lista.")
    if len(raw) > MAX_WAYPOINTS:
        raise bad_request(f"Demasiados hitos (máximo {MAX_WAYPOINTS}).")
    waypoints: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in raw:
        if not isinstance(item, dict):
            raise bad_request("Hay un hito inválido.")
        waypoint_id = item.get("id")
        name = item.get("name")
        name = name.strip()[:MAX_NAME] if isinstance(name, str) else ""
        short = item.get("short")
        short = short.strip()[:MAX_SHORT] if isinstance(short, str) else ""
        kind, lat, lng = item.get("kind"), item.get("lat"), item.get("lng")
        if not isinstance(waypoint_id, str) or not IS_ID.match(waypoint_id):
            raise bad_request("El id de un hito solo puede llevar minúsculas, números y guiones.")
        if waypoint_id in seen:
            raise bad_request(f"Hay dos hitos con el id «{waypoint_id}».")
        if not name:
            raise bad_request("A un hito le falta el nombre.")
        if kind not in WAYPOINT_KINDS:
            raise bad_request(f"El hito «{name}» no tiene un tipo válido.")
        if not _is_coordinate(lat, lng):
            raise bad_request(f"El hito «{name}» no tiene una ubicación válida.")
        assert isinstance(lat, int | float) and isinstance(lng, int | float)
        if line.course_metres(lat, lng).offset_m > MAX_USER_OFFSET_M:
            raise bad_request(f"El hito «{name}» queda lejos de la senda.")
        seen.add(waypoint_id)
        waypoints.append(
            {
                "id": waypoint_id,
                "name": name,
                "short": short or name[:MAX_SHORT],
                "kind": kind,
                "lat": round(float(lat), DECIMALS),
                "lng": round(float(lng), DECIMALS),
            }
        )
    return waypoints


def _users(parades: Sequence[Parade], course_id: str) -> list[Parade]:
    return [parade for parade in parades if parade.course_id == course_id]


def _locked(users: Sequence[Parade]) -> bool:
    # Restarting takes a parade back to `scheduled` and hides its positions,
    # so a scheduled parade has none that count.
    return any(parade.state != "scheduled" for parade in users)


def _line_of(geojson: dict[str, Any]) -> list[list[float]]:
    geometry = geojson.get("geometry") if geojson.get("type") == "Feature" else geojson
    assert isinstance(geometry, dict)
    return [[float(lng), float(lat)] for lng, lat, *_ in geometry["coordinates"]]


@router.get("")
async def list_courses(
    courses: CoursesRepoDep, parades: ParadesRepoDep, response: Response
) -> AdminCourses:
    known = await parades.list()
    summaries = []
    for record in await courses.list():
        users = _users(known, record.id)
        summaries.append(
            CourseSummary(
                id=record.id,
                name=record.name,
                official=record.official,
                length_m=record.to_course().length_metres,
                waypoint_count=len(record.waypoints),
                parade_ids=[parade.id for parade in users],
                locked=_locked(users),
            )
        )
    response.headers["Cache-Control"] = "no-store"
    return AdminCourses(courses=summaries)


@router.get("/{course_id}")
async def read_course(
    course_id: str, courses: CoursesRepoDep, parades: ParadesRepoDep, response: Response
) -> AdminCourseOut:
    record = await courses.by_id(course_id)
    if record is None:
        raise NOT_FOUND
    users = _users(await parades.list(), course_id)
    response.headers["Cache-Control"] = "no-store"
    return AdminCourseOut(
        **course_out(record.to_course()).model_dump(),
        parade_ids=[parade.id for parade in users],
        locked=_locked(users),
    )


@router.put("/{course_id}")
async def save_course(
    course_id: str,
    body: CourseBody,
    courses: CoursesRepoDep,
    parades: ParadesRepoDep,
    subscriptions: PushSubscriptionsRepoDep,
) -> CourseOut:
    """Creates the course with that id or replaces it whole.

    The line of a course a parade has already walked cannot change: its
    positions are stored as metres along it. Duplicating it can.
    """
    if not IS_ID.match(course_id):
        raise bad_request("El id solo puede llevar minúsculas, números y guiones.")
    name = body.name.strip()[:MAX_NAME]
    if not name:
        raise bad_request("Falta el nombre.")
    warning = (body.warning or "").strip()[:MAX_WARNING] or None
    geojson = clean_line(body.geojson)
    line = Course.from_geojson(geojson, id=course_id, name=name)
    if line.length_metres < MIN_LENGTH_M:
        raise bad_request(f"La senda es demasiado corta (mínimo {MIN_LENGTH_M} m).")
    waypoints = clean_waypoints(body.waypoints, line)

    existing = await courses.by_id(course_id)
    users = _users(await parades.list(), course_id)
    line_changes = existing is not None and _line_of(existing.geojson) != _line_of(geojson)
    if line_changes and _locked(users):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Un desfile ya recorrió esta senda: duplicala para cambiarle la línea.",
        )

    record = CourseRecord(
        id=course_id,
        name=name,
        geojson=geojson,
        waypoints=waypoints,
        official=body.official,
        warning=warning,
    )
    await courses.save(record)
    if line_changes:
        # Whoever waits for these parades asked at metres of the old line.
        await subscriptions.delete_for_parades([parade.id for parade in users])
    forget_course(course_id)
    return course_out(record.to_course())


@router.delete("/{course_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_course(course_id: str, courses: CoursesRepoDep, parades: ParadesRepoDep) -> None:
    if await courses.by_id(course_id) is None:
        raise NOT_FOUND
    if _users(await parades.list(), course_id):
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Hay desfiles que usan esta senda: cambiales la senda antes."
        )
    await courses.delete(course_id)
    forget_course(course_id)
