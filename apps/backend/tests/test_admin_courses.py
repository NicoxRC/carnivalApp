import pytest
from fastapi.testclient import TestClient

from app.repositories.courses import CoursesMemory
from app.repositories.parades import ParadeList, ParadesMemory
from app.repositories.push_subscriptions import PushSubscription, PushSubscriptionsMemory
from app.repositories.state import StateMemory
from tests.conftest import COURSE_ID, MakeUser, auth

URL = "/api/admin/courses"
# About 1.1 km going north along a meridian of Pasto.
LINE = [[-77.28, 1.21], [-77.28, 1.215], [-77.28, 1.22]]
WAYPOINT = {
    "id": "w-church",
    "name": "Iglesia de prueba",
    "short": "Iglesia",
    "kind": "church",
    "lat": 1.215,
    "lng": -77.2801,
}
BODY = {
    "name": " Senda del 3 ",
    "official": True,
    "warning": "  ",
    "geojson": {"type": "LineString", "coordinates": LINE},
    "waypoints": [WAYPOINT],
}


async def add_parade(
    parades: ParadesMemory,
    id: str = "d3-1",
    date: str = "2999-01-03",
    course_id: str = COURSE_ID,
) -> None:
    await parades.save(id=id, name="Desfile", date=date, start_time="10:00", course_id=course_id)


def subscription(endpoint: str, parade_id: str) -> PushSubscription:
    return PushSubscription(
        endpoint=endpoint,
        p256dh="k",
        auth="a",
        parade_id=parade_id,
        course_m=500,
        threshold_min=10,
    )


