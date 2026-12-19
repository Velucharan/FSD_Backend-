import { useState, type FormEvent } from "react";
import { AlertCircle, AlertTriangle } from "lucide-react";
import { ApiError } from "../lib/api";
import { getTodayUtcIso } from "../lib/format";
import type { Course, CourseCreatePayload, CourseUpdatePayload } from "../types/api";
import { Modal } from "./Modal";

interface CourseFormModalProps {
  mode: "create" | "edit";
  initialCourse?: Course;
  onSubmit: (payload: CourseCreatePayload | CourseUpdatePayload) => Promise<void>;
  onClose: () => void;
}

export function CourseFormModal({
  mode,
  initialCourse,
  onSubmit,
  onClose,
}: CourseFormModalProps) {
  const [title, setTitle] = useState(initialCourse?.title ?? "");
  const [code, setCode] = useState(initialCourse?.code ?? "");
  const [description, setDescription] = useState(initialCourse?.description ?? "");
  const [startDate, setStartDate] = useState(
    initialCourse?.start_date ?? getTodayUtcIso(),
  );
  const [capacity, setCapacity] = useState(
    initialCourse?.capacity !== null && initialCourse?.capacity !== undefined
      ? String(initialCourse.capacity)
      : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isPastStartDate = startDate !== "" && startDate < getTodayUtcIso();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const normalizedCode = code.trim().toUpperCase();
    const trimmedDesc = description.trim();
    const parsedCapacity = capacity.trim() === "" ? null : Number(capacity);

    if (trimmedTitle.length < 3) {
      setError("Course title must be at least 3 characters.");
      return;
    }
    if (normalizedCode.length < 2) {
      setError("Course code must be at least 2 characters.");
      return;
    }
    if (!startDate) {
      setError("Please select a start date.");
      return;
    }
    if (
      parsedCapacity !== null &&
      (!Number.isInteger(parsedCapacity) || parsedCapacity <= 0)
    ) {
      setError("Capacity must be a positive whole number, or leave it blank for unlimited.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        title: trimmedTitle,
        code: normalizedCode,
        description: trimmedDesc === "" ? null : trimmedDesc,
        start_date: startDate,
        capacity: parsedCapacity,
      });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save course.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title={mode === "create" ? "Create new course" : "Edit course"}
      subtitle={
        mode === "create"
          ? "Students can enroll on or before the course start date (UTC)."
          : `Updating ${initialCourse?.code}`
      }
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="course-form"
            className="btn btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting && <span className="spinner" />}
            {mode === "create" ? "Create course" : "Save changes"}
          </button>
        </>
      }
    >
      <form id="course-form" className="form-stack" onSubmit={handleSubmit}>
        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={17} />
            <span>{error}</span>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="course-title">
            Course title
          </label>
          <input
            id="course-title"
            className="input"
            type="text"
            placeholder="e.g., Full Stack Web Development"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            minLength={3}
            maxLength={200}
            required
          />
        </div>

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="course-code">
              Course code
            </label>
            <input
              id="course-code"
              className="input mono"
              type="text"
              placeholder="e.g., FSD-23"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              minLength={2}
              maxLength={50}
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="course-capacity">
              <span>Seat capacity</span>
              <span className="field-optional">Optional</span>
            </label>
            <input
              id="course-capacity"
              className="input"
              type="number"
              min={1}
              step={1}
              placeholder="Unlimited"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="course-start-date">
            Start date (enrollment cutoff)
          </label>
          <input
            id="course-start-date"
            className="input"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
          {isPastStartDate ? (
            <span className="field-hint field-hint-warn">
              <AlertTriangle size={13} />
              This date is in the past (UTC) — student enrollments will be rejected.
            </span>
          ) : (
            <span className="field-hint">
              Enrollment closes automatically after this date (UTC).
            </span>
          )}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="course-description">
            <span>Description</span>
            <span className="field-optional">Optional</span>
          </label>
          <textarea
            id="course-description"
            className="textarea"
            placeholder="Outline what students will learn, prerequisites, or schedule details."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
          />
        </div>
      </form>
    </Modal>
  );
}
