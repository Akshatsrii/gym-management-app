# Lean & Fit Gym — Frontend & Backend Developer Documentation

This document is the technical guide for backend developers integrating and extending the **Lean & Fit Gym** React Native (Expo) frontend with `Gym_backend` (or any custom REST API).

The frontend supports both:
- **Live Backend Mode (`ENV.USE_MOCK_API = false`, current default)** — connected to `Gym_backend` (Express + PostgreSQL on `/api`), with local `AsyncStorage` overlays only where backend tables are still being built (e.g. diet plans and addresses).
- **Offline Mock Mode (`ENV.USE_MOCK_API = true`)** — 100% self-contained using `AsyncStorage` seed data (`8` mock members and seeded payments).

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Architecture & Data Flow](#2-architecture--data-flow)
3. [Complete File-by-File Guide](#3-complete-file-by-file-guide)
4. [TypeScript Data Models & DTOs](#4-typescript-data-models--dtos)
5. [Recommended Database Schema](#5-recommended-database-schema)
6. [Authentication & Error Contract](#6-authentication--error-contract)
7. [Complete REST API Specification](#7-complete-rest-api-specification)
8. [Business Rules & Validation Logic](#8-business-rules--validation-logic)
9. [How to Switch from Mock Mode to Live Backend](#9-how-to-switch-from-mock-mode-to-live-backend)
10. [Testing Checklist for Backend Integration](#10-testing-checklist-for-backend-integration)

---

## 1. Product Overview

- **Target User:** **Gym Owner / Admin only** (`role: "admin"`).
- **No Member Login:** Gym members do not sign into the app. Instead, the admin manages member records, fees, renewals, and diet plans, and shares **subscription details**, **diet plans**, and **payment/expiry reminders** directly to the member via **WhatsApp** (`https://wa.me/91<phone>?text=...`) and **Email** (`mailto:...`).
- **Frontend Stack:** React Native + Expo SDK 58 + TypeScript (strict mode) + Expo Router + React Context + AsyncStorage.

---

## 2. Architecture & System Design (HLD & LLD)

### High-Level Design (HLD) — Decoupled Ports & Adapters

```text
┌───────────────────────────────────────────────────────────────────────────┐
│ FRONTEND (Expo React Native + TypeScript)                                 │
│  Screens (app/*) ──▶ Independent Contexts (AuthContext, MemberContext)    │
│                             │                                             │
│                             ▼                                             │
│  Ports (IAuthService, IMemberService) + Route Registry (endpoints.ts)     │
│     ├── Mock Adapters  (services/auth/mockAuthAdapter.ts, members/mock*)  │
│     └── HTTP Adapters  (services/auth/httpAuthAdapter.ts, members/http*)  │
└─────────────────────────────┬─────────────────────────────────────────────┘
                              │ HTTPS JSON + Bearer JWT
                              ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ BACKEND (Gym_backend — Express + PostgreSQL)                              │
│  Routes (/api/*) ─▶ Auth Middleware (isAdmin) ─▶ Thin Controllers         │
│                                                       │                   │
│                                                       ▼                   │
│  Domain Services (AdminService, PaymentService, PlanService, UserService) │
│     ├── Throws domain AppError (statusCode, field)                        │
│     └── Constructor-injected Repositories (Models) ─▶ DTOs ─▶ PostgreSQL  │
└───────────────────────────────────────────────────────────────────────────┘
```

### Low-Level Design (LLD) — Zero Cross-Module Coupling Rules
1. **Auth & Members Contexts are decoupled:** `MemberProvider` receives `isAuthenticated` and `isAuthLoading` props from `RootLayout` (`frontend/app/_layout.tsx`) instead of importing `AuthContext`.
2. **Backend Routes centralized in `frontend/services/endpoints.ts`:** Updating any REST endpoint path only edits `endpoints.ts`.
3. **Login & Signup are independent service methods:** `AdminService.signupAdmin()` and `AdminService.loginAdmin()` validate input, throw `AppError`, and issue JWTs independently from Express `req`/`res` (`Controllers/adminController.js`).
4. **Payments domain logic lives in `PaymentService`:** `PaymentController` has no dependency on `UserServices` or `PlansServices`; `PaymentService.recordMemberPayment()` handles plan/due/cycle math (`calculateCyclePaid`), mode normalization (`UPI` | `CASH`), and completed/pending status transitions via injected repositories.

### Startup & Auth Sequence
1. [`frontend/app/_layout.tsx`](frontend/app/_layout.tsx) wraps the app in `SafeAreaProvider` → `AuthProvider` → `MemberGate` (`MemberProvider`).
2. `AuthProvider` calls `authService.restoreSession()` on mount (verifies stored JWT via `GET /api/plans`). If `401`/`403`, clears token and routes to `/auth`.
3. When `isAuthenticated` becomes `true`, `MemberProvider` calls `memberService.fetchAll()` (`GET /api/plans`, `/api/users`, `/api/payments`).
4. `RootNavigator` keeps a loading spinner visible until both `authLoading` and `membersLoading` finish.

---

## 3. Complete File-by-File Guide

All frontend application files live inside `frontend/`.

### Root & Frontend Configuration Files
| File | Purpose |
| --- | --- |
| `README.md` | Root overview, Mermaid diagrams, and setup instructions. |
| `BACKEND_HANDOFF.md` | This backend & codebase documentation file. |
| `frontend/package.json` | Dependencies (`expo`, `expo-router`, `@react-native-async-storage/async-storage`, `@expo/vector-icons`, `@react-native-community/datetimepicker`, `react-native-safe-area-context`, `react-native-web`) and scripts (`start`, `android`, `ios`, `web`). Entry point is `expo-router/entry`. |
| `frontend/app.json` | Expo config: app name (`Lean & Fit Gym`), slug (`lean-and-fit-gym`), URL scheme (`leanandfitgym`), dark UI style (`#121417`), Expo Router plugin, DateTimePicker plugin, and Metro web bundler. |
| `frontend/tsconfig.json` | TypeScript strict config extending `expo/tsconfig.base`. |
| `frontend/.env.example` | Environment template for `EXPO_PUBLIC_API_URL`. |
| `frontend/index.ts` / `frontend/App.tsx` | Default Expo template entry files kept for compatibility; actual routing entry is `expo-router/entry` (`frontend/app/_layout.tsx`). |

### `app/` — Expo Router Screens
| File | Route | What It Does & Backend Interaction |
| --- | --- | --- |
| `app/_layout.tsx` | Root | Mounts `AuthProvider`, `MemberProvider`, `StatusBar`, and `RootNavigator` (redirects unauthenticated users to `/auth`, authenticated admins to `/admin`). Registers all stack routes. |
| `app/index.tsx` | `/` | Initial loading spinner while `RootNavigator` resolves session and redirects. |
| `app/auth.tsx` | `/auth` | Owner Login & Sign Up tabbed screen (`Sign In` / `Sign Up`) with Lean & Fit logo (`assets/gym-logo.jpg`), show/hide password, inline validation, and `useAuth().login()` / `useAuth().register()`. |
| `app/admin/index.tsx` | `/admin` | Responsive Dashboard (Desktop `DashboardSidebar` + Mobile pill nav): search bar, Welcome banner (`banner-dumbbell.jpg`), 4 KPI cards (`Total Customers`, `Paid Members`, `Unpaid Members`, `Total Revenue`), paginated `Customers` table (`All/Paid/Unpaid/UPI/Cash` filters + real WhatsApp/Gmail `BrandIcon` + `⋮` actions), `PaymentDonutChart`, `Quick Stats`, `Recent Activity`, `Upcoming Reminders`, and inline Collect Payment modal. Starts cleanly with `0` initial data. |
| `app/admin/profile.tsx` | `/admin/profile` | Admin Profile: shows **Gym Owner**, email, phone, **Lean & Fit Gym** summary metrics, **Clear Local Data** (`resetMockData()` — mock mode only), and **Logout** (`logout()`). |
| `app/admin/member-form.tsx` | `/admin/member-form` (`?id=...`) | Step 1 of 2 (Member Details with `← Back` + Date of Birth Calendar picker & live Age badge) → navigates to Step 2 `/admin/member-subscription`; also handles Edit Member when `?id=` is provided. |
| `app/admin/member-subscription.tsx` | `/admin/member-subscription` | Step 2 of 2 (Subscription & Payment): `← Back`, saved member summary, 6-plan 2-column grid + Start/Expiry dates, `Pay Full` / `Pay Later (₹0)` / `Manual` amount, `UPI (Online)` / `Cash` `PaymentModeSelector`, saves member + initial payment and redirects cleanly to `/admin` Dashboard. |
| `app/admin/member/[id].tsx` | `/admin/member/:id` | Member Detail hub: contact info, **Subscription Details** + **Days Remaining** + **Paid via UPI (Online)** & **Paid via Cash** breakdown + WhatsApp/Email share, **Diet Plan** preview + Assign/Edit + WhatsApp/Email share, **Send Complete Plan & Diet**, **Payment History**, **Edit Member**, **Renew Membership** modal (6 plans + Full/Pay Later/Manual + `UPI`/`Cash`), and **Delete Member**. |
| `app/admin/payments.tsx` | `/admin/payments` | Payments screen: **Total Collected** (with overall `UPI` / `Cash` split) & **Total Pending** summary cards, **All / Paid / Due** filter chips, member rows with Total/Paid/Due + per-customer `UPI` / `Cash` pills, **Record Payment** modal (**Pay Full Due** / **Manual Amount**, `UPI (Online)` / `Cash` `PaymentModeSelector`, live remaining preview, date picker), and WhatsApp/Email fee reminder buttons. |
| `app/admin/diet-plans.tsx` | `/admin/diet-plans` (`?memberId=...`) | Diet Plan editor: searchable member picker modal, 1-tap **Quick Templates** (`Weight Loss`, `Muscle Gain`, `Balanced Veg`), inputs for `breakfast`, `lunch`, `snack`, `dinner`, `notes`, **Save Diet Plan** (`updateDietPlan()`), and **Send Diet Plan to Member** (WhatsApp / Email). |
| `app/admin/reminders.tsx` | `/admin/reminders` | Follow-up list of members who are **Expiring** (`<= 7` days), **Expired** (`< 0` days), or have `due > 0`. Includes **All / Expiring / Expired / Fee Due** filter chips and manual **WhatsApp** & **Email** buttons. |

### `services/` — Decoupled Backend & Storage Adapter Layer
| File | Purpose |
| --- | --- |
| `services/config.ts` | Holds `ENV.USE_MOCK_API` (`false`), `ENV.API_BASE_URL` (`http://localhost:3000/api`), `ENV.REQUEST_TIMEOUT_MS` (`15000`), and `STORAGE_KEYS`. |
| `services/endpoints.ts` | Centralized REST path registry (`ENDPOINTS.AUTH`, `ENDPOINTS.PLANS`, `ENDPOINTS.USERS`, `ENDPOINTS.PAYMENTS`). |
| `services/apiClient.ts` | Generic `apiRequest<T>()` wrapper around `fetch` with automatic `Authorization: Bearer <token>` injection, timeout, JSON parsing, and `ApiError`. |
| `services/auth/` | Isolated auth adapters: `types.ts` (`IAuthService`), `mockAuthAdapter.ts`, `httpAuthAdapter.ts` (`POST /admin/login`, `POST /admin/signup`, `GET /plans`). |
| `services/authService.ts` | Clean facade selecting `MockAuthService` or `HttpAuthService` via `ENV.USE_MOCK_API`. |
| `services/members/` | Isolated member & payment adapters: `types.ts` (`IMemberService`), `mappers.ts` (DTO conversion & `computeCurrentCyclePaid`), `mockMemberAdapter.ts`, `httpMemberAdapter.ts`. |
| `services/memberService.ts` | Clean facade selecting `MockMemberService` or `HttpMemberService` via `ENV.USE_MOCK_API`. |
| `services/index.ts` | Barrel export for `ENV`, `STORAGE_KEYS`, `ApiError`, `apiRequest`, `authService`, `memberService`, and interfaces. |

### `context/` — React State Providers
| File | Purpose |
| --- | --- |
| `context/AuthContext.tsx` | Independent auth provider managing `user` (`AuthSession \| null`) and `isLoading`. Exposes `login`, `register`, and `logout`. |
| `context/MemberContext.tsx` | Decoupled from `AuthContext` (receives `isAuthenticated` / `isAuthLoading` props from `_layout.tsx`). Exposes `members`, `payments`, `plans`, and CRUD/payment actions. |

### `data/` — Types, Seed Data & Templates
| File | Purpose |
| --- | --- |
| `data/types.ts` | All domain models (`Member`, `DietPlan`, `MembershipPlan`, `UserAccount`, `AuthSession`, `PaymentRecord`, `PaymentMode`) and API DTOs (`LoginRequestDTO`, `AuthResponseDTO`, `CreateMemberDTO`, `UpdateMemberDTO`, `RenewMemberDTO`, `RecordPaymentDTO`, `RecordPaymentResponseDTO`). |
| `data/plans.ts` | `PLAN_CATALOG`, `PLAN_MONTHS`, `PLAN_DEFAULT_FEE`, `getPlanMonths`, and `getDefaultPlanFee` for the 6 Lean & Fit Gym plans (`1 Month`, `3 Months`, `6 Months`, `1 Year`, `Girls Offer`, `Personal Training`). |
| `data/mockAuth.ts` | Demo Admin account (`admin@gym.com` / `admin123`) used by `MockAuthService`. |
| `data/mockMembers.ts` | `createMockMembers()` generating 8 realistic members anchored relative to today's date covering all 6 Lean & Fit Gym plans (active, expiring within 7 days, expired, paid, and pending payment scenarios). |
| `data/dietTemplates.ts` | `DIET_TEMPLATES` (`Weight Loss`, `Muscle Gain`, `Balanced Veg`) for 1-tap form prefill on the Diet Plans screen. |

### `utils/` — Pure Business Logic & Helpers
| File | Purpose |
| --- | --- |
| `utils/date.ts` | `toISODate`, `parseISODate` (handles both `YYYY-MM-DD` and full ISO-8601 strings), `addDays`, `addMonths` (with month-end clamping), `computeExpiryDate` (`1`, `3`, `6`, `12` months via `getPlanMonths`), `getDaysRemaining`, `getMembershipStatus` (`expired` / `expiring` / `active`), `formatDisplayDate`. |
| `utils/member.ts` | Re-exports `PLAN_DEFAULT_FEE` & `getDefaultPlanFee`, and provides `getPendingAmount`, `getPaymentStatus`, and `getMemberPaymentBreakdown` (`upiPaid`, `cashPaid`, `latestMode`). |
| `utils/validation.ts` | `normalizeEmail`, `normalizePhone`, `normalizeDigits`, `sanitizePhoneInput`, `sanitizeNumericInput`, `validateName`, `validateEmail`, `validatePhone`, `validatePassword`, `validateConfirmPassword`, `isDuplicatePhone`. |
| `utils/messaging.ts` | Client-side `Linking` helpers: `sendWhatsAppMessage`, `sendEmailMessage`, `hasDietContent`, `buildReminderMessage`, `buildSubscriptionDetailsMessage`, `buildDietPlanMessage`, `buildCompleteSummaryMessage`. |

### `components/`, `theme/` & `assets/`
| File | Purpose |
| --- | --- |
| `theme/index.ts` | Design tokens: `colors` (`background: #121417`, `card: #1C2026`, `accent: #C6F432`, `text: #FFFFFF`, `muted: #9AA3AF`, `danger: #FF5A5F`, `warning: #FFB020`), `spacing`, `radius`, `typography`. |
| `components/Button.tsx` | Pressable button (`primary`, `secondary`, `danger`, `ghost`; sizes `sm`, `md`, `lg`; loading spinner; optional `leftIcon`). |
| `components/Input.tsx` | Dark text input with label, focus/error border, helper text, `leftIcon`, `rightElement`, and multiline support. |
| `components/Card.tsx` | Dark surface container (`default`, `elevated`, `outlined`) with optional `onPress`. |
| `components/Badge.tsx` | Status pill (`accent`, `warning`, `danger`, `muted`) with optional status dot. |
| `components/EmptyState.tsx` | Centered empty state with icon, title, description, and optional CTA button. |
| `components/MemberCard.tsx` | Member summary card with initials avatar, phone, address, plan, paid/due, expiry & days left, membership badge + outside `Pending ₹...` / `Paid ✓` badge, per-member `UPI` / `Cash` mode tags, and 1-tap `Pay Due` / WhatsApp / Email / Details footer. |
| `components/PaymentModeSelector.tsx` | Two-button selector for marking payments as **UPI (Online)** or **Cash** across Add Member, Collect Payment, Payments screen, and Renew modals. |
| `components/index.ts` | Barrel export for all components. |
| `assets/gym-logo.jpg` & `assets/gym-hero.jpg` | Custom Lean & Fit Gym neon-lime LF monogram logo (plus `icon.png`, `android-icon-foreground.png`, `splash-icon.png`, `favicon.png`) and gym hero banner bundled via `require(...)`. |

---

## 4. TypeScript Data Models & DTOs

All models live in [`frontend/data/types.ts`](frontend/data/types.ts):

```ts
export type MembershipPlan =
  | '1 Month'
  | '3 Months'
  | '6 Months'
  | '1 Year'
  | 'Girls Offer'
  | 'Personal Training'
  | (string & {});
export type PaymentMode = 'Cash' | 'UPI';
export type UserRole = 'admin';

export interface DietPlan {
  breakfast: string;
  lunch: string;
  snack: string;
  dinner: string;
  notes: string;
}

export interface Member {
  id: string;
  name: string;
  phone: string;        // Stored e.g. "+91 9876543210"
  email: string;        // Normalized lowercase
  address: string;
  plan: MembershipPlan;
  totalFee: number;
  amountPaid: number;
  startDate: string;    // "YYYY-MM-DD" (ISO timestamps also accepted by frontend)
  expiryDate: string;   // "YYYY-MM-DD" (ISO timestamps also accepted by frontend)
  dietPlan: DietPlan;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthSession {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: 'admin';
}

export interface PaymentRecord {
  id: string;
  memberId: string;
  amount: number;
  date: string;         // "YYYY-MM-DD"
  mode: PaymentMode;    // "Cash" | "UPI"
  note?: string;
  createdAt?: string;
}
```

---

## 5. Recommended Database Schema

If using **PostgreSQL** (or any relational DB), here is the exact normalized structure matching the frontend models:

### `admins`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID / VARCHAR` | `PRIMARY KEY` |
| `name` | `VARCHAR(120)` | `NOT NULL` |
| `phone` | `VARCHAR(20)` | `NOT NULL` |
| `email` | `VARCHAR(160)` | `UNIQUE NOT NULL` (stored lowercase) |
| `password_hash` | `TEXT` | `NOT NULL` (never returned to client) |
| `role` | `VARCHAR(20)` | `DEFAULT 'admin'` |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` |

### `members`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID / VARCHAR` | `PRIMARY KEY` |
| `name` | `VARCHAR(120)` | `NOT NULL` |
| `phone` | `VARCHAR(20)` | `UNIQUE NOT NULL` (enforce uniqueness on last 10 digits) |
| `email` | `VARCHAR(160)` | `NOT NULL` |
| `address` | `TEXT` | `NOT NULL` |
| `plan` | `VARCHAR(40)` | `CHECK (plan IN ('1 Month', '3 Months', '6 Months', '1 Year', 'Girls Offer', 'Personal Training'))` |
| `total_fee` | `NUMERIC(10,2)` | `CHECK (total_fee > 0)` |
| `amount_paid` | `NUMERIC(10,2)` | `CHECK (amount_paid >= 0 AND amount_paid <= total_fee)` |
| `start_date` | `DATE` | `NOT NULL` |
| `expiry_date` | `DATE` | `NOT NULL` |
| `diet_plan` | `JSONB` | `DEFAULT '{"breakfast":"","lunch":"","snack":"","dinner":"","notes":""}'` |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` |

### `payments`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID / VARCHAR` | `PRIMARY KEY` |
| `member_id` | `UUID / VARCHAR` | `REFERENCES members(id) ON DELETE CASCADE` |
| `amount` | `NUMERIC(10,2)` | `CHECK (amount > 0)` |
| `date` | `DATE` | `NOT NULL` |
| `mode` | `VARCHAR(10)` | `CHECK (mode IN ('Cash', 'UPI'))` |
| `note` | `TEXT` | `NULLABLE` |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` |

*(Tip: Format `diet_plan` back into the `{ breakfast, lunch, snack, dinner, notes }` object and map snake_case DB columns to camelCase JSON fields before sending responses to the frontend.)*

---

## 6. Authentication & Error Contract

### Request Header
Every protected endpoint receives:
```http
Authorization: Bearer <jwt_token>
Accept: application/json
Content-Type: application/json
```

### Standardized Error JSON
`services/apiClient.ts` expects non-2xx responses in this JSON format:

```json
{
  "message": "Incorrect password",
  "field": "password",
  "code": "INVALID_CREDENTIALS"
}
```

- `message` (`string`, required): Human-readable message shown in UI.
- `field` (`string`, optional): When set to `"email"`, `"password"`, or `"amount"`, the frontend renders the error inline directly below that input field. Otherwise it displays an alert.
- `code` (`string`, optional): Machine-readable error code for debugging.

---

## 7. Complete REST API Specification

Base URL configured in `services/config.ts`: `http://localhost:4000/api/v1` (or `EXPO_PUBLIC_API_URL`).

---

### A. Authentication Endpoints (`services/authService.ts`)

#### 1. `POST /auth/login` *(Public)*
- **Request Body:**
  ```json
  {
    "email": "admin@gym.com",
    "password": "admin123"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "user": {
      "id": "u-admin",
      "name": "Gym Admin",
      "phone": "9999999999",
      "email": "admin@gym.com",
      "role": "admin"
    },
    "token": "<jwt_token>"
  }
  ```
- **Error Responses:**
  - `404`: `{ "message": "No admin account found with this email", "field": "email" }`
  - `401`: `{ "message": "Incorrect password", "field": "password" }`

#### 2. `GET /auth/me` *(Protected)*
- **Response `200 OK`:**
  ```json
  {
    "user": {
      "id": "u-admin",
      "name": "Gym Admin",
      "phone": "9999999999",
      "email": "admin@gym.com",
      "role": "admin"
    }
  }
  ```
- **Error `401`:** Token missing/expired/invalid → frontend clears token and redirects to `/auth`.

#### 3. `POST /auth/logout` *(Protected)*
- **Response `204 No Content`** or `200 OK` `{ "ok": true }`.
- Optional token blacklist / refresh-token revocation on server.

---

### B. Member Endpoints (`services/memberService.ts`)

#### 4. `GET /members` *(Protected)*
- **Response `200 OK`:**
  ```json
  {
    "members": [
      {
        "id": "m-1",
        "name": "Aarav Sharma",
        "phone": "+91 9876543210",
        "email": "aarav.sharma@example.com",
        "address": "42 Indiranagar 100ft Rd, Bengaluru",
        "plan": "1 Year",
        "totalFee": 6000,
        "amountPaid": 6000,
        "startDate": "2026-08-21",
        "expiryDate": "2027-08-21",
        "dietPlan": {
          "breakfast": "4 egg whites, oats",
          "lunch": "Grilled chicken, brown rice",
          "snack": "Whey isolate, almonds",
          "dinner": "Grilled paneer, veggies",
          "notes": "Drink 4L water daily."
        }
      }
    ]
  }
  ```

#### 5. `POST /members` *(Protected)*
Creates a new member and, if `amountPaid > 0`, creates an initial `PaymentRecord`.
- **Request Body (`CreateMemberDTO`):**
  ```json
  {
    "name": "Rahul Verma",
    "phone": "+91 9876501234",
    "email": "rahul@example.com",
    "address": "12 MG Road, Bengaluru",
    "plan": "1 Month",
    "totalFee": 1000,
    "amountPaid": 500,
    "startDate": "2026-12-19",
    "expiryDate": "2027-01-19",
    "initialPaymentMode": "Cash"
  }
  ```
- **Response `201 Created`:**
  ```json
  {
    "member": {
      "id": "m-101",
      "name": "Rahul Verma",
      "phone": "+91 9876501234",
      "email": "rahul@example.com",
      "address": "12 MG Road, Bengaluru",
      "plan": "1 Month",
      "totalFee": 1000,
      "amountPaid": 500,
      "startDate": "2026-12-19",
      "expiryDate": "2027-01-19",
      "dietPlan": {
        "breakfast": "",
        "lunch": "",
        "snack": "",
        "dinner": "",
        "notes": ""
      }
    },
    "initialPayment": {
      "id": "pay-101",
      "memberId": "m-101",
      "amount": 500,
      "date": "2026-12-19",
      "mode": "Cash",
      "note": "Initial membership payment"
    }
  }
  ```
  *(Omit `initialPayment` or return `null` if `amountPaid === 0`.)*
- **Server Validations:**
  - Reject duplicate 10-digit phone (`409 Conflict`, `{ "message": "A member with this phone number already exists", "field": "phone" }`).
  - Reject `amountPaid > totalFee` (`400 Bad Request`).

#### 6. `PUT /members/:id` *(Protected)*
- **Request Body (`UpdateMemberDTO`):** Partial or full member fields (`name`, `phone`, `email`, `address`, `plan`, `totalFee`, `amountPaid`, `startDate`, `expiryDate`, `dietPlan`).
- **Response `200 OK`:**
  ```json
  {
    "member": { "...updated Member object..." }
  }
  ```
- **Error `404`:** Member not found.
- **Error `409`:** Duplicate phone on another member.

#### 7. `DELETE /members/:id` *(Protected)*
- **Response `204 No Content`** or `200 OK` `{ "ok": true }`.
- Cascade-delete (or archive) associated `payments` rows.

#### 8. `POST /members/:id/renew` *(Protected)*
Updates the member's `plan`, `startDate`, `expiryDate`, `totalFee`, `amountPaid`, and logs a renewal `PaymentRecord` if `amountPaid > 0`.
- **Request Body (`RenewMemberDTO`):**
  ```json
  {
    "plan": "3 Months",
    "startDate": "2026-12-19",
    "expiryDate": "2027-03-19",
    "totalFee": 2500,
    "amountPaid": 2500,
    "mode": "UPI"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "member": { "...updated Member object..." },
    "payment": {
      "id": "pay-205",
      "memberId": "m-7",
      "amount": 2500,
      "date": "2026-12-19",
      "mode": "UPI",
      "note": "3 Months renewal"
    }
  }
  ```

#### 9. `PUT /members/:id/diet-plan` *(Protected)*
- **Request Body (`DietPlan`):**
  ```json
  {
    "breakfast": "4 egg whites, 60g oats",
    "lunch": "180g grilled chicken, brown rice",
    "snack": "1 scoop whey, almonds",
    "dinner": "Grilled paneer, veggies",
    "notes": "Drink 4L water daily."
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "member": { "...updated Member object..." }
  }
  ```

---

### C. Payment Endpoints (`services/memberService.ts`)

#### 10. `GET /payments` *(Protected)*
- **Response `200 OK`:**
  ```json
  {
    "payments": [
      {
        "id": "pay-seed-m-1",
        "memberId": "m-1",
        "amount": 14000,
        "date": "2026-08-21",
        "mode": "UPI",
        "note": "Initial membership payment"
      }
    ]
  }
  ```

#### 11. `POST /payments` *(Protected)*
Atomically inserts a payment record and adds `amount` to `member.amountPaid`.
- **Request Body (`RecordPaymentDTO`):**
  ```json
  {
    "memberId": "m-3",
    "amount": 700,
    "date": "2026-12-19",
    "mode": "UPI",
    "note": "Balance payment"
  }
  ```
- **Server Validations:**
  - Verify `member` exists (`404` if not).
  - Verify `amount > 0` (`400`, `field: "amount"`).
  - Compute `due = Math.max(0, member.totalFee - member.amountPaid)` and verify `amount <= due` (`400`, `field: "amount"`, `"message": "Amount cannot exceed due balance"`).
- **Response `201 Created` (`RecordPaymentResponseDTO`):**
  ```json
  {
    "payment": {
      "id": "pay-301",
      "memberId": "m-3",
      "amount": 700,
      "date": "2026-12-19",
      "mode": "UPI",
      "note": "Balance payment"
    },
    "member": { "...updated Member with amountPaid incremented..." }
  }
  ```

---

## 8. Business Rules & Validation Logic

Make sure your backend enforces the same rules the frontend already checks:

1. **Membership Plans & Default Fees:**
   - `1 Month`: +1 calendar month (`1000`)
   - `3 Months`: +3 calendar months (`2500`)
   - `6 Months`: +6 calendar months (`4500`)
   - `1 Year`: +12 calendar months (`6000`)
   - `Girls Offer`: +1 calendar month (`800` placeholder — confirm exact offer rate in `frontend/data/plans.ts`)
   - `Personal Training`: +1 calendar month (`4000`)
   - Month-end clamping: e.g., `2026-01-31` + 1 month → `2026-02-28` (not March 3).
2. **Membership Status (computed on the frontend from `expiryDate`):**
   - `Expired`: `daysRemaining < 0` (expiry date is before today)
   - `Expiring`: `0 <= daysRemaining <= 7` (expires today or within 7 days)
   - `Active`: `daysRemaining > 7`
3. **Renewal Start Date Rule:**
   - If the member still has days left (`daysLeft > 0`), renewal starts from their existing `expiryDate`.
   - If already expired (`daysLeft <= 0`), renewal starts from today.
4. **Phone Normalization & Uniqueness:**
   - Frontend stores phones as `"+91 <10 digits>"` and checks uniqueness using the **last 10 digits**. Store/index normalized digits so `+91 9876543210` and `9876543210` are treated as the same number.
5. **Fee & Due Invariants:**
   - `due = Math.max(0, totalFee - amountPaid)`
   - Always enforce `0 <= amountPaid <= totalFee`.
   - Never allow partial payments exceeding `due`.
6. **WhatsApp & Email Reminders:**
   - Triggered manually by the admin on the device via `Linking.openURL` (`https://wa.me/91<phone>?text=...` and `mailto:...`). No server-side SMS/WhatsApp gateway is required unless you add automated background notifications later.

---

## 9. How to Switch from Mock Mode to Live Backend

1. **Update [`frontend/services/config.ts`](frontend/services/config.ts):**
   ```ts
   export const ENV = {
     USE_MOCK_API: false,
     API_BASE_URL:
       process.env.EXPO_PUBLIC_API_URL ?? 'https://your-api-domain.com/api/v1',
     REQUEST_TIMEOUT_MS: 15000,
   } as const;
   ```
2. **Or copy `frontend/.env.example` to `frontend/.env` (recommended for different environments):**
   ```env
   EXPO_PUBLIC_API_URL=http://10.0.2.2:4000/api/v1
   ```
   *(Note: Android Emulator uses `10.0.2.2` to reach `localhost` on your development machine; physical phones on Wi-Fi need your PC's LAN IP or a deployed HTTPS URL.)*
3. **Enable CORS on your backend** if testing with `npm run web` (`http://localhost:8081`).
4. **Optional:** Hide or disable the **Reset Demo Data** button in [`frontend/app/admin/profile.tsx`](frontend/app/admin/profile.tsx) when `ENV.USE_MOCK_API` is `false` (it throws a `400` in `HttpMemberService`).

---

## 10. Testing Checklist for Backend Integration

Once your backend server is running and `ENV.USE_MOCK_API = false`:

- [ ] **Login (`POST /auth/login`):** Wrong email shows error under email; wrong password shows error under password; valid admin login stores token and routes to Dashboard.
- [ ] **Session Restore (`GET /auth/me`):** Restarting the app keeps the admin logged in; expired/invalid `401` token redirects to `/auth`.
- [ ] **Logout (`POST /auth/logout`):** Clears token and redirects to `/auth`.
- [ ] **List Members & Payments (`GET /members`, `GET /payments`):** Dashboard counts (Total, Active, Expiring, Expired) and Collected/Pending totals match DB records.
- [ ] **Add Member (`POST /members`):** Rejects duplicate 10-digit phone (`409`); creates initial payment record when `amountPaid > 0`.
- [ ] **Edit & Delete Member (`PUT /members/:id`, `DELETE /members/:id`):** Updates persist across app reloads; deleting removes associated payments.
- [ ] **Renew (`POST /members/:id/renew`):** Updates dates/fees and appends renewal entry to Payment History.
- [ ] **Record Payment (`POST /payments`):** Rejects `amount > due`; increments `amountPaid` and reduces due immediately.
- [ ] **Save Diet Plan (`PUT /members/:id/diet-plan`):** Saves all 5 fields (`breakfast`, `lunch`, `snack`, `dinner`, `notes`) and survives app restart.
