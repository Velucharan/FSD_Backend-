"""FastAPI application entrypoint for the Course Enrollment Management System."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.database import Base, engine
from app.models import Course, Enrollment, User  # noqa: F401
from app.routes.auth import router as auth_router
from app.routes.courses import router as courses_router
from app.routes.enrollments import router as enrollments_router

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize database tables on application startup."""
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "Backend API for the FSD-23 Course Enrollment Management System with "
        "JWT authentication, role-based access control (STUDENT, INSTRUCTOR), "
        "course management, and start-date deadline enforcement."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials="*" not in settings.cors_origins_list,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(courses_router)
app.include_router(enrollments_router)


@app.get("/", tags=["Health"])
def root() -> dict[str, str]:
    """Root endpoint confirming the API is live and linking to Swagger docs."""
    return {
        "message": "Course Enrollment Management System API (FSD-23)",
        "status": "ok",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Simple healthcheck endpoint for deployment verification."""
    return {"status": "ok"}
