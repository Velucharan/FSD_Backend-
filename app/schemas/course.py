"""Pydantic schemas for course creation, updates, and responses."""

from datetime import date, datetime
from pydantic import BaseModel, Field, field_validator


class CourseCreateRequest(BaseModel):
    """Payload for an instructor to create a new course."""

    title: str = Field(..., min_length=3, max_length=200)
    code: str = Field(..., min_length=2, max_length=50)
    description: str | None = Field(default=None, max_length=2000)
    start_date: date
    capacity: int | None = Field(default=None, gt=0)

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        """Trim and uppercase course codes for consistent uniqueness."""
        return value.strip().upper()

    @field_validator("title")
    @classmethod
    def normalize_title(cls, value: str) -> str:
        """Trim whitespace around course title."""
        return value.strip()


class CourseUpdateRequest(BaseModel):
    """Payload for an instructor to update an existing course."""

    title: str | None = Field(default=None, min_length=3, max_length=200)
    code: str | None = Field(default=None, min_length=2, max_length=50)
    description: str | None = Field(default=None, max_length=2000)
    start_date: date | None = None
    capacity: int | None = Field(default=None, gt=0)

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str | None) -> str | None:
        """Trim and uppercase course codes when provided."""
        return value.strip().upper() if value is not None else None

    @field_validator("title")
    @classmethod
    def normalize_title(cls, value: str | None) -> str | None:
        """Trim whitespace around course title when provided."""
        return value.strip() if value is not None else None


class CourseResponse(BaseModel):
    """Course representation reflecting current database state."""

    id: int
    title: str
    code: str
    description: str | None
    start_date: date
    capacity: int | None
    instructor_id: int
    instructor_name: str
    enrolled_count: int
    is_enrollment_open: bool
    created_at: datetime
    updated_at: datetime
