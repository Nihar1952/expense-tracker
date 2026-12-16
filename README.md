# Secure Internal Expense Ledger API

Enterprise-style internal expense ledger REST API built with **Node.js**, **Express 5**, **MongoDB (Mongoose)**, and **JWT** authentication, paired with a minimal React + Vite client.

## Features

- **Role-Based Access Control (RBAC)**: `EMPLOYEE` accounts create and view their own expenses; `MANAGER` accounts review pending expenses and read audit logs.
- **Four-Eyes Segregation of Duties**: Managers cannot approve or reject their own expenses (`403`).
- **Append-Only Audit Trail**: Every approval or rejection writes an immutable `AuditLog` record (`GET /api/v1/audit-logs`).
- **Integer Minor-Unit Money Handling**: Amounts are validated via string parsing and stored as integer minor units (`amountMinor`) to avoid IEEE-754 floating-point drift.
- **State Machine & Optimistic Concurrency**: Only `PENDING` expenses can transition to `APPROVED` or `REJECTED`; concurrent reviews return `409 Conflict`.
- **Interactive API Docs**: OpenAPI 3.0.3 spec at `/api-docs.json` and Swagger UI at `/api-docs`.

## Setup

### Backend
```bash
npm install
cp .env.example .env   # fill in MONGODB_URI and a 32+ char JWT_SECRET
npm run seed           # optional dev seed (alice@example.com, bob@example.com, maria@example.com)
npm run dev            # starts API on http://localhost:5000
```

### Frontend (`client/`)
```bash
cd client
npm install
npm run dev            # starts Vite on http://localhost:5173
```

### Tests
```bash
npm test               # runs Jest + Supertest against mongodb-memory-server
```

## Security & Architecture Notes

### Frontend JWT Storage Trade-off
The React client stores the JWT access token strictly in **in-memory React state** rather than `localStorage` or `sessionStorage`.

- **Why**: Any script injected via XSS can read `localStorage` and exfiltrate tokens. Keeping the JWT in memory removes persistent browser-storage exposure.
- **Trade-off**: Refreshing or closing the browser tab clears React state and requires the user to sign in again.
- **Production upgrade path**: Issue a short-lived access token in memory alongside an `HttpOnly`, `Secure`, `SameSite=Strict` refresh-token cookie for silent session renewal without exposing tokens to JavaScript.
