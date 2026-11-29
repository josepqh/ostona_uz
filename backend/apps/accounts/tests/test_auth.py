import pytest

from apps.accounts.phone import normalize_uz_phone
from tests.factories import UserFactory

COOKIE = "ostona_refresh"


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("+998 90 123 45 67", "+998901234567"),
        ("998901234567", "+998901234567"),
        ("90-123-45-67", "+998901234567"),
        ("+998 ", None),
        ("+998 90 123 45", None),
        ("+998 90 123 45 678", None),
        ("", None),
        (None, None),
    ],
)
def test_phone_normalisation_matches_frontend(raw, expected):
    assert normalize_uz_phone(raw) == expected


@pytest.mark.django_db
class TestAuth:
    def test_register_sets_httponly_refresh_cookie(self, api):
        r = api.post(
            "/api/v1/auth/register/", {"phone": "90 111 22 33", "first_name": "Kamola", "password": "Mebel-uyi-2026"}, format="json"
        )
        assert r.status_code == 201
        assert r.json()["user"]["phone"] == "+998901112233" and "access" in r.json()
        cookie = r.cookies[COOKIE]
        assert cookie["httponly"] and cookie["samesite"] == "Lax" and cookie["path"] == "/api/v1/auth/"
        assert "refresh" not in r.json()

    def test_register_rejects_weak_password_and_duplicates(self, api):
        UserFactory(phone="+998901112233")
        r = api.post("/api/v1/auth/register/", {"phone": "+998901112233", "first_name": "K", "password": "12345678"}, format="json")
        assert r.status_code == 400 and {"phone", "first_name"} <= set(r.json()["fields"])
        r = api.post("/api/v1/auth/register/", {"phone": "+998905550000", "first_name": "Kamola", "password": "12345678"}, format="json")
        assert r.status_code == 400

    def test_login_wrong_password(self, api):
        UserFactory(phone="+998901112233")
        r = api.post("/api/v1/auth/login/", {"phone": "+998901112233", "password": "wrong"}, format="json")
        assert r.status_code == 400 and COOKIE not in r.cookies

    def test_refresh_rotates_and_old_token_is_blacklisted(self, api):
        UserFactory(phone="+998901112233")
        api.post("/api/v1/auth/login/", {"phone": "+998901112233", "password": "Kuchli-parol-2026"}, format="json")
        old = api.cookies[COOKIE].value
        r = api.post("/api/v1/auth/refresh/")
        assert r.status_code == 200 and "access" in r.json()
        assert api.cookies[COOKIE].value != old
        api.cookies[COOKIE] = old
        assert api.post("/api/v1/auth/refresh/").status_code == 401

    def test_logout_blacklists_refresh(self, api):
        UserFactory(phone="+998901112233")
        api.post("/api/v1/auth/login/", {"phone": "+998901112233", "password": "Kuchli-parol-2026"}, format="json")
        token = api.cookies[COOKIE].value
        assert api.post("/api/v1/auth/logout/").status_code == 204
        api.cookies[COOKIE] = token
        assert api.post("/api/v1/auth/refresh/").status_code == 401

    def test_me_requires_access_token_and_cannot_change_role(self, api):
        assert api.get("/api/v1/me/").status_code == 401
        UserFactory(phone="+998901112233")
        access = api.post("/api/v1/auth/login/", {"phone": "+998901112233", "password": "Kuchli-parol-2026"}, format="json").json()[
            "access"
        ]
        api.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        r = api.patch("/api/v1/me/", {"first_name": "Dilnoza", "role": "admin", "phone": "+998900000000"}, format="json")
        assert r.status_code == 200 and r.json()["role"] == "customer" and r.json()["phone"] == "+998901112233"
