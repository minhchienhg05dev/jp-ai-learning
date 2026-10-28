from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_ok():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_every_module_is_mounted():
    paths = {route.path for route in app.routes}
    for prefix in ["/api/auth", "/api/learning", "/api/quiz", "/api/ai", "/api/admin/content", "/api/profile", "/api/feedback"]:
        assert any(p.startswith(prefix) for p in paths), prefix


def test_admin_routes_require_login():
    res = client.get("/api/admin/content/_status")
    assert res.status_code == 401
