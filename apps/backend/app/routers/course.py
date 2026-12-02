from fastapi import APIRouter, HTTPException, Response, status

from app.domain.course import MAX_USER_OFFSET_M, Course
from app.repositories.courses import CourseDep, CoursesRepoDep
from app.schemas import Schema

router = APIRouter(prefix="/api", tags=["course"])


class WaypointOut(Schema):
    id: str
    name: str
    short: str
    kind: str
    lat: float
    lng: float
    # Metres from the start of the course.
    metres: float
    # How far from the course it is.
    offset_m: float


class CourseOut(Schema):
    id: str
    name: str
    official: bool
    warning: str | None
    length_m: float
    waypoints: list[WaypointOut]
    max_user_offset_m: int
    geojson: dict[str, object]


def course_out(course: Course) -> CourseOut:
    return CourseOut(
        id=course.id,
        name=course.name,
        official=course.official,
        warning=course.warning,
        length_m=course.length_metres,
        waypoints=[
            WaypointOut(
                id=w.id,
                name=w.name,
                short=w.short,
                kind=w.kind,
                lat=w.lat,
                lng=w.lng,
                metres=w.metres,
                offset_m=w.offset_m,
            )
            for w in course.waypoints
        ],
        max_user_offset_m=MAX_USER_OFFSET_M,
        geojson=dict(course.geojson),
    )


# Short: the course changes when the current parade does (another day, another
# course), and the team may still be adjusting a scheduled one.
CACHE = "public, max-age=60, stale-while-revalidate=86400"


@router.get("/course")
async def read_course(course: CourseDep, response: Response) -> CourseOut:
    """The course of the current parade: its line and its waypoints.

    It almost never changes: it is served apart from the live state so the
    browser and the service worker keep it and it does not travel every time.
    """
    response.headers["Cache-Control"] = CACHE
    return course_out(course)


@router.get("/courses/{course_id}")
async def read_course_by_id(
    course_id: str, courses: CoursesRepoDep, response: Response
) -> CourseOut:
    """Any course by id: each parade of the schedule says which one it walks."""
    record = await courses.by_id(course_id)
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No existe esa senda.")
    response.headers["Cache-Control"] = CACHE
    return course_out(record.to_course())
