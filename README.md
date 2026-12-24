<div align="center">

# 🏋️ IRONPULSE

### A modern, offline-first Gym Management mobile app

Manage members, memberships, payments, diet plans, and renewal reminders — with one-tap **WhatsApp** & **Email** sharing and **zero backend** required out of the box.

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

**IRONPULSE** is an **Admin-only** gym management mobile application built with **React Native**, **Expo (SDK 58)**, **TypeScript**, and **Expo Router**.

By default, all data lives locally on-device using **React Context** + **AsyncStorage** (`ENV.USE_MOCK_API = true`), so it works completely offline with no backend setup. When you are ready to connect a server, all auth and data operations are already isolated behind a typed `services/` adapter layer ready for REST API integration (see [`BACKEND_HANDOFF.md`](BACKEND_HANDOFF.md)).

Members do not log into the app — the gym owner manages all records and sends **subscription plan details**, **diet plans**, and **fee/expiry reminders** directly via **WhatsApp** and **Email**.

---

## ✨ Highlights

- 🔐 **Admin-only console** — branded sign-in with persistent session across app restarts
- 🏋️ **Gym-styled dashboard** — custom gym logo, dark hero revenue banner, and labeled 2×2 Quick Actions
- 📊 **Live status & fee metrics** — Collected Fees, Pending Dues, and Total / Active / Expiring / Expired counts
- 💸 **Smart payments** — partial payments (`<= due`), Cash / UPI modes, payment history, and instant fee reminders
- 🥗 **Diet plans & templates** — Breakfast, Lunch, Snack, Dinner & Notes with 1-tap **Weight Loss / Muscle Gain / Balanced Veg** templates
- 📲 **WhatsApp & Email sharing** — send subscription details, diet plans, complete summaries, or due reminders in one tap
- 🔌 **Backend-ready architecture** — clean `services/` layer (`Mock*` & `Http*` adapters) + full API guide in [`BACKEND_HANDOFF.md`](BACKEND_HANDOFF.md)
- 🛡️ **TypeScript strict mode** — fully typed UI, context, DTOs, and helpers

---

## 🧰 Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | React Native + Expo (`expo-router`) |
| **Language** | TypeScript (strict mode) |
| **State** | React Context API (`AuthContext`, `MemberContext`) |
| **Service Layer** | `services/` (`Mock*` AsyncStorage & `Http*` REST client) |
| **Persistence** | `@react-native-async-storage/async-storage` |
| **Icons** | `@expo/vector-icons` |
| **Date Picker** | `@react-native-community/datetimepicker` |
| **Safe Area** | `react-native-safe-area-context` |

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

### 2. Admin Navigation Map

```mermaid
flowchart LR
    DASH[📊 Dashboard] --> PAY[💳 Collect Fees]
    DASH --> DIET[🥗 Diet Plans]
    DASH --> REM[🔔 Reminders]
    DASH --> PROF[👤 Profile & Reset]
    DASH --> ADD[➕ Add Member]
    DASH --> DET[📄 Member Details]
    DET --> EDIT[✏️ Edit Member]
    DET --> RENEW[🔁 Renew Plan]
    DET --> DEL[🗑️ Delete Member]
    DET --> SHARE[📲 WhatsApp / Email Share]
    DET --> HIST[🧾 Payment History]
    PROF --> LOGOUT[🚪 Logout]

    style DASH fill:#C6F432,stroke:#121417,color:#121417
```

### 3. Member Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Active: Add member / Renew
    Active --> Expiring: ≤ 7 days to expiry
    Expiring --> Expired: Expiry date passed
    Active --> Expired: Expiry date passed
    Expired --> Active: Renew plan
    Expiring --> Active: Renew plan
    Active --> [*]: Delete
    Expiring --> [*]: Delete
    Expired --> [*]: Delete
```

### 4. Record Payment Flow

```mermaid
flowchart TD
    A([Open Collect Fees]) --> B[View Total Collected<br/>& Total Pending]
    B --> C[Filter: All / Paid / Due]
    C --> D[Select member with due]
    D --> E[Open Record Payment modal]
    E --> F[Enter amount · date · mode<br/>Cash or UPI]
    F --> G{amount ≤ due?}
    G -- No --> H[❌ Show validation error]
    H --> F
    G -- Yes --> I[Update amountPaid<br/>+ add payment history entry]
    I --> J[Persist via MemberService]
    J --> K([✅ Summary & member totals refresh])

    style K fill:#C6F432,stroke:#121417,color:#121417
    style H fill:#1C2026,stroke:#FF5A5F,color:#fff
