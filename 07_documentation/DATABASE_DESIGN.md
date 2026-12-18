# Database Design Guide (`05_database` & `04_backend_api`)

## 1. Engine & Portability
- **Target Production Database**: MySQL 8.0+ (`InnoDB`, `utf8mb4_unicode_ci`).
- **Automated Test Database**: SQLite `:memory:` via Laravel Schema Builder migrations, ensuring identical relational integrity and foreign-key enforcement in CI/CD.

## 2. Canonical Table Inventory (44 Tables)
All required domain tables are implemented in both `05_database/schema/001_fr8_logistics_schema.sql` and `04_backend_api/database/migrations/`:

1. **Identity & RBAC**: `users`, `roles`, `permissions`, `role_user`, `permission_role`, `otp_verifications`, `personal_access_tokens`, `password_reset_tokens`, `sessions`.
2. **Participants & Fleet**: `business_profiles`, `customers`, `transporters`, `drivers`, `vehicle_types`, `vehicles`, `vehicle_documents`, `driver_documents`.
3. **Catalog, Pricing & Loads**: `routes_catalog`, `pricing_rules`, `loads`, `load_stops`, `load_items`.
4. **Competitive Bidding**: `auctions`, `bids`, `bid_revisions`.
5. **Dispatch & Live GPS**: `bookings`, `trip_assignments`, `trip_status_history`, `tracking_sessions`, `gps_locations`.
6. **Financial Ledger & Razorpay**: `payments`, `payment_events`, `refunds`, `commissions`, `settlements`, `payouts`, `invoices`.
7. **Compliance, Support & Governance**: `shipment_documents`, `lorry_receipts`, `ewaybill_records`, `proof_of_deliveries`, `notifications`, `conversations`, `messages`, `support_tickets`, `disputes`, `reviews`, `audit_logs`, `cms_contents`, `system_settings`.

## 3. Key Constraints & Indexes
- `bids`: `UNIQUE(auction_id, transporter_id)` guarantees one active quote per transporter per auction while `bid_revisions` captures every revision chronologically.
- `gps_locations`: Composite index `(trip_assignment_id, recorded_at)` accelerates live polyline rendering and latest-fix lookups.
- `payment_events`: `UNIQUE(gateway_event_id)` enforces idempotent Razorpay webhook processing.
- `lorry_receipts` & `proof_of_deliveries`: `UNIQUE(booking_id)` enforces 1:1 statutory LR and e-POD per booking.

See `05_database/diagrams/ERD.mmd` and `05_database/documentation/TABLE_DICTIONARY.md` for full ERD and column dictionary.
