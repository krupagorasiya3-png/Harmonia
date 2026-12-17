import os
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import Base, SessionLocal, engine
from .routers import (
    ai_router,
    auth_router,
    cycle_router,
    dashboard_router,
    insights_router,
    mood_router,
    nutrition_router,
    partner_router,
    records_router,
    settings_router,
    wellness_router,
)
from .seed import seed_demo_data

settings = get_settings()

_init_lock = threading.Lock()
_db_initialized = False


def ensure_database_initialized() -> None:
    """Idempotently creates tables and seeds demo data on startup or first serverless invocation."""
    global _db_initialized
    if _db_initialized:
        return
    with _init_lock:
        if _db_initialized:
            return
        Base.metadata.create_all(bind=engine)
        if os.environ.get("SEED_DEMO_DATA", "").lower() == "true":
            db = SessionLocal()
            try:
                seed_demo_data(db)
            finally:
                db.close()
        _db_initialized = True


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_database_initialized()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI-Powered Women's Health, PCOD/PCOS Wellness & Emotional Support Platform",
    lifespan=lifespan,
)

cors_origins = settings.cors_origins
allow_all = "*" in cors_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if allow_all else cors_origins,
    allow_credentials=not allow_all,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def _cold_start_init_middleware(request, call_next):
    ensure_database_initialized()
    return await call_next(request)


app.include_router(auth_router.router)
app.include_router(dashboard_router.router)
app.include_router(cycle_router.router)
app.include_router(mood_router.router)
app.include_router(nutrition_router.router)
app.include_router(wellness_router.router)
app.include_router(insights_router.router)
app.include_router(records_router.router)
app.include_router(ai_router.router)
app.include_router(partner_router.router)
app.include_router(settings_router.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "ai_mode": "llm" if settings.has_real_llm else "demo_contextual",
    }