```

### 5. WhatsApp & Email Sharing Flow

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
        C1[Button · Input · Card<br/>Badge · EmptyState · MemberCard]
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
        AS[(AsyncStorage<br/>USE_MOCK_API = true)]
        API[(REST API<br/>USE_MOCK_API = false)]
    end

    DATA[📦 Seed & Templates<br/>8 mock members · diet templates]

    UI --> COMP
    UI --> STATE
    UI --> UTIL
    STATE --> SVC
    SVC --> AS
    SVC -. swap via config .-> API
    DATA -. seeds on first run .-> AS

    style UI fill:#1C2026,stroke:#C6F432,color:#fff
    style STATE fill:#1C2026,stroke:#C6F432,color:#fff
    style SVC fill:#1C2026,stroke:#C6F432,color:#fff
    style BACKEND fill:#1C2026,stroke:#FFB020,color:#fff
```

---

## 🚀 Features in Detail

### 1. Admin Authentication & Profile
- Branded Admin Sign In screen (`admin@gym.com / admin123`) with `assets/gym-logo.jpg`, password show/hide toggle, and keyboard-safe layout.
- Persistent session across app restarts.
- **Admin Profile** screen showing gym summary metrics (Total Members, Total Collected, Total Pending Due), **Reset Demo Data**, and **Logout** confirmation.

### 2. Gym Dashboard
- Pinned brand top bar + scrollable **Hero Gym Card** (`assets/gym-hero.jpg`) showing **Collected Fees** and **Pending Dues**.
- **2×2 Labeled Quick Actions:** **Add Member**, **Collect Fees**, **Diet Plans**, and **Reminders** with live counts.
- Live tappable status cards (**Total**, **Active**, **Expiring**, **Expired**), name/phone search, status chips, and floating `+` button.
- Enhanced `MemberCard` with initials avatar, phone, address, paid/due tag, days remaining, and 1-tap **WhatsApp**, **Email**, and **Details** actions.

### 3. Member Management (Add / Edit / Renew / Delete)
- Add/Edit form with Name, 10-digit Phone, Email, Address, Plan (`Monthly`, `Quarterly`, `Yearly`), Start Date picker, Total Fee, and Amount Paid.
- Live read-only **Expiry Date** calculation (`+1`, `+3`, or `+12` calendar months).
- Validation for required fields, duplicate 10-digit phone numbers, and `amountPaid <= totalFee`.
- Member Detail screen supporting **Edit**, **Renew** (plan modal that logs a renewal payment record), **Delete** (confirmation dialog), **Payment History**, **Diet Plan** preview, and 1-tap **WhatsApp / Email** sharing for Subscription Details, Diet Plan, or **Complete Plan & Diet** together.

### 4. Payments Tracking
- Summary cards for **Total Collected** and **Total Pending**, updated in real time.
- Filter members by **All**, **Paid**, or **Due**.
- **Record Payment** modal enforcing `amount <= due`, with date picker and **Cash** / **UPI** mode selection.
- Quick **WhatsApp** & **Email** fee reminder buttons directly on rows with pending dues.

### 5. Diet Plans & Quick Templates
- Searchable member picker modal with assignment status badges (`Has Diet` / `No Diet`).
- 1-tap **Quick Templates** (**Weight Loss**, **Muscle Gain**, **Balanced Veg**) to prefill **Breakfast**, **Lunch**, **Snack**, **Dinner**, and **Notes**.
- Save diet plans and immediately share via **WhatsApp** or **Email**.

### 6. Renewal & Fee Reminders
- Lists members who are **Expiring** (`<= 7` days), **Expired** (`< 0` days), or have a **Pending Due** balance.
- Filter chips: **All**, **Expiring**, **Expired**, **Fee Due**.
- Manual **WhatsApp** (`https://wa.me/91<phone>?text=...`) and **Email** (`mailto:...`) actions prefilled with member name, expiry date, and due amount, with graceful error alerts if no handler app is available.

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
        string plan "Monthly | Quarterly | Yearly"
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
        string mode "Cash | UPI"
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

> All TypeScript domain models and API DTOs live in [`data/types.ts`](data/types.ts).

---

## 📐 Business Rules

| Rule | Logic |
| --- | --- |
| **Expiry date** | `startDate` + 1 month (Monthly) / 3 months (Quarterly) / 12 months (Yearly), clamped to month-end |
| **Active** | Expiry date is more than 7 days away (`daysLeft > 7`) |
| **Expiring** | Expiry date falls within the next 7 days (`0 <= daysLeft <= 7`) |
| **Expired** | Expiry date is before today (`daysLeft < 0`) |
| **Renewal start date** | If `daysLeft > 0`, starts from current `expiryDate`; otherwise starts from today |
| **Due amount** | `Math.max(0, totalFee − amountPaid)` |
| **Payment limit** | Recorded `amount` must be `> 0` and `<= due` |
| **Fee validation** | `amountPaid <= totalFee` while adding or editing |
| **Unique phone** | Duplicate 10-digit phone numbers are rejected |

