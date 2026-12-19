import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { CourseFormModal } from "../components/CourseFormModal";
import { EnrollmentWindowBadge } from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";
import { api, ApiError } from "../lib/api";
import { formatDate } from "../lib/format";
import type { Course, CourseCreatePayload, CourseUpdatePayload } from "../types/api";

export function InstructorDashboardPage() {
  const toast = useToast();

  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.courses.my();
      setCourses(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load your courses.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return courses;
    return courses.filter(
      (course) =>
        course.title.toLowerCase().includes(query) ||
        course.code.toLowerCase().includes(query),
    );
  }, [courses, search]);

  const stats = useMemo(() => {
    const total = courses.length;
    const open = courses.filter((c) => c.is_enrollment_open).length;
    const closed = total - open;
    const totalEnrolled = courses.reduce((acc, c) => acc + c.enrolled_count, 0);
    return { total, open, closed, totalEnrolled };
  }, [courses]);

  async function handleCreateCourse(payload: CourseCreatePayload | CourseUpdatePayload) {
    const created = await api.courses.create(payload as CourseCreatePayload);
    toast.success("Course created", `${created.code} · ${created.title} is now live.`);
    await loadCourses();
  }

  async function handleUpdateCourse(payload: CourseCreatePayload | CourseUpdatePayload) {
    if (!editingCourse) return;
    const updated = await api.courses.update(editingCourse.id, payload as CourseUpdatePayload);
    toast.success("Course updated", `Saved changes to ${updated.code}.`);
    await loadCourses();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.courses.delete(deleteTarget.id);
      toast.success("Course deleted", `${deleteTarget.code} has been removed.`);
      setDeleteTarget(null);
      await loadCourses();
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : "Could not delete course.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">My Courses</h1>
          <p className="page-subtitle">
            Create courses, configure start dates &amp; capacities, and manage enrolled students.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadCourses()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus size={16} />
            Create Course
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Courses</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <span className="stat-icon stat-icon-primary">
            <BookOpen size={18} />
          </span>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Open Windows</div>
            <div className="stat-value">{stats.open}</div>
          </div>
          <span className="stat-icon stat-icon-success">
            <CalendarClock size={18} />
          </span>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Closed Courses</div>
            <div className="stat-value">{stats.closed}</div>
          </div>
          <span className="stat-icon stat-icon-danger">
            <Lock size={18} />
          </span>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Active Enrollments</div>
            <div className="stat-value">{stats.totalEnrolled}</div>
          </div>
          <span className="stat-icon stat-icon-info">
            <Users size={18} />
          </span>
        </div>
      </div>

      <div className="toolbar">
        <div className="toolbar-search input-with-icon">
          <Search size={16} className="input-icon" />
          <input
            type="search"
            className="input"
            placeholder="Filter my courses by title or code…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Filter courses"
          />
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
          <div className="state-title">Loading your courses…</div>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="state-box">
          <span className="state-icon">
            <BookOpen size={22} />
          </span>
          <div className="state-title">
            {search.trim() ? "No matching courses" : "No courses created yet"}
          </div>
          <div className="state-desc">
            {search.trim()
              ? "Try a different title or course code."
              : "Create your first course with a start date so students can start enrolling."}
          </div>
          {!search.trim() && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus size={15} />
              Create Course
            </button>
          )}
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="course-grid">
          {filtered.map((course) => {
            const isFull =
              course.capacity !== null && course.enrolled_count >= course.capacity;
            const fillPercent =
              course.capacity !== null
                ? Math.min(100, Math.round((course.enrolled_count / course.capacity) * 100))
                : 0;

            return (
              <article
                key={course.id}
                className={`course-card ${!course.is_enrollment_open ? "course-card-closed" : ""}`}
              >
                <div className="course-card-top">
                  <span className="code-chip">{course.code}</span>
                  <EnrollmentWindowBadge isOpen={course.is_enrollment_open} isFull={isFull} />
                </div>

                <div>
                  <h2 className="course-title">{course.title}</h2>
                </div>

                <p className="course-desc">
                  {course.description?.trim() || "No description provided."}
                </p>

                <div className="course-meta">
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
                      Enrolled Students
                    </span>
                    <span style={{ fontWeight: 500 }}>
                      {course.enrolled_count}
                      {course.capacity !== null ? ` / ${course.capacity}` : " enrolled"}
                    </span>
                  </div>

                  {course.capacity !== null && (
                    <div className="capacity-bar" aria-label="Course capacity">
                      <div
                        className={`capacity-bar-fill ${isFull ? "full" : ""}`}
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="course-card-footer">
                  <Link
                    to={`/instructor/courses/${course.id}/enrollments`}
                    className="btn btn-primary btn-sm"
                  >
                    <Users size={14} />
                    Students ({course.enrolled_count})
                  </Link>
                  <div className="course-actions-row">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Edit course"
                      aria-label={`Edit ${course.code}`}
                      onClick={() => setEditingCourse(course)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Delete course"
                      aria-label={`Delete ${course.code}`}
                      style={{ color: "var(--danger)" }}
                      onClick={() => setDeleteTarget(course)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <CourseFormModal
          mode="create"
          onSubmit={handleCreateCourse}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {editingCourse && (
        <CourseFormModal
          mode="edit"
          initialCourse={editingCourse}
          onSubmit={handleUpdateCourse}
          onClose={() => setEditingCourse(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete course?"
          message={`Delete "${deleteTarget.title}" (${deleteTarget.code})? All student enrollment records associated with this course will be permanently deleted from the database.`}
          confirmLabel="Delete Course"
          isSubmitting={deleting}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
