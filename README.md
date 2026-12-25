<div align="center">

# 🏋️ Lean & Fit Gym

### Gym Admin Management Mobile & Web App

Manage members, gym plans, **UPI (Online) / Cash** payments (full, partial, manual, and pending dues), diet plans, and renewal reminders — with one-tap **WhatsApp** & **Email** sharing.

![React Native](https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Expo](https://img.shields.io/badge/Expo_SDK_58-000020?style=for-the-badge&logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Expo Router](https://img.shields.io/badge/Expo_Router-C6F432?style=for-the-badge&logo=expo&logoColor=121417)
![AsyncStorage](https://img.shields.io/badge/AsyncStorage-Local_Persistence-1C2026?style=for-the-badge)

</div>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [Highlights](#-highlights)
- [Membership Plans](#-membership-plans)
- [Tech Stack](#-tech-stack)
- [App Flow](#-app-flow)
- [Architecture](#-architecture)
- [Features in Detail](#-features-in-detail)
- [Data Model](#-data-model)
- [Business Rules](#-business-rules)
- [Demo Admin Account](#-demo-admin-account)
- [Theme Palette](#-theme-palette)
- [Project Structure](#-project-structure)
- [Backend Integration](#-backend-integration)
- [Getting Started](#-getting-started)
- [Roadmap](#-roadmap)

---

## 🔍 Overview

**Lean & Fit Gym** is an **Admin-only** gym management app built with **React Native**, **Expo (SDK 58)**, **TypeScript**, and **Expo Router**.

The frontend is structured behind a typed `services/` adapter layer (`Mock*` AsyncStorage mode & `Http*` REST API mode). Out of the box, `ENV.USE_MOCK_API` in [`frontend/services/config.ts`](frontend/services/config.ts) points to the `Gym_backend` Express + PostgreSQL API (`http://localhost:3000/api`), and can also be switched to offline **AsyncStorage** mock mode (`USE_MOCK_API = true`) with a single boolean change.

Members do not need to log into the app — the gym owner/admin manages all member records and shares **subscription details**, **diet plans**, and **fee/expiry reminders** directly via **WhatsApp** and **Email**.

---

## ✨ Highlights

- 🔐 **Admin-only console** — branded **Lean & Fit Gym** sign-in (`assets/gym-logo.jpg`) with persistent session across app restarts
- 🏋️ **Gym-styled dashboard** — Lean & Fit Gym header, hero revenue banner, labeled 2×2 Quick Actions, and `All / Pending Fee / Paid / Active / Expiring / Expired` filters
- 📝 **2-Step Add Member + Plan Payment** — Step 1 captures member details & plan (`2-column` grid with live expiry), then Step 2 collects **Pay Full**, **Pay Later (₹0)**, or a **Manual** partial amount via **UPI (Online)** or **Cash**
- 💳 **Clear UPI (Online) vs Cash Marking** — two-button `PaymentModeSelector` in every payment modal (including Manual/partial entries), plus per-customer **`UPI: ₹...`**, **`Cash: ₹...`**, and **`Pending ₹...` / `Paid ✓`** badges right on outside member cards
- ⚡ **1-Tap `Pay Due` from Dashboard** — collect full or manual balance directly from any member card with pending dues
- 🥗 **Diet plans & templates** — Breakfast, Lunch, Snack, Dinner & Notes with 1-tap **Weight Loss / Muscle Gain / Balanced Veg** templates
- 📲 **WhatsApp & Email sharing** — send subscription details, diet plans, complete summaries, or due reminders in one tap
- 🔌 **Backend-ready architecture** — clean `services/` layer (`Mock*` & `Http*` adapters) + full API guide in [`BACKEND_HANDOFF.md`](BACKEND_HANDOFF.md)

---

## 🏷️ Membership Plans

Configured in [`frontend/data/plans.ts`](frontend/data/plans.ts) (and auto-synced with `Gym_backend` via `ensurePlans()`):

| Plan | Duration | Default Fee |
| --- | --- | --- |
| **1 Month** | 1 month | `₹1,000` |
| **3 Months** | 3 months | `₹2,500` |
| **6 Months** | 6 months | `₹4,500` |
| **1 Year** | 12 months | `₹6,000` |
| **Girls Offer** | 1 month | `₹800` *(update in `plans.ts` if customized)* |
| **Personal Training** | 1 month | `₹4,000` |

---

## 🧰 Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | React Native + Expo (`expo-router`) |
| **Language** | TypeScript (strict mode) |
| **State** | React Context API (`AuthContext`, `MemberContext`) |
| **Service Layer** | `services/` (`Http*` REST client & `Mock*` AsyncStorage) |
| **Persistence** | `@react-native-async-storage/async-storage` |
| **Icons** | `@expo/vector-icons` (`Ionicons`) |
| **Date Picker** | `@react-native-community/datetimepicker` |
| **Safe Area** | `react-native-safe-area-context` |
| **Backend (Repo)** | `Gym_backend/` — Node.js, Express & PostgreSQL |

---

## 🔄 App Flow

### 1. Startup & Admin Session Flow

```mermaid
flowchart TD
    A([🚀 App Launch]) --> B[Root Layout<br/>AuthProvider + MemberProvider]
    B --> C{Admin session<br/>restored?}
    C -- No --> D[🔑 Admin Login Screen]
    C -- Yes --> J[👑 Admin Dashboard]
    D --> G{Credentials valid?}
    G -- No --> D
    G -- Yes --> J

    style A fill:#C6F432,stroke:#121417,color:#121417
    style J fill:#1C2026,stroke:#C6F432,color:#fff
    style D fill:#1C2026,stroke:#FFB020,color:#fff
```

### 2. Add Member (2-Step Details → Payment) Flow

```mermaid
flowchart TD
    A([Tap + Add Member]) --> B[Step 1: Name, Phone, Email,<br/>DOB, Plan & Start Date]
    B --> C[Auto-calculated Read-only Expiry]
    C --> D[Tap Continue to Payment]
    D --> E{Valid fields &<br/>unique phone?}
    E -- No --> B
    E -- Yes --> F[Step 2 Modal: Collect Plan Fee]
    F --> G[Choose Pay Full / Pay Later ₹0 / Manual]
    G --> H[Select UPI Online or Cash]
    H --> I{0 ≤ amount ≤ planFee?}
    I -- No --> F
    I -- Yes --> J([✅ Save Member + Initial Payment])

    style J fill:#C6F432,stroke:#121417,color:#121417
```

### 3. Collect Payment Flow (Dashboard Card & Payments Screen)

```mermaid
flowchart TD
    A([Tap Pay Due or Record Payment]) --> B[View Total, Paid Split & Current Due]
    B --> C[Choose Pay Full Due or Manual Amount]
    C --> D[Select UPI Online or Cash]
    D --> E{0 < amount ≤ due?}
    E -- No --> F[❌ Show validation error]
    F --> C
    E -- Yes --> G[Update amountPaid + payment history]
    G --> H([✅ Card badges & UPI/Cash totals refresh])

    style H fill:#C6F432,stroke:#121417,color:#121417
    style F fill:#1C2026,stroke:#FF5A5F,color:#fff
```

### 4. WhatsApp & Email Sharing Flow

```mermaid
flowchart TD
    A([Dashboard / Member Detail / Diet / Reminders]) --> B{Message Type}
    B -- Subscription --> C[Plan · Dates · Days Left · Paid · Due]
    B -- Diet Plan --> D[Breakfast · Lunch · Snack · Dinner · Notes]
    B -- Complete Summary --> E[Subscription + Diet combined]
    B -- Reminder --> F[Name · Expiry Date · Due Amount]
    C & D & E & F --> G{Channel}
    G -- WhatsApp --> H["wa.me/91‹phone›?text=…"]
    G -- Email --> I["mailto:‹email›?subject=…&body=…"]
    H & I --> J[Linking.openURL]
    J --> K{App available?}
    K -- Yes --> L([📲 Prefilled message opens])
    K -- No --> M[⚠️ Graceful error alert]

    style L fill:#C6F432,stroke:#121417,color:#121417
    style M fill:#1C2026,stroke:#FFB020,color:#fff
```

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph UI["🖥️ UI Layer — Expo Router screens"]
        AUTH[auth.tsx]
        ADM[admin/*]
    end

    subgraph COMP["🧩 Components"]
        C1[Button · Input · Card · Badge<br/>EmptyState · MemberCard · PaymentModeSelector]
    end

    subgraph STATE["🧠 State Layer — React Context"]
        AC[AuthContext]
        MC[MemberContext]
    end

    subgraph SVC["🔌 Service Layer — services/*"]
        ASVC[authService]
        MSVC[memberService]
    end

    subgraph UTIL["🛠️ Utils"]
        U1[date.ts · member.ts]
        U2[validation.ts · messaging.ts]
    end

    subgraph BACKEND["💾 Storage / API"]
        API[(Gym_backend REST API<br/>USE_MOCK_API = false)]
        AS[(AsyncStorage Mock Mode<br/>USE_MOCK_API = true)]
    end

    DATA[📦 Plan Catalog, Seed Data & Diet Templates<br/>6 Lean & Fit plans · 8 mock members]

    UI --> COMP
    UI --> STATE
    UI --> UTIL
    STATE --> SVC
    SVC --> API
    SVC -. flip config flag .-> AS
    DATA -. seeds / syncs plans .-> SVC

    style UI fill:#1C2026,stroke:#C6F432,color:#fff
    style STATE fill:#1C2026,stroke:#C6F432,color:#fff
    style SVC fill:#1C2026,stroke:#C6F432,color:#fff
    style BACKEND fill:#1C2026,stroke:#FFB020,color:#fff
```

---

## 🚀 Features in Detail

### 1. Admin Authentication & Profile
- Branded **Lean & Fit Gym** sign-in screen (`assets/gym-logo.jpg`), password show/hide toggle, and keyboard-safe layout.
- Demo credentials helper (`admin@gym.com / admin123`) when using mock mode or seeded backend admin.
- Persistent session across app restarts via `AsyncStorage`.
- **Admin Profile** screen showing gym summary metrics (Total Members, Total Collected, Total Pending Due), **Reset Demo Data** (mock mode), and **Logout** confirmation.

### 2. Gym Dashboard
- Pinned **Lean & Fit Gym** top bar + scrollable **Hero Gym Card** (`assets/gym-hero.jpg`) showing **Collected Fees** and **Pending Dues**.
- **2×2 Labeled Quick Actions:** **Add Member**, **Collect Fees**, **Diet Plans**, and **Reminders** with live counts.
- Live tappable status cards (**Total**, **Active**, **Expiring**, **Expired**), search by name or phone, filter chips (**All**, **Pending Fee**, **Paid**, **Active**, **Expiring**, **Expired**), and floating `+` button.
- Enhanced `MemberCard`:
  - Membership badge (**Active** / **Expiring** / **Expired**) + outside payment badge (**`Pending ₹...`** or **`Paid ✓`**)
  - Per-customer mode tags (**`UPI: ₹...`** / **`Cash: ₹...`**)
  - 1-tap **`Pay Due`** button (opens inline Collect Payment modal), **WhatsApp**, **Email**, and **Details** actions.

### 3. Member Management (Add / Edit / Renew / Delete)
- **Step 1 (Member Details):** Name, 10-digit Phone, Email, Date of Birth (`YYYY-MM-DD`), Address (Optional), Plan (**1 Month**, **3 Months**, **6 Months**, **1 Year**, **Girls Offer**, **Personal Training** in a 2-column grid with prices), Start Date picker, and live read-only **Expiry Date**.
- **Step 2 (Collect Plan Fee Modal for New Members):** **Pay Full**, **Pay Later (₹0)**, or **Manual** partial amount + **`UPI (Online)` / `Cash`** two-button selector + live **Remaining Due** & card status preview.
- Validation for required fields, duplicate 10-digit phone numbers, and `0 <= amountPaid <= totalFee`.
- **Member Detail screen:** Contact info, Membership & Fees (**Total Fee**, **Amount Paid**, **Paid via UPI (Online)**, **Paid via Cash**, **Pending Balance**), **Edit Member**, **Renew Membership** modal (6 plans + Full / Pay Later / Manual + `UPI` / `Cash`), **Delete Member** (confirmation dialog), **Payment History**, **Diet Plan** preview, and 1-tap **WhatsApp / Email** sharing for Subscription Details, Diet Plan, or **Complete Plan & Diet** together.

### 4. Payments Tracking
- Summary cards for **Total Collected** (with overall **`UPI ₹... · Cash ₹...`** split) and **Total Pending**.
- Filter members by **All**, **Paid**, or **Due**.
- Each member row displays Total Fee, Paid, Due, and per-customer **`UPI: ₹...`** / **`Cash: ₹...`** pills.
- **Record Payment** modal with **Pay Full Due** & **Manual Amount** presets, **`UPI (Online)` / `Cash`** buttons, live **Remaining After Payment**, and date picker.
- Quick **WhatsApp** & **Email** fee reminder buttons directly on rows with pending dues.

### 5. Diet Plans & Quick Templates
- Searchable member picker modal with assignment status badges (`Has Diet` / `No Diet`).
- 1-tap **Quick Templates** (**Weight Loss**, **Muscle Gain**, **Balanced Veg**) to prefill **Breakfast**, **Lunch**, **Snack**, **Dinner**, and **Notes**.
- Save diet plans and immediately share via **WhatsApp** or **Email**.

### 6. Renewal & Fee Reminders
- Lists members who are **Expiring** (`<= 7` days), **Expired** (`< 0` days), or have a **Pending Due** balance.
- Filter chips: **All**, **Expiring**, **Expired**, **Fee Due**.
- Manual **WhatsApp** (`https://wa.me/91<phone>?text=...`) and **Email** (`mailto:...`) actions prefilled with member name, expiry date, and due amount.

---

## 🗂️ Data Model

```mermaid
erDiagram
    ADMIN ||--o{ MEMBER : "manages"
    MEMBER ||--o{ PAYMENT : "has history"
    MEMBER ||--o| DIET_PLAN : "assigned"

    ADMIN {
        string id
        string name
        string phone
        string email
        string role "admin"
    }
    MEMBER {
        string id
        string name
        string phone
        string email
        string address
        date dateOfBirth
        string planId
        string plan "1 Month | 3 Months | 6 Months | 1 Year | Girls Offer | Personal Training"
        date startDate
        date expiryDate
        number totalFee
        number amountPaid
    }
    PAYMENT {
        string id
        string memberId
        number amount
        date date
        string mode "UPI | Cash"
        string note
    }
    DIET_PLAN {
        string breakfast
        string lunch
        string snack
        string dinner
        string notes
    }
```

> All TypeScript domain models and API DTOs live in [`frontend/data/types.ts`](frontend/data/types.ts).

---

## 📐 Business Rules

| Rule | Logic |
| --- | --- |
| **Expiry date** | `startDate` + `1`, `3`, `6`, or `12` calendar months based on selected plan, clamped to month-end |
| **Active** | Expiry date is more than 7 days away (`daysLeft > 7`) |
| **Expiring** | Expiry date falls within the next 7 days (`0 <= daysLeft <= 7`) |
| **Expired** | Expiry date is before today (`daysLeft < 0`) |
| **Renewal start date** | If `daysLeft > 0`, starts from current `expiryDate`; otherwise starts from today |
| **Due amount** | `Math.max(0, totalFee − amountPaid)` |
| **Payment limit** | Recorded partial/manual `amount` must satisfy `amount <= due` (initial payment `0 <= amount <= totalFee`) |
| **UPI / Cash split** | Summed per member from `payments` (`getMemberPaymentBreakdown`) |
| **Unique phone** | Duplicate 10-digit phone numbers are rejected |

---

## 🔑 Demo Admin Account (Mock Mode)

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| 👑 **Admin** | `admin@gym.com` | `admin123` | Used when `ENV.USE_MOCK_API = true` in `frontend/services/config.ts` |

---

## 🎨 Theme Palette

| Token | Hex | Preview |
| --- | --- | --- |
| `background` | `#121417` | ![](https://img.shields.io/badge/-%20%20%20%20%20-121417) |
| `card` | `#1C2026` | ![](https://img.shields.io/badge/-%20%20%20%20%20-1C2026) |
| `accent` | `#C6F432` | ![](https://img.shields.io/badge/-%20%20%20%20%20-C6F432) |
| `text` | `#FFFFFF` | ![](https://img.shields.io/badge/-%20%20%20%20%20-FFFFFF) |
| `muted` | `#9AA3AF` | ![](https://img.shields.io/badge/-%20%20%20%20%20-9AA3AF) |
| `danger` | `#FF5A5F` | ![](https://img.shields.io/badge/-%20%20%20%20%20-FF5A5F) |
| `warning` | `#FFB020` | ![](https://img.shields.io/badge/-%20%20%20%20%20-FFB020) |

---

## 📁 Project Structure

```text
gym-management-app/
├── frontend/                  # Expo + React Native + TypeScript app (Lean & Fit Gym)
│   ├── app/
│   │   ├── _layout.tsx        # Root providers (AuthProvider, MemberProvider) & auth gate
│   │   ├── index.tsx          # Initial redirect loader
│   │   ├── auth.tsx           # Admin Login screen
│   │   └── admin/
│   │       ├── index.tsx      # Dashboard (hero banner, filters, MemberCard, Quick Pay modal)
│   │       ├── profile.tsx    # Admin Profile, summary stats, Reset Demo Data & Logout
│   │       ├── member-form.tsx# 2-step Add Member (Details → Collect Plan Fee) & Edit form
│   │       ├── member/[id].tsx# Member Details, UPI/Cash split, Renew modal, Delete, Sharing
│   │       ├── payments.tsx   # Payments screen, UPI/Cash totals, Record Payment modal
│   │       ├── diet-plans.tsx # Admin Diet Plan editor, templates & WhatsApp/Email share
│   │       └── reminders.tsx  # Expiring / Expired / Due reminders (WhatsApp & Email)
│   ├── assets/                # Lean & Fit logo (gym-logo.jpg, icons), gym-hero.jpg
│   ├── components/            # Button, Input, Card, Badge, EmptyState, MemberCard, PaymentModeSelector
│   ├── context/               # AuthContext & MemberContext
│   ├── data/                  # plans.ts (6 plans), types.ts, mockMembers.ts, mockAuth.ts, dietTemplates.ts
│   ├── services/              # apiClient, config, Http* (`Gym_backend`) & Mock* (AsyncStorage) adapters
│   ├── theme/                 # Colors, spacing, border radius, typography
│   ├── utils/                 # date.ts, member.ts (UPI/Cash breakdown), validation.ts, messaging.ts
│   ├── app.json               # Expo config ("Lean & Fit Gym")
│   ├── .env.example           # EXPO_PUBLIC_API_URL template
│   └── package.json
├── Gym_backend/               # Express + PostgreSQL backend service
├── BACKEND_HANDOFF.md         # Backend developer guide, DB schema & API integration notes
└── README.md
```

---

## 🔌 Backend Integration

All auth and data operations flow through [`frontend/services/authService.ts`](frontend/services/authService.ts) and [`frontend/services/memberService.ts`](frontend/services/memberService.ts):
- `ENV.USE_MOCK_API` in [`frontend/services/config.ts`](frontend/services/config.ts) is currently `false` (configured for `Gym_backend` at `http://localhost:3000/api`).
- Copy [`frontend/.env.example`](frontend/.env.example) to `frontend/.env` and set `EXPO_PUBLIC_API_URL`:
  - **Web / local machine:** `http://localhost:3000/api`
  - **Android Emulator:** `http://10.0.2.2:3000/api`
  - **Physical Phone (Expo Go on same Wi-Fi):** `http://<YOUR_PC_LAN_IP>:3000/api`
- To run **frontend-only offline** without starting the backend, set `USE_MOCK_API: true` in [`frontend/services/config.ts`](frontend/services/config.ts).
- Full API contracts & backend notes are documented in [`BACKEND_HANDOFF.md`](BACKEND_HANDOFF.md).

---

## ⚡ Getting Started

### Prerequisites
- Node.js (LTS recommended)
- **Expo Go** app on Android/iOS, or an Android emulator / browser

### Run Frontend
1. **Install dependencies**
   ```bash
   cd frontend
   npm install
   ```
2. **Configure API mode (optional)**
   - With `Gym_backend`: copy `frontend/.env.example` to `frontend/.env` and set `EXPO_PUBLIC_API_URL`.
   - Without backend (offline demo mode): set `USE_MOCK_API: true` in `frontend/services/config.ts`.
3. **Start Expo**
   ```bash
   npx expo start
   ```
   - Scan QR code in **Expo Go** (Android / iOS), or press `a` for Android emulator / `w` for web.

### Useful Commands (inside `frontend/`)

| Command | Description |
| --- | --- |
| `npm start` | Start Expo dev server |
| `npm run android` | Launch on Android emulator / USB device |
| `npm run web` | Launch in web browser |
| `npx tsc --noEmit` | Run TypeScript type check |
| `npx expo export --platform android` | Verify Android production bundle |
| `npx expo export --platform web` | Verify Web production bundle |

---

<div align="center">

**Lean & Fit Gym · Built with React Native & Expo**

</div>