---

## 🔑 Demo Admin Account

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| 👑 **Admin** | `admin@gym.com` | `admin123` | Full access to Dashboard, Members, Payments, Diet Plans, Reminders |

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
├── frontend/                  # Expo + React Native + TypeScript mobile app
│   ├── app/
│   │   ├── _layout.tsx        # Root providers (AuthProvider, MemberProvider) & auth gate
│   │   ├── index.tsx          # Initial redirect loader
│   │   ├── auth.tsx           # Admin Login screen
│   │   └── admin/
│   │       ├── index.tsx      # Admin Dashboard (hero banner, quick actions, member list)
│   │       ├── profile.tsx    # Admin Profile, summary stats, Reset Demo Data & Logout
│   │       ├── member-form.tsx# Add / Edit Member form
│   │       ├── member/[id].tsx# Member Details, Renew, Delete, Diet & Subscription sharing
│   │       ├── payments.tsx   # Payments, Record Payment modal & fee reminder actions
│   │       ├── diet-plans.tsx # Admin Diet Plan editor, templates & WhatsApp/Email share
│   │       └── reminders.tsx  # Expiring / Expired / Due reminders (WhatsApp & Email)
│   ├── assets/                # gym-logo.jpg, gym-hero.jpg & app icons
│   ├── components/            # Button, Input, Card, Badge, EmptyState, MemberCard
│   ├── context/               # AuthContext & MemberContext
│   ├── data/                  # Types/DTOs, 8 mock members, demo admin, diet templates
│   ├── services/              # API client + Mock (AsyncStorage) & HTTP backend adapters
│   ├── theme/                 # Colors, spacing, border radius, typography
│   ├── utils/                 # Date/expiry math, fee helpers, validation, WhatsApp/Email helpers
│   ├── .env.example           # API URL template for live backend
│   └── package.json
├── backend/                   # Reserved folder for the backend API server
│   └── README.md              # Backend quick-start pointer
├── BACKEND_HANDOFF.md         # Complete backend developer guide, DB schema & REST contracts
└── README.md
```

---

## 🔌 Backend Integration

All auth and data operations flow through `frontend/services/authService.ts` and `frontend/services/memberService.ts`:
- By default, `ENV.USE_MOCK_API` in [`frontend/services/config.ts`](frontend/services/config.ts) is `true` (local AsyncStorage mode).
- To connect a live REST API, copy [`frontend/.env.example`](frontend/.env.example) to `frontend/.env`, set `EXPO_PUBLIC_API_URL`, flip `USE_MOCK_API = false`, and build the backend inside [`backend/`](backend/README.md) following [`BACKEND_HANDOFF.md`](BACKEND_HANDOFF.md).

---

## ⚡ Getting Started

### Prerequisites
- Node.js (LTS recommended)
- **Expo Go** app on your phone, or an Android/iOS emulator

### Installation

1. **Enter the frontend directory and install dependencies**
   ```bash
   cd frontend
   npm install
   ```
2. **Start the Expo development server**
   ```bash
   npx expo start
   ```
3. **Open the app**
   - 📱 Scan the QR code in **Expo Go** (Android / iOS), or
   - Press `a` for Android emulator, `i` for iOS simulator, or `w` for web.

### Useful Scripts (inside `frontend/`)

| Command | Description |
| --- | --- |
| `npm start` | Start Expo dev server |
| `npm run android` | Launch on Android emulator / USB device |
| `npm run ios` | Launch on iOS simulator |
| `npm run web` | Launch in web browser |
| `npx tsc --noEmit` | Run TypeScript type check |

### Resetting Demo Data
Open **Admin Profile → Reset Demo Data** inside the app (or clear app storage) to restore the 8 default mock members and payment records.

---

## 🗺️ Roadmap

- [ ] Backend sync (REST API + PostgreSQL) via [`BACKEND_HANDOFF.md`](BACKEND_HANDOFF.md)
- [ ] Automated reminders via push notifications
- [ ] Attendance / check-in tracking
- [ ] Workout plans alongside diet plans
- [ ] Reports & revenue analytics charts
- [ ] Online payments integration

---

<div align="center">

**Built with 💪 using React Native & Expo**

⭐ Star this repo if you found it useful!

</div>