async def test_save_course_ok(
    client: TestClient, courses: CoursesMemory, make_user: MakeUser
) -> None:
    headers = auth(await make_user("editor"))

    response = client.put(f"{URL}/d3", json=BODY, headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == "d3"
    assert body["name"] == "Senda del 3"
    assert body["official"] is True
    assert body["warning"] is None
    assert body["lengthM"] == pytest.approx(1111.95, abs=0.5)
    assert body["geojson"]["type"] == "Feature"
    assert body["geojson"]["geometry"]["coordinates"] == LINE
    [waypoint] = body["waypoints"]
    assert waypoint["metres"] == pytest.approx(556, abs=1)
    stored = await courses.by_id("d3")
    assert stored is not None
    assert stored.waypoints == [WAYPOINT]

    # Replacing it: the public read sees the change at once, not when the
    # cache expires.
    assert client.get("/api/courses/d3").json()["name"] == "Senda del 3"
    client.put(f"{URL}/d3", json={**BODY, "name": "Otra"}, headers=headers)
    assert client.get("/api/courses/d3").json()["name"] == "Otra"


async def test_save_course_fails(
    client: TestClient, courses: CoursesMemory, make_user: MakeUser
) -> None:
    headers = auth(await make_user("editor"))

    assert client.put(f"{URL}/d3", json=BODY).status_code == 401
    coordinator = auth(await make_user("coordinator"))
    assert client.put(f"{URL}/d3", json=BODY, headers=coordinator).status_code == 403
    for change, message in (
        ({"name": " "}, "Falta el nombre."),
        ({"geojson": None}, "Falta la línea de la senda."),
        ({"geojson": {"type": "Point", "coordinates": [1, 2]}}, "Falta la línea de la senda."),
        (
            {"geojson": {"type": "LineString", "coordinates": [[-77.28, 1.21]]}},
            "La senda necesita al menos dos puntos.",
        ),
        (
            {"geojson": {"type": "LineString", "coordinates": [[-77.28, 1.21], [-77.28, 95]]}},
            "La senda tiene un punto que no es una coordenada.",
        ),
        (
            {"geojson": {"type": "LineString", "coordinates": [[-77.28, 1.21]] * 2001}},
            "La senda tiene demasiados puntos (máximo 2000).",
        ),
        (
            {"geojson": {"type": "LineString", "coordinates": [[-77.28, 1.21], [-77.28, 1.2101]]}},
            "La senda es demasiado corta (mínimo 100 m).",
        ),
        ({"waypoints": {}}, "Los hitos tienen que ser una lista."),
        (
            {"waypoints": [{**WAYPOINT, "id": "W 1"}]},
            "El id de un hito solo puede llevar minúsculas, números y guiones.",
        ),
        ({"waypoints": [WAYPOINT, WAYPOINT]}, "Hay dos hitos con el id «w-church»."),
        ({"waypoints": [{**WAYPOINT, "name": ""}]}, "A un hito le falta el nombre."),
        (
            {"waypoints": [{**WAYPOINT, "kind": "bar"}]},
            "El hito «Iglesia de prueba» no tiene un tipo válido.",
        ),
        (
            {"waypoints": [{**WAYPOINT, "lat": "1.2"}]},
            "El hito «Iglesia de prueba» no tiene una ubicación válida.",
        ),
        (
            {"waypoints": [{**WAYPOINT, "lng": -77.29}]},
            "El hito «Iglesia de prueba» queda lejos de la senda.",
        ),
    ):
        response = client.put(f"{URL}/d3", json={**BODY, **change}, headers=headers)

        assert response.status_code == 400, change
        assert response.json() == {"error": message}
    assert client.put(f"{URL}/Not%20An%20Id", json=BODY, headers=headers).status_code == 400
    assert await courses.by_id("d3") is None


async def test_line_of_a_walked_course_is_locked(
    client: TestClient, parades: ParadesMemory, make_user: MakeUser
) -> None:
    headers = auth(await make_user("editor"))
    client.put(f"{URL}/d3", json=BODY, headers=headers)
    await add_parade(parades, course_id="d3")
    await parades.set_state("d3-1", "in_progress", new_run=False)
    moved = {**BODY, "geojson": {"type": "LineString", "coordinates": LINE[:2]}}

    response = client.put(f"{URL}/d3", json=moved, headers=headers)

    assert response.status_code == 409
    assert "duplicala" in response.json()["error"]
    # Everything but the line can still change.
    renamed = client.put(f"{URL}/d3", json={**BODY, "name": "Nuevo nombre"}, headers=headers)
    assert renamed.status_code == 200
    summary = client.get(URL, headers=headers).json()["courses"]
    assert {c["id"]: c["locked"] for c in summary} == {"d3": True, COURSE_ID: False}


async def test_new_line_drops_the_alerts_of_its_parades(
    client: TestClient,
    parades: ParadesMemory,
    subscriptions: PushSubscriptionsMemory,
    make_user: MakeUser,
) -> None:
    headers = auth(await make_user("editor"))
    client.put(f"{URL}/d3", json=BODY, headers=headers)
    await add_parade(parades, "d3-1", course_id="d3")
    await add_parade(parades, "d6-1", course_id=COURSE_ID)
    await subscriptions.save(subscription("https://push.example.com/a", "d3-1"))
    await subscriptions.save(subscription("https://push.example.com/b", "d6-1"))

    # Same line: they stay.
    client.put(f"{URL}/d3", json={**BODY, "name": "Otra"}, headers=headers)
    assert len(subscriptions.rows) == 2

    moved = {**BODY, "geojson": {"type": "LineString", "coordinates": LINE[:2]}, "waypoints": []}
    assert client.put(f"{URL}/d3", json=moved, headers=headers).status_code == 200
    assert list(subscriptions.rows) == ["https://push.example.com/b"]


async def test_list_courses_ok(
    client: TestClient, parades: ParadesMemory, make_user: MakeUser
) -> None:
    await add_parade(parades)

    response = client.get(URL, headers=auth(await make_user("editor")))

    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "no-store"
    [summary] = response.json()["courses"]
    assert summary["id"] == COURSE_ID
    assert summary["paradeIds"] == ["d3-1"]
    assert summary["locked"] is False
    assert summary["waypointCount"] > 0
    assert summary["lengthM"] > 0


async def test_list_courses_fails(client: TestClient, make_user: MakeUser) -> None:
    assert client.get(URL).status_code == 401
    assert client.get(URL, headers=auth(await make_user("reporter"))).status_code == 403


async def test_read_course_ok(
    client: TestClient, parades: ParadesMemory, make_user: MakeUser
) -> None:
    await add_parade(parades)

    response = client.get(f"{URL}/{COURSE_ID}", headers=auth(await make_user("editor")))

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == COURSE_ID
    assert body["paradeIds"] == ["d3-1"]
    assert body["locked"] is False
    assert body["waypoints"]


async def test_read_course_fails(client: TestClient, make_user: MakeUser) -> None:
    headers = auth(await make_user("editor"))

    response = client.get(f"{URL}/nowhere", headers=headers)

    assert response.status_code == 404
    assert response.json() == {"error": "No existe esa senda."}
    assert client.get(f"{URL}/{COURSE_ID}").status_code == 401


async def test_delete_course_ok(
    client: TestClient, courses: CoursesMemory, make_user: MakeUser
) -> None:
    headers = auth(await make_user("editor"))
    client.put(f"{URL}/d3", json=BODY, headers=headers)

    response = client.delete(f"{URL}/d3", headers=headers)

    assert response.status_code == 204
    assert await courses.by_id("d3") is None


async def test_delete_course_fails(
    client: TestClient, courses: CoursesMemory, parades: ParadesMemory, make_user: MakeUser
) -> None:
    headers = auth(await make_user("editor"))
    await add_parade(parades)

    assert client.delete(f"{URL}/nowhere", headers=headers).status_code == 404
    in_use = client.delete(f"{URL}/{COURSE_ID}", headers=headers)
    assert in_use.status_code == 409
    assert in_use.json() == {"error": "Hay desfiles que usan esta senda: cambiales la senda antes."}
    assert await courses.by_id(COURSE_ID) is not None


# --- each parade, its course -------------------------------------------------


async def test_course_follows_the_current_parade(
    client: TestClient, parades: ParadesMemory, parade_list: ParadeList, make_user: MakeUser
) -> None:
    client.put(f"{URL}/d3", json=BODY, headers=auth(await make_user("editor")))
    await add_parade(parades, "d3-1", "2999-01-03", course_id="d3")
    await add_parade(parades, "d6-1", "2999-01-06", course_id=COURSE_ID)

    assert client.get("/api/course").json()["id"] == "d3"

    # Day 3 is over: the next one is the current parade, and its course too.
    await parades.set_state("d3-1", "finished", new_run=False)
    parade_list.forget()
    assert client.get("/api/course").json()["id"] == COURSE_ID


async def test_positions_are_measured_on_the_course_of_their_parade(
    client: TestClient, parades: ParadesMemory, state: StateMemory, make_user: MakeUser
) -> None:
    client.put(f"{URL}/d3", json=BODY, headers=auth(await make_user("editor")))
    await add_parade(parades, "d3-1", "2999-01-03", course_id="d3")
    await add_parade(parades, "d6-1", "2999-01-06", course_id=COURSE_ID)
    ingest = auth(await make_user("ingest"))
    # 300 m north of the start of "d3".
    point = {"lat": 1.2127, "lng": -77.28, "post": "head"}

    for parade_id in ("d3-1", "d6-1"):
        response = client.post(
            "/api/positions", json={**point, "paradeId": parade_id}, headers=ingest
        )
        assert response.status_code == 200, response.json()

    on_d3 = (await state.read_state(await parades.by_id("d3-1"))).positions["head"]  # type: ignore[arg-type]
    on_d6 = (await state.read_state(await parades.by_id("d6-1"))).positions["head"]  # type: ignore[arg-type]
    assert on_d3.course_m == pytest.approx(300, abs=1)
    assert on_d6.course_m != pytest.approx(300, abs=1)


async def test_public_course_by_id_ok(client: TestClient) -> None:
    response = client.get(f"/api/courses/{COURSE_ID}")

    assert response.status_code == 200
    assert response.json()["id"] == COURSE_ID
    assert "max-age=60" in response.headers["Cache-Control"]


def test_public_course_by_id_fails(client: TestClient) -> None:
    response = client.get("/api/courses/nowhere")

    assert response.status_code == 404
    assert response.json() == {"error": "No existe esa senda."}
