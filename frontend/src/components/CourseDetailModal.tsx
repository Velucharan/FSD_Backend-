import { useEffect, useState } from "react";
import { AlertCircle, CalendarClock, Lock, Users } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { formatDate, formatDateTime, getDaysUntilUtcDate } from "../lib/format";
import type { Course, Enrollment } from "../types/api";
import { Modal } from "./Modal";
import { EnrollmentStatusBadge, EnrollmentWindowBadge } from "./StatusBadge";

interface CourseDetailModalProps {
  courseId: number;
  enrollment?: Enrollment;
  canEnroll?: boolean;
  isEnrolling?: boolean;
  onEnroll?: (course: Course) => void;
  onClose: () => void;
}

export function CourseDetailModal({
  courseId,
  enrollment,
  canEnroll = false,
  isEnrolling = false,
  onEnroll,
  onClose,
}: CourseDetailModalProps) {
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api.courses
      .get(courseId)
      .then((data) => {
        if (active) setCourse(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : "Failed to load course details.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  const isFull =
    course !== null && course.capacity !== null && course.enrolled_count >= course.capacity;
  const daysUntilStart = course ? getDaysUntilUtcDate(course.start_date) : 0;
  const alreadyActiveOrFinal =
    enrollment !== undefined && enrollment.status !== "DROPPED";
  const allowEnrollAction =
    canEnroll && course !== null && course.is_enrollment_open && !isFull && !alreadyActiveOrFinal;

  return (
    <Modal
      title={course ? course.title : "Course details"}
      subtitle={course ? `Taught by ${course.instructor_name}` : undefined}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          {allowEnrollAction && course && onEnroll && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={isEnrolling}
              onClick={() => onEnroll(course)}
            >
              {isEnrolling && <span className="spinner" />}
              {enrollment?.status === "DROPPED" ? "Re-enroll in course" : "Enroll in course"}
            </button>
          )}
        </>
      }
    >
      {loading && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "24px 0" }}>
          <span className="spinner" />
          <span style={{ color: "var(--text-secondary)" }}>Fetching live course data…</span>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && course && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="code-chip">{course.code}</span>
            <EnrollmentWindowBadge isOpen={course.is_enrollment_open} isFull={isFull} />
            {enrollment && <EnrollmentStatusBadge status={enrollment.status} />}
          </div>

          {!course.is_enrollment_open && (
            <div className="alert alert-warning">
              <Lock size={16} />
              <span>
                Enrollment closed. This course started on <strong>{formatDate(course.start_date)}</strong>{" "}
                and new enrollments are rejected after the start date (UTC).
              </span>
            </div>
          )}

          {course.is_enrollment_open && isFull && !alreadyActiveOrFinal && (
            <div className="alert alert-warning">
              <Users size={16} />
              <span>This course has reached its maximum capacity of {course.capacity} students.</span>
            </div>
          )}

          <div>
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--text-muted)",
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                marginBottom: 6,
              }}
            >
              Description
            </div>
            <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.6 }}>
              {course.description?.trim() || "No description provided by the instructor."}
            </p>
          </div>

          <div className="detail-list">
            <div className="detail-item">
              <div className="detail-item-label">Start Date (Enrollment Cutoff)</div>
              <div className="detail-item-value" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <CalendarClock size={14} style={{ color: "var(--primary)" }} />
                {formatDate(course.start_date)}
              </div>
              <div className="table-sub-text">
                {daysUntilStart > 0
                  ? `Starts in ${daysUntilStart} day${daysUntilStart === 1 ? "" : "s"}`
                  : daysUntilStart === 0
                    ? "Last day to enroll (UTC)"
                    : `Started ${Math.abs(daysUntilStart)} day${Math.abs(daysUntilStart) === 1 ? "" : "s"} ago`}
              </div>
            </div>

            <div className="detail-item">
              <div className="detail-item-label">Active Enrollments</div>
              <div className="detail-item-value">
                {course.enrolled_count}
                {course.capacity !== null ? ` / ${course.capacity}` : " enrolled"}
              </div>
              <div className="table-sub-text">
                {course.capacity !== null
                  ? `${Math.max(course.capacity - course.enrolled_count, 0)} seat(s) remaining`
                  : "Unlimited capacity"}
              </div>
            </div>

            <div className="detail-item">
              <div className="detail-item-label">Instructor</div>
              <div className="detail-item-value">{course.instructor_name}</div>
            </div>

            <div className="detail-item">
              <div className="detail-item-label">Last Updated</div>
              <div className="detail-item-value" style={{ fontSize: 12.5 }}>
                {formatDateTime(course.updated_at)}
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
