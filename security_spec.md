# Security Specification — Visitor Register (Maheen Accessories Ltd.)

## 1. Data Invariants
1. Every document in `visitors/{visitorId}` must have a valid document ID (`^[a-zA-Z0-9_\-]+$`, max 128 chars), non-empty `name` (<= 150 chars), `date` matching `dd.MM.yyyy`, non-empty `inTime` (<= 20 chars), `enteredBy` (<= 128 chars), and numeric `id` & `updatedAt`.
2. Shadow / unknown fields outside the defined cross-platform schema are strictly rejected on both `create` and `update` via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
3. Visitor `id` / `SL No` / `sl_no` are immutable after creation (cannot be rewritten on update).
4. Every document in `app_users/{operatorId}` must have valid `username`, `user_id`, `password` (4–128 chars), `full_name`, `role`, `branch_or_gate`, boolean `is_active`, `status` strictly in `['Active', 'Suspended']`, and optional `phone`/`whatsapp_number` (<= 32 chars).
5. `/app_settings/whatsapp` validates `phoneNumber` (empty or 7–20 digits) and numeric `updatedAt`, rejecting list queries and unknown fields.
6. No client may write to `/test/{docId}` or any undeclared collection (global default-deny catch-all).

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Shadow Field Injection on Visitor Create**: Valid visitor + `{ "isAdmin": true }` -> `PERMISSION_DENIED`.
2. **Oversized Name Resource Exhaustion**: Visitor with 500-char `name` -> `PERMISSION_DENIED`.
3. **Invalid Date Format**: Visitor with `date: "2026-11-26"` instead of `dd.MM.yyyy` -> `PERMISSION_DENIED`.
4. **Empty Visitor Name**: Visitor with `name: ""` -> `PERMISSION_DENIED`.
5. **Document ID Poisoning**: Visitor create at `/visitors/../../evil` or 200-char ID -> `PERMISSION_DENIED`.
6. **Immutable ID Mutation on Update**: Updating `id` from `101` to `999` -> `PERMISSION_DENIED`.
7. **Value Poisoning on Checkout Update**: Updating `outTime` to a boolean `true` -> `PERMISSION_DENIED`.
8. **Shadow Update on Visitor**: Updating `outTime` plus ghost key `verifiedBy: "hacker"` -> `PERMISSION_DENIED`.
9. **Invalid AppUser Status**: Creating `app_users` doc with `status: "SuperActive"` -> `PERMISSION_DENIED`.
10. **Short/Empty Password on AppUser**: Creating `app_users` doc with `password: ""` -> `PERMISSION_DENIED`.
11. **Write to Connection Probe**: Writing to `/test/connection` -> `PERMISSION_DENIED`.
12. **Access Undeclared Collection**: Reading or writing `/secrets/config` -> `PERMISSION_DENIED`.
