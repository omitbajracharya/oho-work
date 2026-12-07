# OHO Work - Full-Stack Project Management & RBAC Platform

OHO Work is a full-stack project management, Kanban task tracking, daily standup, weekly timesheet approval, and real-time collaboration platform built with **Ruby on Rails 8.1 (API-only)** and **Zoneless Angular 22**.

## Live Deployments

- **Frontend (Netlify):** https://oho-work.netlify.app
- **Backend API (Render):** https://oho-work-api.onrender.com
- **Interactive OpenAPI / Swagger Docs:** https://oho-work-api.onrender.com/api-docs
- **Health Check Endpoint:** https://oho-work-api.onrender.com/up

## Demo Credentials

| Role | Name | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **Manager** | Aarav Shrestha | `manager@oho.com.np` | `Password123!` | Full access: create/edit/delete projects & tasks, manage members, approve/reject timesheets, configure Role-Permission Matrix, run interactive Test Suite |
| **Employee** | Omit Bajracharya | `omitbajracharya@gmail.com` | `Password123!` | Assigned project boards, drag-and-drop own tasks, subtasks, time logs, daily standups, weekly timesheet submission, real-time notifications, self-service password change |

## Architecture & Tech Stack

- **Monorepo Structure**
  - `backend/` - Ruby on Rails 8.1 API, PostgreSQL (Neon), Blueprinter serializers, Pundit authorization, ActionCable (`solid_cable`) WebSockets, RSpec + Rswag OpenAPI docs (`/api-docs`).
  - `frontend/` - Zoneless Angular 22 (`provideZonelessChangeDetection()`), Angular Signals (`signal`, `computed`), Bootstrap 5, Bootstrap Icons, Angular CDK Drag-and-Drop, and Vitest unit testing.
- **Authentication & Security**
  - Short-lived HS256 JWT access tokens paired with single-use rotated refresh tokens (`POST /api/v1/auth/refresh`).
  - Account lockout after 5 consecutive failed login attempts (`423 Locked`, `"code": "account_locked"`).
  - Single-flight `shareReplay(1)` HTTP interceptor in Angular that intercepts `401` (`"code": "token_expired"`), rotates tokens once, and replays queued requests transparently.
  - Self-service password change (`POST /api/v1/auth/change_password`) accessible from the user profile menu.
- **Real-Time ActionCable WebSockets (`/cable`)**
  - Authenticated WebSocket connection using JWT query tokens (`ApplicationCable::Connection`).
  - Live Kanban board synchronization (`ProjectBoardChannel`) across active project viewers on task creation, updates, column moves, and deletion.
  - Instant employee notification alerts (`NotificationsChannel`) with unread badge counter and mobile-responsive notification dropdown.
- **Dynamic Role-Permission Matrix**
  - 19 granular permissions grouped across **Projects**, **Tasks**, **Daily Updates**, **Timesheets**, and **Administration**, persisted in PostgreSQL (`permissions` & `role_permissions`).
  - Enforced simultaneously on the backend via Pundit policies (`user.can?(...)`) and on the frontend via `permissionGuard(...)` and the reactive `*appHasPermission` structural directive.
- **Standardized API Error Contract**
  - All API errors return `{ "status": <code_num>, "error": { "code": "<error_code>", "message": "<summary>", "details": [] } }`.

## Local Development Setup

### 1. Backend (Rails 8.1 API)

```bash
cd backend
bundle install
bundle exec rails db:prepare
bundle exec rails db:seed
bundle exec rails server -p 3000
```

### 2. Frontend (Angular 22)

```bash
cd frontend
npm install
npm start
```

## Automated Testing

- **Frontend Unit Tests (Vitest):** Run `cd frontend && npm test -- --watch=false` to execute specs for guards, interceptors, services, directives, and modals.
- **Manager Interactive Test Suite UI:** Log in as Manager (`manager@oho.com.np`) and open **Administration -> Test Suite** (`/test-suite`) to run individual or full-suite checks live in the browser.
- **Backend Specs (RSpec):** Run `cd backend && bundle exec rspec`.
