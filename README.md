# Course Enrollment Management System (FSD-23)

## Project Overview
A full-stack **Course Enrollment Management System (FSD-23)** built with a FastAPI + SQLAlchemy backend and a React + TypeScript + Vite frontend. It allows **Instructors** to create and manage courses with start dates and view enrolled students, and allows **Students** to browse available courses, enroll before or on the course start date, and track their enrollment status.

Key capabilities:
- **Database-backed persistence** using SQLAlchemy ORM (SQLite for local development, PostgreSQL-ready for production via `DATABASE_URL`).
- **JWT-based authentication** protecting all course and enrollment endpoints.
- **Role-Based Access Control (RBAC)** enforcing `STUDENT` and `INSTRUCTOR` permissions.
- **Critical Start-Date Validation**: Any student enrollment attempt after a course's `start_date` is strictly rejected (`400 Bad Request`).

---

## Tech Stack Used
### Backend
- **Language**: Python 3.13
- **Web Framework**: FastAPI (`0.115.6`) + Uvicorn (`0.34.0`)
- **ORM & Database**: SQLAlchemy (`2.0.36`) with SQLite (local) / PostgreSQL (production)
- **Validation & Settings**: Pydantic v2 (`2.10.4`) + `pydantic-settings` (`2.7.1`)
- **Authentication & Security**: `PyJWT` (`2.10.1`) + `bcrypt` (`4.2.1`)
- **Testing**: `pytest` (`8.3.4`) + `httpx` (`0.28.1`)

### Frontend (`frontend/`)
- **Framework**: React 18 + TypeScript + Vite
- **Routing & RBAC Guards**: `react-router-dom` v7
- **Icons & Styling**: `lucide-react` + responsive custom CSS design system
- **API Integration**: Typed Fetch client configured via `VITE_API_BASE_URL`

---

## User Roles and Permissions

| Role | Capabilities & API Permissions |
| :--- | :--- |
| **STUDENT** | Register & log in (`JWT`); view all/available courses and course details; enroll in courses (rejected if current UTC date > `start_date`, duplicate, or full); view own enrolled courses and enrollment status; drop own enrollment. |
| **INSTRUCTOR** | Register & log in (`JWT`); create courses with start dates; list own created courses; update and delete own courses; view enrolled students for own courses; update student enrollment statuses (`ENROLLED`, `COMPLETED`, `DROPPED`, `REJECTED`). |

---

## API Endpoints

All endpoints under `/api/courses` and `/api/enrollments`, plus `/api/auth/me`, require `Authorization: Bearer <token>`.

### Health Check
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | Root metadata route linking to `/docs` and `/health` |
| `GET` | `/health` | Public | Service health check |

### Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a `STUDENT` or `INSTRUCTOR` account and return a JWT |
| `POST` | `/api/auth/login` | Public | Authenticate with email/password and return a JWT |
| `GET` | `/api/auth/me` | Authenticated | Get the current user's profile |

### Courses (`/api/courses`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/courses` | `INSTRUCTOR` | Create a new course with `title`, `code`, `start_date`, optional `description` & `capacity` |
| `GET` | `/api/courses` | Authenticated | List courses dynamically (`?available_only=true`, `?search=...`) |
| `GET` | `/api/courses/my` | `INSTRUCTOR` | List courses created by the logged-in instructor |
| `GET` | `/api/courses/{course_id}` | Authenticated | Fetch dynamic details for a single course |
| `PUT` / `PATCH` | `/api/courses/{course_id}` | Owning `INSTRUCTOR` | Update a course owned by the instructor |
| `DELETE` | `/api/courses/{course_id}` | Owning `INSTRUCTOR` | Delete a course owned by the instructor |
| `GET` | `/api/courses/{course_id}/enrollments` | Owning `INSTRUCTOR` | View enrolled students and statuses for a course |

### Enrollments (`/api/enrollments`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/enrollments` | `STUDENT` | Enroll in a course (rejected if today > `course.start_date`) |
| `GET` | `/api/enrollments/my` | `STUDENT` | View the student's enrolled courses and enrollment statuses |
| `GET` | `/api/enrollments/{enrollment_id}` | Student owner or Course `INSTRUCTOR` | View a specific enrollment record and status |
| `PATCH` | `/api/enrollments/{enrollment_id}/drop` | Owning `STUDENT` | Drop an active course enrollment |
| `PATCH` | `/api/enrollments/{enrollment_id}/status` | Owning `INSTRUCTOR` | Update a student's enrollment status |

---

## Database Schema

### `users`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | Integer | Primary Key, Indexed |
| `name` | String(120) | Not Null |
| `email` | String(255) | Unique, Not Null, Indexed |
| `password_hash` | String(255) | Not Null |
| `role` | Enum(`STUDENT`, `INSTRUCTOR`) | Not Null |
| `created_at` | DateTime (UTC) | Not Null |

