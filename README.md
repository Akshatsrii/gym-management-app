# IRONPULSE — Gym Management App

A frontend-only gym management mobile application built with **React Native**, **Expo (SDK 58)**, **TypeScript**, and **Expo Router**. All application state is managed with React Context and persisted locally on-device using **AsyncStorage** (no backend, Firebase, or external API).

---

## Tech Stack

- **Framework:** React Native + Expo (`expo-router`)
- **Language:** TypeScript (strict mode)
- **State & Persistence:** React Context + `@react-native-async-storage/async-storage`
- **Icons & Pickers:** `@expo/vector-icons`, `@react-native-community/datetimepicker`
- **Safe Area:** `react-native-safe-area-context`

---

## Features

### 1. Authentication & Role-Based Routing
- Gym-branded Auth screen with **Login** and **Register** tabs.
- Password visibility toggle on all password fields and keyboard-avoiding scrollable layout.
- Inline field-level validation:
  - Valid email format
  - 10-digit phone number
  - Password at least 6 characters & matching confirm password
- Persistent login session across app restarts.
- Automatic role-based routing (**Admin** vs **Member**) and **Profile** screens with logout confirmation for both roles.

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
- Summary cards for **Total Collected** and **Total Pending** updated in real time.
- Filter members by **All**, **Paid**, or **Due**.
- **Record Payment** modal enforcing `amount <= due` with date selection and payment mode (**Cash** or **UPI**).

### 5. Diet Plans
- **Admin:** Pick any member and create/edit **Breakfast**, **Lunch**, **Snack**, **Dinner**, and **Notes**.
- **Member Home:** Read-only view of own membership plan, expiry date, days remaining, paid & due amounts, and assigned diet plan (or an empty state when none is assigned).

### 6. Renewal & Fee Reminders
- Lists members who are **Expiring**, **Expired**, or have a **Pending Due** balance.
- Manual **WhatsApp** (`https://wa.me/91<phone>?text=...`) and **Email** (`mailto:...`) actions via React Native `Linking`, prefilled with member name, expiry date, and due amount, with graceful error handling if no app can open the link.

---

## Demo Accounts

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Admin** | `admin@gym.com` | `admin123` | Full access to Dashboard, Members, Payments, Diet Plans, Reminders |
| **Member** | `member@gym.com` | `member123` | Linked to mock member **Aarav Sharma** (`Yearly` plan + diet plan) |

New users created via the **Register** tab are assigned the **Member** role with no active plan yet.

---

## Theme Palette

| Token | Hex |
| --- | --- |
| `background` | `#121417` |
| `card` | `#1C2026` |
| `accent` | `#C6F432` |
| `text` | `#FFFFFF` |
| `muted` | `#9AA3AF` |
| `danger` | `#FF5A5F` |
| `warning` | `#FFB020` |

---

## Project Structure

```text
app/
  _layout.tsx            # Root providers (MemberProvider, AuthProvider) & role routing gate
  index.tsx              # Initial redirect loader
  auth.tsx               # Login / Register screen
  admin/
    index.tsx            # Admin Dashboard
    profile.tsx          # Admin Profile & Logout
    member-form.tsx      # Add / Edit Member form
    member/[id].tsx      # Member Details, Renew, Delete & Payment History
    payments.tsx         # Payments & Record Payment modal
    diet-plans.tsx       # Admin Diet Plan editor
    reminders.tsx        # Expiring / Expired / Due reminders (WhatsApp & Email)
  member/
    index.tsx            # Read-only Member Home (Membership & Diet Plan)
    profile.tsx          # Member Profile & Logout
components/              # Button, Input, Card, Badge, EmptyState, MemberCard
context/                 # AuthContext & MemberContext (AsyncStorage keys: @gym_*)
data/                    # Types, 8 mock members, demo auth accounts
theme/                   # Colors, spacing, border radius, typography
utils/                   # Date/expiry math, fee helpers, form validation
```

---

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start the Expo development server:**
   ```bash
   npx expo start
   ```
3. **Open the app:**
   - Scan the QR code in **Expo Go** on Android or iOS, or
   - Press `a` for Android emulator, `i` for iOS simulator, or `w` for web.

### Useful Scripts

```bash
npm start          # Start Expo dev server
npm run android    # Launch on Android
npm run ios        # Launch on iOS
npm run web        # Launch in web browser
npx tsc --noEmit   # Run TypeScript type check
```
