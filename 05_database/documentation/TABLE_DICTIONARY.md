# Table Dictionary & Indexing Rationale

## Core Relational Groups

1. **Identity & RBAC (`users`, `roles`, `permissions`, `role_user`, `permission_role`, `otp_verifications`)**
   - Supports passwordless SMS OTP login for Customer, Transporter, and Driver roles plus email/password Sanctum login for Admin/Ops/Finance roles.
   - Strict separation prevents a Customer token from accessing Transporter fleet/bid endpoints or Admin operational endpoints.

2. **Business & Compliance Profiles (`business_profiles`, `customers`, `transporters`, `drivers`)**
   - `business_profiles.gstin` is unique and verified by Admin before unlocking verified GST badges and higher credit/bidding privileges.
   - `drivers` links optionally to `transporters` and tracks real-time `current_lat`/`current_lng` updated solely by live `expo-location` telemetry.

3. **Fleet & Vehicle Catalog (`vehicle_types`, `vehicles`, `vehicle_documents`, `driver_documents`)**
   - `vehicle_types` encodes FR8 container and open-body standards (dimensions, payload ranges, tyre counts, base per-km rates).
   - Document verification gates vehicle dispatch readiness (`rc`, `insurance`, `fitness`, `national_permit`, `puc`).

4. **Freight Discovery, Loads & Competitive Bidding (`routes_catalog`, `pricing_rules`, `loads`, `load_stops`, `load_items`, `auctions`, `bids`, `bid_revisions`)**
   - Supports both **Instant Booking** (`booking_mode = 'instant'`) and **Competitive Reverse Auctions** (`booking_mode = 'bidding'`), plus modular `scheduled`, `bulk`, and `part_load` options.
   - `(auction_id, transporter_id)` unique key ensures one active quotation per transporter per auction, while `bid_revisions` records every price reduction transparently.

5. **Dispatch & Real-Time GPS Telemetry (`bookings`, `trip_assignments`, `trip_status_history`, `tracking_sessions`, `gps_locations`)**
   - `gps_locations` is indexed on `(trip_assignment_id, recorded_at)` for fast polyline replay and live map querying without full table scans.
   - `trip_status_history` stores an immutable audit chain with actor and coordinates.

6. **Razorpay Ledger & Statutory Documents (`payments`, `payment_events`, `refunds`, `commissions`, `settlements`, `payouts`, `invoices`, `shipment_documents`, `lorry_receipts`, `ewaybill_records`, `proof_of_deliveries`)**
   - `payment_events.gateway_event_id` unique key enforces idempotent Razorpay webhook handling.
   - Bookings remain unpaid until server-side HMAC signature verification confirms `razorpay_order_id` + `razorpay_payment_id`.
   - `lorry_receipts` auto-generates upon `loading_confirmed`, and `proof_of_deliveries` triggers `settlements.status = 'eligible'` upon verification.
