<div align="center">

# 🏋️ IRONPULSE

### A modern, offline-first Gym Management mobile app

Manage members, memberships, payments, diet plans and renewal reminders — all from your phone, with **zero backend**.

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
- [Demo Accounts](#-demo-accounts)
- [Theme Palette](#-theme-palette)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Roadmap](#-roadmap)

---

## 🔍 Overview

**IRONPULSE** is a frontend-only gym management app built with **React Native**, **Expo (SDK 58)**, **TypeScript** and **Expo Router**.

All state lives in **React Context** and is persisted on-device with **AsyncStorage** — there is **no backend, no Firebase, and no external API**. The app works fully offline and is perfect for demos, prototypes, and small gyms that want a simple digital register.

It is built exclusively for the **Gym Owner (Admin)** to manage member records, fees, diet plans, and share subscription details, diet plans, and reminders with members via **WhatsApp** and **Email**.

---

## ✨ Highlights

- 🔐 **Admin-only access** — secure sign-in with persistent session across restarts
- 💾 **Persistent offline storage** — all member, fee, and diet data stored locally in AsyncStorage
- 📊 **Live dashboard stats** — Total / Active / Expiring / Expired members at a glance
- 💸 **Smart payments** — partial payments, due tracking, Cash / UPI modes
- 🥗 **Diet plans** — per-member Breakfast, Lunch, Snack, Dinner & Notes with one-tap sharing
- 📲 **WhatsApp & Email sharing** — send subscription plan details, diet plans, and renewal/due reminders directly to members
- 🌑 **Dark, lime-accented UI** — built for gym-floor readability
- 🛡️ **TypeScript strict mode** — fully typed codebase with backend-ready service layer

---

## 🧰 Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | React Native + Expo (`expo-router`) |
| **Language** | TypeScript (strict mode) |
| **State** | React Context API |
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
    B --> C{Admin session<br/>in AsyncStorage?}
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
    DASH[📊 Dashboard] --> PAY[💳 Payments]
    DASH --> DIET[🥗 Diet Plans]
    DASH --> REM[🔔 Reminders]
    DASH --> PROF[👤 Profile]
    DASH --> ADD[➕ Add Member]
    DASH --> DET[📄 Member Details]
    DET --> EDIT[✏️ Edit Member]
    DET --> RENEW[🔁 Renew Plan]
    DET --> DEL[🗑️ Delete Member]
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
    A([Open Payments]) --> B[View Total Collected<br/>& Total Pending]
    B --> C[Filter: All / Paid / Due]
    C --> D[Select member with due]
    D --> E[Open Record Payment modal]
    E --> F[Enter amount · date · mode<br/>Cash or UPI]
    F --> G{amount ≤ due?}
    G -- No --> H[❌ Show validation error]
    H --> F
    G -- Yes --> I[Update amountPaid<br/>+ add payment history entry]
    I --> J[Persist to AsyncStorage]
    J --> K([✅ Summary cards refresh in real time])

    style K fill:#C6F432,stroke:#121417,color:#121417
    style H fill:#1C2026,stroke:#FF5A5F,color:#fff
```

### 5. Reminder Flow

```mermaid
flowchart TD
    A([Open Reminders]) --> B[Scan all members]
    B --> C{Expiring, Expired<br/>or Pending Due?}
    C -- No --> D[Not listed]
    C -- Yes --> E[Show in reminder list]
    E --> F{Choose channel}
    F -- WhatsApp --> G["wa.me/91‹phone›?text=…"]
    F -- Email --> H["mailto:…"]
    G --> I[Linking.openURL]
    H --> I
    I --> J{App available?}
    J -- Yes --> K([📲 Prefilled message opens])
    J -- No --> L[⚠️ Graceful error alert]

    style K fill:#C6F432,stroke:#121417,color:#121417
    style L fill:#1C2026,stroke:#FFB020,color:#fff
```

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph UI["🖥️ UI Layer — Expo Router screens"]
        AUTH[auth.tsx]
        ADM[admin/*]
        MEM[member/*]
    end

    subgraph COMP["🧩 Components"]
        C1[Button · Input · Card<br/>Badge · EmptyState · MemberCard]
    end

    subgraph STATE["🧠 State Layer — React Context"]
        AC[AuthContext]
        MC[MemberContext]
    end

    subgraph UTIL["🛠️ Utils"]
        U1[Date & expiry math]
        U2[Fee helpers]
        U3[Form validation]
    end

    subgraph STORE["💾 Persistence"]
        AS[(AsyncStorage<br/>@gym_* keys)]
    end

    DATA[📦 Mock data<br/>8 members · demo accounts]

    UI --> COMP
    UI --> STATE
    UI --> UTIL
    STATE --> AS
    DATA -. seeds on first run .-> STATE

    style UI fill:#1C2026,stroke:#C6F432,color:#fff
    style STATE fill:#1C2026,stroke:#C6F432,color:#fff
    style STORE fill:#1C2026,stroke:#FFB020,color:#fff
```

---

## 🚀 Features in Detail

### 1. Admin Authentication
- Gym-branded Admin Sign In screen (`admin@gym.com / admin123`).
- Password visibility toggle and keyboard-avoiding scrollable layout.
- Persistent login session across app restarts and Admin Profile screen with logout confirmation.

### 2. Admin Dashboard
- Top bar quick navigation: **Payments**, **Diet Plans**, **Reminders**, and **Profile**.
- Live member counts: **Total**, **Active**, **Expiring** (within 7 days), and **Expired** (before today).
- Search by member name or phone number, plus status filter chips and empty states.
- Floating `+` action button to add new members.

### 3. Member Management (Add / Edit / Renew / Delete)
- Add/Edit form with Name, Phone, Email, Address, Plan (`Monthly`, `Quarterly`, `Yearly`), Start Date picker, Total Fee, and Amount Paid.
- Live read-only **Expiry Date** calculation (`+1`, `+3`, or `+12` calendar months).
- Validation for required fields, duplicate phone numbers, and `amountPaid <= totalFee`.
- Member Detail screen supporting **Edit**, **Renew** (plan selection modal), **Delete** (with confirmation), and **Payment History**.

### 4. Payments Tracking
- Summary cards for **Total Collected** and **Total Pending**, updated in real time.
- Filter members by **All**, **Paid**, or **Due**.
- **Record Payment** modal enforcing `amount <= due`, with date selection and payment mode (**Cash** or **UPI**).

### 5. Diet Plans & Sharing
- Pick any member and create/edit **Breakfast**, **Lunch**, **Snack**, **Dinner**, and **Notes**.
- Share the member's **Diet Plan** or **Subscription Plan Details** directly via **WhatsApp** or **Email** from Member Details and Diet Plans.

### 6. Renewal & Fee Reminders
- Lists members who are **Expiring**, **Expired**, or have a **Pending Due** balance.
- Manual **WhatsApp** (`https://wa.me/91<phone>?text=...`) and **Email** (`mailto:...`) actions via React Native `Linking`, prefilled with member name, expiry date, and due amount.
- Graceful error handling if no app can open the link.

---

## 🗂️ Data Model

```mermaid
erDiagram
    USER ||--o| MEMBER : "linked to (member role)"
    MEMBER ||--o{ PAYMENT : "has history"
    MEMBER ||--o| DIET_PLAN : "assigned"

    USER {
        string email
        string password
        string role "admin | member"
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
        number amount
        date date
        string mode "Cash | UPI"
    }
    DIET_PLAN {
        string breakfast
        string lunch
        string snack
        string dinner
        string notes
    }
```

> The exact TypeScript types live in `data/`.

---

## 📐 Business Rules

| Rule | Logic |
| --- | --- |
| **Expiry date** | `startDate` + 1 month (Monthly) / 3 months (Quarterly) / 12 months (Yearly) |
| **Active** | Expiry date is more than 7 days away |
| **Expiring** | Expiry date falls within the next 7 days |
| **Expired** | Expiry date is before today |
| **Due amount** | `totalFee − amountPaid` |
| **Payment limit** | Recorded `amount` must be `≤ due` |
| **Fee validation** | `amountPaid ≤ totalFee` while adding/editing |
| **Unique phone** | Duplicate phone numbers are rejected |
| **New registrations** | Always get the **Member** role with no active plan |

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
app/
├── _layout.tsx            # Root providers (AuthProvider, MemberProvider) & auth gate
├── index.tsx              # Initial redirect loader
├── auth.tsx               # Admin Login screen
└── admin/
    ├── index.tsx          # Admin Dashboard
    ├── profile.tsx        # Admin Profile & Logout
    ├── member-form.tsx    # Add / Edit Member form
    ├── member/[id].tsx    # Member Details, Renew, Delete, Diet & Subscription sharing
    ├── payments.tsx       # Payments & Record Payment modal
    ├── diet-plans.tsx     # Admin Diet Plan editor & WhatsApp/Email share
    └── reminders.tsx      # Expiring / Expired / Due reminders (WhatsApp & Email)
components/                # Button, Input, Card, Badge, EmptyState, MemberCard
context/                   # AuthContext & MemberContext
data/                      # Types/DTOs, 8 mock members, demo admin account
services/                  # API client + Mock (AsyncStorage) & HTTP backend adapters
theme/                     # Colors, spacing, border radius, typography
utils/                     # Date/expiry math, fee helpers, validation, WhatsApp/Email helpers
```

---

## 🔌 Backend Integration

All auth and data operations go through `services/authService.ts` and `services/memberService.ts`:
- By default, `ENV.USE_MOCK_API` in `services/config.ts` is `true` (local AsyncStorage mode).
- To connect a real REST API, set `USE_MOCK_API = false`, configure `API_BASE_URL` (or `EXPO_PUBLIC_API_URL`), and implement the endpoints documented in [`BACKEND_HANDOFF.md`](BACKEND_HANDOFF.md).

---

## ⚡ Getting Started

### Prerequisites
- Node.js (LTS recommended)
- **Expo Go** app on your phone, or an Android/iOS emulator

### Installation

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Start the Expo development server**
   ```bash
   npx expo start
   ```
3. **Open the app**
   - 📱 Scan the QR code in **Expo Go** (Android / iOS), or
   - Press `a` for Android emulator, `i` for iOS simulator, or `w` for web.

### Useful Scripts

| Command | Description |
| --- | --- |
| `npm start` | Start Expo dev server |
| `npm run android` | Launch on Android |
| `npm run ios` | Launch on iOS |
| `npm run web` | Launch in web browser |
| `npx tsc --noEmit` | Run TypeScript type check |

### Resetting Demo Data
Since everything is stored locally, clearing the app's storage (or reinstalling the app) resets it to the original mock data.

---

## 🗺️ Roadmap

- [ ] Backend sync (cloud database) for multi-device use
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
