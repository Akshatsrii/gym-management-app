# Backend Integration Guide (`IRONPULSE Gym`)

This frontend is architected so a backend developer can switch from local AsyncStorage mocks to a live REST API in **one config change**, without modifying UI screens or React Context business logic.

---

## Quick Switch to Live Backend

1. Open [services/config.ts](services/config.ts).
2. Set `USE_MOCK_API: false`.
3. Set `API_BASE_URL` (or define `EXPO_PUBLIC_API_URL=https://your-api.com/api/v1` in `.env`).
4. Implement the REST endpoints below matching the TypeScript DTOs in [data/types.ts](data/types.ts).

---

## Authentication & Error Format

- **Bearer Token:** All authenticated requests automatically send:
  ```http
  Authorization: Bearer <token>
  ```
- **Error Response Shape:** On `4xx`/`5xx`, return JSON with `message` and optional `field` (used to display inline errors under specific form fields like `email`, `password`, or `amount`):
  ```json
  {
    "message": "Incorrect password",
    "field": "password",
    "code": "INVALID_CREDENTIALS"
  }
  ```

---

## Required Endpoints

### 1. Auth (`services/authService.ts`)

| Method | Path | Auth | Request Body | Response (`200` / `201`) |
| --- | --- | --- | --- | --- |
| `POST` | `/auth/login` | No | `{ email, password }` | `{ user: AuthSession, token: string }` |
| `POST` | `/auth/register` | No | `{ name, phone, email, password }` | `{ user: AuthSession, token: string }` |
| `GET` | `/auth/me` | Yes | — | `{ user: AuthSession }` |
| `POST` | `/auth/logout` | Yes | — | `204` or `{ ok: true }` |

**Rules:**
- Newly registered users default to `role: "member"` and `memberId: null/undefined` until linked or assigned a plan.
- Return `409` with `{ field: "email", message: "An account with this email already exists" }` on duplicate email.
- Return `401` with `{ field: "password", message: "Incorrect password" }` when password is wrong.
- Never include `password` in `AuthSession`.

---

### 2. Members (`services/memberService.ts`)

| Method | Path | Auth | Request Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/members` | Yes | — | `{ members: Member[] }` |
| `POST` | `/members` | Yes (Admin) | `CreateMemberDTO` | `{ member: Member, initialPayment?: PaymentRecord }` |
| `PUT` | `/members/:id` | Yes (Admin) | `UpdateMemberDTO` | `{ member: Member }` |
| `DELETE` | `/members/:id` | Yes (Admin) | — | `204` or `{ ok: true }` |
| `POST` | `/members/:id/renew` | Yes (Admin) | `RenewMemberDTO` | `{ member: Member, payment?: PaymentRecord }` |
| `PUT` | `/members/:id/diet-plan` | Yes (Admin) | `DietPlan` | `{ member: Member }` |

**Notes:**
- For `role: "member"`, `GET /members` can return just the authenticated member's record (`[member]`) or `[]` if no plan is assigned yet; the Member Home screen looks up by `user.memberId` or matching `user.email`.
- Date fields (`startDate`, `expiryDate`, `date`) can be `YYYY-MM-DD` or ISO-8601 timestamps (the frontend normalizes both).
- Enforce unique 10-digit phone numbers across members (`409`).
- Enforce `amountPaid <= totalFee` (`400`).

---

### 3. Payments (`services/memberService.ts`)

| Method | Path | Auth | Request Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/payments` | Yes | — | `{ payments: PaymentRecord[] }` |
| `POST` | `/payments` | Yes (Admin) | `{ memberId, amount, date, mode, note? }` | `{ payment: PaymentRecord, member: Member }` |

**Notes:**
- `mode` is `"Cash" | "UPI"`.
- Enforce `0 < amount <= (member.totalFee - member.amountPaid)` on the server, returning `{ field: "amount", message: "..." }` on validation failure.
- `POST /payments` should atomically insert the `PaymentRecord` and increment `member.amountPaid`, returning both updated objects.
