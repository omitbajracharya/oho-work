# OHO Work — Full-Stack Project Management & RBAC Platform

OHO Work is a full-stack project management, Kanban task tracking, daily standup, and weekly timesheet approval platform built with **Ruby on Rails 8 (API-only)** and **Zoneless Angular**.

## Architecture & Tech Stack

* **Monorepo Structure**
  * `backend/` — Ruby on Rails 8 API, PostgreSQL, Blueprinter serializers, Pundit authorization, RSpec + Rswag OpenAPI documentation (`/api-docs`).
  * `frontend/` — Zoneless Angular (`provideZonelessChangeDetection()`), Signals (`signal`, `computed`), Bootstrap 5, Bootstrap Icons, and Angular CDK Drag-and-Drop.
* **Authentication & Security**
  * Short-lived HS256 JWT access tokens paired with single-use rotated refresh tokens (`POST /api/v1/auth/refresh`).
  * Account lockout after 5 consecutive failed login attempts (`423 Locked`, `"code": "account_locked"`).
  * Single-flight `shareReplay(1)` HTTP interceptor in Angular that intercepts `401` (`"code": "token_expired"`), rotates tokens once, and replays queued requests transparently.
* **Dynamic Role-Permission Matrix**
  * 19 granular permissions grouped across **Projects**, **Tasks**, **Daily Updates**, **Timesheets**, and **Administration**, persisted in PostgreSQL (`permissions` & `role_permissions`).
  * Enforced simultaneously on the backend via Pundit policies (`user.can?(...)`) and on the frontend via `permissionGuard(...)` and the reactive `*appHasPermission` structural directive.
* **Standardized API Error Contract**
  ```json
  {
    "status": 401,
    "error": {
      "code": "token_expired",
      "message": "Access token has expired.",
      "details": []
    }
  }