### `courses`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | Integer | Primary Key, Indexed |
| `title` | String(200) | Not Null |
| `code` | String(50) | Unique, Not Null, Indexed |
| `description` | Text | Nullable |
| `start_date` | Date | Not Null, Indexed |
| `capacity` | Integer | Nullable |
| `instructor_id` | Integer | Foreign Key -> `users.id` (`ON DELETE CASCADE`), Not Null |
| `created_at` | DateTime (UTC) | Not Null |
| `updated_at` | DateTime (UTC) | Not Null |

### `enrollments`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | Integer | Primary Key, Indexed |
| `student_id` | Integer | Foreign Key -> `users.id` (`ON DELETE CASCADE`), Not Null |
| `course_id` | Integer | Foreign Key -> `courses.id` (`ON DELETE CASCADE`), Not Null |
| `status` | Enum(`ENROLLED`, `DROPPED`, `COMPLETED`, `REJECTED`) | Not Null, Default `ENROLLED` |
| `enrolled_at` | DateTime (UTC) | Not Null |
| `updated_at` | DateTime (UTC) | Not Null |
| — | Unique Constraint | `(student_id, course_id)` |

---

## Project Folder Structure

```text
FSD_Backend-/
├── app/
│   ├── core/
│   │   ├── config.py          # Environment-based configuration
│   │   ├── database.py        # SQLAlchemy engine & session management
│   │   └── security.py        # bcrypt hashing & JWT creation/validation
│   ├── dependencies/
│   │   └── auth.py            # JWT bearer dependency & RBAC guards
│   ├── models/
│   │   ├── user.py
│   │   ├── course.py
│   │   └── enrollment.py
│   ├── schemas/
│   │   ├── auth.py
│   │   ├── course.py
│   │   └── enrollment.py
│   ├── services/
│   │   ├── auth_service.py
│   │   ├── course_service.py
│   │   └── enrollment_service.py
│   ├── routes/
│   │   ├── auth.py
│   │   ├── courses.py
│   │   └── enrollments.py
│   └── main.py                # FastAPI entrypoint
├── tests/
│   ├── conftest.py
│   ├── test_auth.py
│   ├── test_courses.py
│   └── test_enrollments.py
├── frontend/
│   ├── src/
│   │   ├── components/        # AppShell, ProtectedRoute, modals, badges
│   │   ├── context/           # AuthContext, ToastContext
│   │   ├── lib/               # Typed API client & date/format helpers
│   │   ├── pages/             # Login, Register, Student & Instructor views
│   │   ├── types/             # TypeScript API interfaces
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vercel.json
│   └── vite.config.ts
├── .env.example
├── .gitignore
├── Procfile
├── README.md
├── render.yaml
└── requirements.txt
```

---

## Steps to Run the Project Locally

1. **Clone the repository**
   ```bash
   git clone https://github.com/Velucharan/FSD_Backend-.git
   cd FSD_Backend-
   ```

2. **Create and activate a virtual environment**
   - Windows (PowerShell):
     ```powershell
     python -m venv .venv
     .\.venv\Scripts\Activate.ps1
     ```
   - macOS / Linux:
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables**
   Copy `.env.example` to `.env` and set a strong `JWT_SECRET_KEY`:
   ```bash
   cp .env.example .env
   ```
   Key variables:
   - `DATABASE_URL` (defaults to `sqlite:///./course_enrollment.db`)
   - `JWT_SECRET_KEY` (required, minimum 16 characters)
   - `JWT_ALGORITHM` (default `HS256`)
   - `ACCESS_TOKEN_EXPIRE_MINUTES` (default `60`)
   - `CORS_ORIGINS` (comma-separated allowed frontend URLs)

5. **Run the FastAPI server**
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   - API Base URL: `http://127.0.0.1:8000`
   - Interactive Swagger Docs: `http://127.0.0.1:8000/docs`

6. **Run the test suite**
   ```bash
   pytest -v
   ```

7. **Run the frontend locally** (in a separate terminal)
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   npm run dev
   ```
   - Frontend URL: `http://localhost:5173`
   - Ensure `VITE_API_BASE_URL` in `frontend/.env` points to your running backend (`http://127.0.0.1:8000` locally, or your deployed backend URL in production).

---

## Live Frontend and Backend Links
- **Live Frontend URL**: [https://fsd-backend-kappa.vercel.app](https://fsd-backend-kappa.vercel.app)
- **Live Backend URL**: [https://fsd-23-course-enrollment-api.onrender.com](https://fsd-23-course-enrollment-api.onrender.com)
- **Swagger API Docs**: [https://fsd-23-course-enrollment-api.onrender.com/docs](https://fsd-23-course-enrollment-api.onrender.com/docs)
- **Health Check**: [https://fsd-23-course-enrollment-api.onrender.com/health](https://fsd-23-course-enrollment-api.onrender.com/health)
- **GitHub Repository**: [https://github.com/Velucharan/FSD_Backend-](https://github.com/Velucharan/FSD_Backend-)
