import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  ClipboardList,
  Eye,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Modal } from "../components/Modal";
import { EnrollmentStatusBadge } from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";
import { api, ApiError } from "../lib/api";
import { formatDate, formatDateTime } from "../lib/format";
import type { Enrollment, EnrollmentStatus } from "../types/api";

type StatusFilter = "ALL" | EnrollmentStatus;

const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "ENROLLED", label: "Enrolled" },
  { value: "COMPLETED", label: "Completed" },
  { value: "DROPPED", label: "Dropped" },
  { value: "REJECTED", label: "Rejected" },
];

export function StudentEnrollmentsPage() {
  const toast = useToast();

  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<Enrollment | null>(null);
  const [dropping, setDropping] = useState(false);

  const [detailEnrollment, setDetailEnrollment] = useState<Enrollment | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.enrollments.my();
      setEnrollments(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load your enrollments.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEnrollments();
  }, [loadEnrollments]);

  const filtered = useMemo(() => {
    if (statusFilter === "ALL") return enrollments;
    return enrollments.filter((item) => item.status === statusFilter);
  }, [enrollments, statusFilter]);

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      ALL: enrollments.length,
      ENROLLED: 0,
      COMPLETED: 0,
      DROPPED: 0,
      REJECTED: 0,
    };
    for (const item of enrollments) {
      map[item.status] += 1;
    }
    return map;
  }, [enrollments]);

  async function handleConfirmDrop() {
    if (!dropTarget) return;
    setDropping(true);
    try {
      const updated = await api.enrollments.drop(dropTarget.id);
      toast.success(
        "Course dropped",
        `Your enrollment in ${updated.course.code} is now marked as DROPPED.`,
      );
      setDropTarget(null);
      await loadEnrollments();
    } catch (err) {
      toast.error(
        "Could not drop course",
        err instanceof ApiError ? err.message : "Please try again.",
      );
    } finally {
      setDropping(false);
    }
  }

  async function handleViewStatus(enrollment: Enrollment) {
    setDetailEnrollment(enrollment);
    setDetailLoading(true);
    try {
      const fresh = await api.enrollments.get(enrollment.id);
      setDetailEnrollment(fresh);
    } catch (err) {
      toast.error(
        "Refresh failed",
        err instanceof ApiError ? err.message : "Could not fetch live enrollment record.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">My Enrollments</h1>
          <p className="page-subtitle">
            Track the status of every course you have enrolled in directly from the database.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void loadEnrollments()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <Link to="/student" className="btn btn-primary">
            <BookOpen size={15} />
            Browse Courses
          </Link>
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-pills" role="tablist" aria-label="Filter enrollments by status">
          {FILTER_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={statusFilter === option.value}
              className={`pill ${statusFilter === option.value ? "active" : ""}`}
              onClick={() => setStatusFilter(option.value)}
            >
              {option.label} ({counts[option.value]})
            </button>
          ))}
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
          <div className="state-title">Loading your enrollments…</div>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="state-box">
          <span className="state-icon">
            <ClipboardList size={22} />
          </span>
          <div className="state-title">
            {statusFilter === "ALL"
              ? "You have no enrollments yet"
              : `No ${statusFilter.toLowerCase()} enrollments`}
          </div>
          <div className="state-desc">
            {statusFilter === "ALL"
              ? "Browse available courses and enroll before the course start date."
              : "Switch to another status filter to view your other course records."}
          </div>
          {statusFilter === "ALL" ? (
            <Link to="/student" className="btn btn-primary btn-sm">
              Explore Courses
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setStatusFilter("ALL")}
            >
              Show all enrollments
            </button>
          )}
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="panel">
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Instructor</th>
                  <th>Start Date</th>
                  <th>Enrolled On</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((enrollment) => (
                  <tr key={enrollment.id}>
                    <td>
                      <div className="table-primary-text">{enrollment.course.title}</div>
                      <div className="table-sub-text mono">{enrollment.course.code}</div>
                    </td>
                    <td>{enrollment.course.instructor_name}</td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <CalendarClock size={14} style={{ color: "var(--text-muted)" }} />
                        {formatDate(enrollment.course.start_date)}
                      </span>
                    </td>
                    <td>{formatDateTime(enrollment.enrolled_at)}</td>
                    <td>
                      <EnrollmentStatusBadge status={enrollment.status} />
                    </td>
                    <td>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "flex-end",
                          gap: 8,
                        }}
                      >
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => void handleViewStatus(enrollment)}
                        >
                          <Eye size={13} />
                          Status
                        </button>
                        {enrollment.status === "ENROLLED" && (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => setDropTarget(enrollment)}
                          >
                            <Trash2 size={13} />
                            Drop
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {dropTarget && (
        <ConfirmDialog
          title="Drop course enrollment?"
          message={`Are you sure you want to drop "${dropTarget.course.title}" (${dropTarget.course.code})? Your status will be updated to DROPPED. You can only re-enroll if the course start date (${formatDate(dropTarget.course.start_date)}) has not passed.`}
          confirmLabel="Drop Course"
          isSubmitting={dropping}
          onConfirm={() => void handleConfirmDrop()}
          onCancel={() => setDropTarget(null)}
        />
      )}

      {detailEnrollment && (
        <Modal
          title="Enrollment Status"
          subtitle={`${detailEnrollment.course.code} · ${detailEnrollment.course.title}`}
          size="sm"
          onClose={() => setDetailEnrollment(null)}
          footer={
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDetailEnrollment(null)}
            >
              Close
            </button>
          }
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <EnrollmentStatusBadge status={detailEnrollment.status} />
            {detailLoading && <span className="spinner" />}
          </div>
          <div className="detail-list">
            <div className="detail-item">
              <div className="detail-item-label">Enrollment ID</div>
              <div className="detail-item-value mono">#{detailEnrollment.id}</div>
            </div>
            <div className="detail-item">
              <div className="detail-item-label">Instructor</div>
              <div className="detail-item-value">{detailEnrollment.course.instructor_name}</div>
            </div>
            <div className="detail-item">
              <div className="detail-item-label">Course Start Date</div>
              <div className="detail-item-value">
                {formatDate(detailEnrollment.course.start_date)}
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-item-label">Enrolled At</div>
              <div className="detail-item-value" style={{ fontSize: 12.5 }}>
                {formatDateTime(detailEnrollment.enrolled_at)}
              </div>
            </div>
            <div className="detail-item" style={{ gridColumn: "1 / -1" }}>
              <div className="detail-item-label">Last Status Update</div>
              <div className="detail-item-value" style={{ fontSize: 12.5 }}>
                {formatDateTime(detailEnrollment.updated_at)}
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
