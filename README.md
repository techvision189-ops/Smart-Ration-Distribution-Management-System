# Smart Ration Distribution Management System

A full-stack, Karnataka-themed Fair Price Shop (FPS) management application built with **React 19 + TypeScript + Vite + Tailwind CSS** on the frontend and **Express + SQLite (`node:sqlite`)** on the backend.

> **Government Data Integrity Notice:** Sample records created on first run are demonstration records only and are never presented as verified Government of Karnataka records. Official verified records are ingested only when valid `KARNATAKA_AHARA_API_URL` and `KARNATAKA_AHARA_API_KEY` credentials successfully authenticate against an authorized `.gov.in` / `.karnataka.gov.in` HTTPS endpoint. When unavailable, the application explicitly displays **"Government Data Connection Not Available"** and labels fallback data separately as demonstration data.

---

## Core Architecture & Data Flow

```text
Official Karnataka Gov API (or Honest Unavailable Status)
        │
        ▼  POST /api/admin/gov-sync/sync (Immutable Versioned Snapshots)
Admin Console
        │
        ▼  POST /api/admin/official-forward (Unmodified Forward + Audit Log)
Ration Shop Owner Console (Scoped strictly to assigned shop_id)
        │
        ▼  POST /api/shop/official-forward (Unmodified Dispatch to Shop Customers)
Beneficiary (Customer) Portal (Notification Inbox, Schedule, Smart Token, Entitlements)
```

### Geographic & Operational Hierarchy

- **District → Taluk → Village / Ward → Fair Price Shop → Beneficiary (Customer)**
- Locations, shops, and cardholders remain linked cleanly across Admin management, Public availability lookup, Shop Owner dispatch, and Customer dashboards.

---

## Security & Immutability Controls

1. **Strict No-Edit / No-Delete Official Records**
   - `official_distribution_records`, `stock_history`, and `audit_logs` are enforced append-only at the database layer via SQLite triggers (`trg_official_records_no_update`, `trg_official_records_no_delete`, `trg_audit_logs_no_update`, `trg_audit_logs_no_delete`, etc.).
   - Manual `POST`/`PUT`/`PATCH`/`DELETE` attempts against `/api/admin/stock`, `/api/admin/schedules`, `/api/admin/official-records`, or `/api/shop/schedules` are rejected with HTTP `403` and logged to `audit_logs`.
   - Beneficiary monthly entitlements are derived strictly server-side from official ration card category (`AAY`, `BPL`, `APL`), never arbitrary client per-kg overrides.

2. **Authentication, Sessions & RBAC**
   - Passwords and passcodes are hashed with per-user salted `crypto.scryptSync` and verified via `crypto.timingSafeEqual`.
   - Signed session tokens (4-hour TTL) are backed by `auth_sessions` (`jti` UUID) and revoked immediately on `POST /api/auth/logout`.
   - Cross-role access denials (`RBAC_ACCESS_DENIED`) and blocked mutations are recorded in `audit_logs` and inspectable in Admin → **Security & Audit Logs**.
   - Ration card numbers are masked (`KA-****-XXXX`) across public, admin, shop, and customer responses.
   - All cycle months and scheduling comparisons compute dynamically in **`Asia/Kolkata` (IST)**.

3. **Zero-Overdistribution Protection**
   - Shop owners cannot issue quantities exceeding remaining available shop stock or remaining monthly card quota, guarded in transactional SQLite updates.

---

## Prerequisites & Environment Variables

Copy `.env.example` to `.env` for local configuration (never commit `.env` or `.db` files):

| Variable | Purpose |
| --- | --- |
| `KARNATAKA_AHARA_API_URL` | Optional HTTPS endpoint on an allowlisted government domain (`ahara.karnataka.gov.in`, `ahara.kar.nic.in`, `api.data.gov.in`, `nfsa.gov.in`, `*.gov.in`). |
| `KARNATAKA_AHARA_API_KEY` | Optional Bearer token for authenticating with the official government PDS feed. |
| `ADMIN_PASSCODE` | Optional server-side Admin sign-in passcode (otherwise claimed once on first run). |
| `GOV_AUTHORITY_PASSCODE` | Optional Government Authority officer passcode required to approve/reject formal stock correction requests. |
| `SESSION_SECRET` | Optional HMAC signing key for session tokens. |
| `GEMINI_API_KEY` | Optional Gemini key if server-side AI features are enabled. |

---

## Running Locally

```bash
# 1. Install dependencies
npm install

# 2. Run typecheck and build check
npm run lint
npm run build

# 3. Start full-stack dev server (Express + Vite on port 3000)
npm run dev
```

Open `http://localhost:3000`.

### Role Verification Summary

- **Admin**: Claim or enter Admin passcode, inspect **Official Gov Sync & Forward**, filter by District/Taluk/Village/Shop/Cycle, trigger `Sync Official Gov API`, inspect version history, forward official records to Shop Owners, manage `District → Taluk → Village` hierarchy, review Authority stock corrections, and inspect **Security & Audit Logs**.
- **Ration Shop Owner**: Sign in (or activate/claim a demonstration shop account), inspect **Official Notices & Forward**, mark Admin notices as read, forward unmodified official records to assigned shop customers, track customer Read/Unread delivery status, issue ration within stock/quota limits, and serve Smart Tokens.
- **Beneficiary (Customer)**: Register under `District → Taluk → Village → Shop` or sign in to a demonstration cardholder account, view masked ration card, **Official Monthly Distribution Notice**, unread notifications with **Mark Read**, Smart Token booking, distribution history, and 3-aspect service/queue ratings.

---

## Clean Source Archive

A clean source archive excluding `node_modules`, SQLite database files (`data/*.db*`), build artifacts (`dist`), `.git`, and `.env` secrets is packaged at:

`smart-ration-distribution-management-system.zip`
