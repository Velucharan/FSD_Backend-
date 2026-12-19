import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CalendarClock,
  Library,
  RefreshCw,
  Search,
  User as UserIcon,
  Users,
} from "lucide-react";
import { CourseDetailModal } from "../components/CourseDetailModal";
import { EnrollmentWindowBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { api, ApiError } from "../lib/api";
import { formatDate } from "../lib/format";
import type { Course } from "../types/api";

export function InstructorCatalogPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);

  const loadCatalog = useCallback(async (searchQuery: string, onlyOpen: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.courses.list({
        available_only: onlyOpen,
        search: searchQuery.trim() || undefined,
      });
      setCourses(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load course catalog.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCatalog(search, availableOnly);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [search, availableOnly, loadCatalog]);

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">All Courses Catalog</h1>
          <p className="page-subtitle">
            Read-only view of every course stored in the database. Manage actions apply only to
            courses you own.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadCatalog(search, availableOnly)}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-search input-with-icon">
          <Search size={16} className="input-icon" />
          <input
            type="search"
            className="input"
            placeholder="Search by course title or code…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search all courses"
          />
        </div>
        <div className="toolbar-filters">
          <label className={`toggle-chip ${availableOnly ? "active" : ""}`}>
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
            />
            Open courses only
          </label>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="state-box">
          <span className="spinner spinner-lg" />
          <div className="state-title">Loading catalog…</div>
        </div>
      )}

      {!loading && !error && courses.length === 0 && (
        <div className="state-box">
          <span className="state-icon">
            <Library size={22} />
          </span>
          <div className="state-title">No courses found</div>
          <div className="state-desc">No courses matched your current filter.</div>
        </div>
      )}

      {!loading && !error && courses.length > 0 && (
        <div className="course-grid">
          {courses.map((course) => {
            const isOwner = user?.id === course.instructor_id;
            const isFull =
              course.capacity !== null && course.enrolled_count >= course.capacity;

            return (
              <article
                key={course.id}
                className={`course-card ${!course.is_enrollment_open ? "course-card-closed" : ""}`}
              >
                <div className="course-card-top">
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span className="code-chip">{course.code}</span>
                    {isOwner && <span className="badge badge-primary">Yours</span>}
                  </div>
                  <EnrollmentWindowBadge isOpen={course.is_enrollment_open} isFull={isFull} />
                </div>

                <h2 className="course-title">{course.title}</h2>
                <p className="course-desc">
                  {course.description?.trim() || "No description provided."}
                </p>

                <div className="course-meta">
                  <div className="course-meta-row">
                    <span className="course-meta-label">
                      <UserIcon size={13} />
                      Instructor
                    </span>
                    <span style={{ fontWeight: 500 }}>{course.instructor_name}</span>
                  </div>
                  <div className="course-meta-row">
                    <span className="course-meta-label">
                      <CalendarClock size={13} />
                      Start Date
                    </span>
                    <span style={{ fontWeight: 500 }}>{formatDate(course.start_date)}</span>
                  </div>
                  <div className="course-meta-row">
                    <span className="course-meta-label">
                      <Users size={13} />
                      Enrolled
                    </span>
                    <span style={{ fontWeight: 500 }}>
                      {course.enrolled_count}
                      {course.capacity !== null ? ` / ${course.capacity}` : ""}
                    </span>
                  </div>
                </div>

                <div className="course-card-footer">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSelectedCourseId(course.id)}
                  >
                    Details
                  </button>
                  {isOwner && (
                    <Link
                      to={`/instructor/courses/${course.id}/enrollments`}
                      className="btn btn-primary btn-sm"
                    >
                      <Users size={14} />
                      Roster
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedCourseId !== null && (
        <CourseDetailModal
          courseId={selectedCourseId}
          onClose={() => setSelectedCourseId(null)}
        />
      )}
    </div>
  );
}
