from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient

from app.repositories.accounts import AccountsMemory
from app.security import create_account_token, read_account_token, read_token
from tests.conftest import PASSWORD, PASSWORD_HASH, SIGNUP_LIMIT, MakeUser, auth

SIGNUP: dict[str, Any] = {
    "name": " Camila Rosero ",
    "phone": "300 123 4567",
    "password": PASSWORD,
    "acceptsPrivacy": True,
}


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


async def make_account(accounts: AccountsMemory, phone: str = "+573001234567") -> Any:
    return await accounts.create(phone=phone, name="Camila", password_hash=PASSWORD_HASH)


def test_sign_up_logs_in(client: TestClient, accounts: AccountsMemory) -> None:
    response = client.post(
        "/api/accounts",
        json={**SIGNUP, "preferences": {"alertMinutes": 15, "layers": ["stage"], "crowd": True}},
    )

    assert response.status_code == 201
    body = response.json()
    account_id = read_account_token(body["token"])
    assert account_id is not None
    assert body["expiresAt"] > (datetime.now(UTC) + timedelta(days=29)).timestamp() * 1000
    assert body["account"] == {
        "id": str(account_id),
        "name": "Camila Rosero",
        "phone": "+573001234567",
        # The parade is always on, even when not sent.
        "preferences": {"alertMinutes": 15, "layers": ["parade", "stage"], "crowd": True},
    }
    assert PASSWORD not in response.text


def test_sign_up_without_preferences_takes_the_defaults(client: TestClient) -> None:
    response = client.post("/api/accounts", json=SIGNUP)

    assert response.json()["account"]["preferences"] == {
        "alertMinutes": None,
        "layers": ["parade"],
        "crowd": False,
    }


async def test_sign_up_with_a_taken_phone_fails(
    client: TestClient, accounts: AccountsMemory
) -> None:
    await make_account(accounts)

    # The same number written another way is the same account.
    response = client.post("/api/accounts", json={**SIGNUP, "phone": "+57 300-123-4567"})

    assert response.status_code == 409
    assert response.json() == {
        "error": "Ya hay una cuenta con ese número. Entrá con tu contraseña."
    }


def test_sign_up_checks_every_field(client: TestClient) -> None:
    def error(**changes: Any) -> tuple[int, str]:
        response = client.post("/api/accounts", json={**SIGNUP, **changes})
        return response.status_code, response.json()["error"]

    assert error(phone="300123") == (400, "Revisá el número: falta algo.")
    assert error(name="  ") == (400, "Contanos cómo te llamás.")
    assert error(password="short") == (400, "La contraseña debe tener al menos 10 caracteres.")
    assert error(acceptsPrivacy=False) == (
        400,
        "Para crear la cuenta tenés que aceptar cómo se usan tus datos.",
    )
    assert error(preferences={"alertMinutes": 7})[0] == 400
    assert error(preferences={"layers": ["parade", "secret"]})[0] == 400


def test_sign_up_is_capped_per_ip(client: TestClient) -> None:
    for n in range(SIGNUP_LIMIT):
        assert (
            client.post("/api/accounts", json={**SIGNUP, "phone": f"310{n:07d}"}).status_code == 201
        )

    response = client.post("/api/accounts", json={**SIGNUP, "phone": "3209999999"})

    assert response.status_code == 429


async def test_log_in(client: TestClient, accounts: AccountsMemory) -> None:
    account = await make_account(accounts)

    response = client.post(
        "/api/accounts/login", json={"phone": "3001234567", "password": PASSWORD}
    )

    assert response.status_code == 200
    assert read_account_token(response.json()["token"]) == account.id
    assert response.json()["account"]["name"] == "Camila"


async def test_log_in_fails_the_same_way_whatever_was_wrong(
    client: TestClient, accounts: AccountsMemory, sleeps: list[float]
) -> None:
    await make_account(accounts)

    wrong = client.post("/api/accounts/login", json={"phone": "3001234567", "password": "nope"})
    unknown = client.post("/api/accounts/login", json={"phone": "3119999999", "password": PASSWORD})
    malformed = client.post("/api/accounts/login", json={"phone": "12", "password": PASSWORD})

    for response in (wrong, unknown, malformed):
        assert response.status_code == 401
        assert response.json() == {"error": "Número o contraseña incorrectos."}
    # Each failure slows the next attempt down.
    assert sleeps == [0.5, 1.0]


async def test_me_and_preferences(client: TestClient, accounts: AccountsMemory) -> None:
    account = await make_account(accounts)
    headers = bearer(create_account_token(account.id)[0])

    assert client.get("/api/accounts/me", headers=headers).json()["name"] == "Camila"

    changed = client.patch(
        "/api/accounts/me",
        headers=headers,
        json={"preferences": {"alertMinutes": 5, "layers": ["business"], "crowd": True}},
    )

    assert changed.status_code == 200
    assert changed.json()["preferences"] == {
        "alertMinutes": 5,
        "layers": ["parade", "business"],
        "crowd": True,
    }
    renamed = client.patch("/api/accounts/me", headers=headers, json={"name": "Cami"})
    # Without `preferences` they stay as they were.
    assert renamed.json()["name"] == "Cami"
    assert renamed.json()["preferences"]["alertMinutes"] == 5


async def test_delete_me(client: TestClient, accounts: AccountsMemory) -> None:
    account = await make_account(accounts)
    headers = bearer(create_account_token(account.id)[0])

    assert client.delete("/api/accounts/me", headers=headers).status_code == 204
    assert await accounts.by_id(account.id) is None
    # The token is left pointing at nothing.
    assert client.get("/api/accounts/me", headers=headers).status_code == 401


def test_me_without_a_session_fails(client: TestClient) -> None:
    response = client.get("/api/accounts/me")

    assert response.status_code == 401
    assert response.json() == {"error": "Hace falta iniciar sesión."}


async def test_account_and_team_tokens_do_not_mix(
    client: TestClient, accounts: AccountsMemory, make_user: MakeUser
) -> None:
    account = await make_account(accounts)
    admin = await make_user("admin")
    account_token = create_account_token(account.id)[0]

    # An account token is nobody on the team, even if an id ever matched.
    assert read_token(account_token) is None
    assert client.get("/api/auth/me", headers=bearer(account_token)).status_code == 401
    assert client.get("/api/admin/users", headers=bearer(account_token)).status_code == 401
    # And a team token is no account.
    assert client.get("/api/accounts/me", headers=auth(admin)).status_code == 401


def test_an_account_cannot_use_the_team_login(client: TestClient) -> None:
    # The team logs in with its own route; an account is not found there.
    client.post("/api/accounts", json=SIGNUP)

    response = client.post("/api/auth/login", json={"email": "3001234567", "password": PASSWORD})

    assert response.status_code == 401
