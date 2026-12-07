"""ShadiVivah API. Run with:  uvicorn app.main:app --reload"""
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import seed
from .config import settings
from .db import ensure_indexes
from .routers import admin, auth, interests, me, membership, profiles, public


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_indexes()
    seed.run()
    if settings.USE_MOCK_DB:
        print("[shadivivah] Using the in-memory database. Data resets when the server restarts.")
        if settings.REVIEW_MODE:
            print("[shadivivah] Review logins -> member: demo@shadivivah.com / %s   admin: %s / %s" % (
                settings.DEMO_PASSWORD, settings.ADMIN_EMAIL, settings.ADMIN_PASSWORD))
        elif settings.SHOW_TRIAL_LOGINS and not settings.ADMIN_PASSWORD:
            print("[shadivivah] Member login: demo@shadivivah.com / Demo@12345   Admin login: %s / Admin@12345" % settings.ADMIN_EMAIL)
    if settings.JWT_SECRET_IS_TEMPORARY and not settings.USE_MOCK_DB:
        print("[shadivivah] JWT_SECRET is not set. Members will be logged out on every restart. Set it in .env.")
    yield


app = FastAPI(title="ShadiVivah API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth, me, profiles, interests, membership, public, admin):
    app.include_router(r.router)


@app.get("/api/health")
def health():
    return {"ok": True, "storage": "memory" if settings.USE_MOCK_DB else "mongodb"}


# Serve the built frontend (frontend/dist) from the same server when it exists,
# so the whole site can run as one service.
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if (DIST / "index.html").exists():
    if (DIST / "assets").exists():
        app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            raise HTTPException(404, "Not found.")
        if path:
            candidate = (DIST / path).resolve()
            if candidate.is_file() and DIST.resolve() in candidate.parents:
                return FileResponse(candidate)
        return FileResponse(DIST / "index.html")
