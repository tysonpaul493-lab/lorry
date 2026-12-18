# FR8Pulse — System Architecture Overview

## 1. Platform Topology

FR8Pulse separates domain responsibilities cleanly across four independent runtime applications plus canonical database and shared asset directories:

```text
+------------------------------+   +------------------------------+   +------------------------------+
| 01_customer_transporter_app  |   |        02_driver_app         |   |      03_admin_dashboard      |
| Expo (RN + Web) + Router     |   | Expo (RN) + Expo Location    |   | React 19 + Vite + Recharts   |
| Public FR8 + Customer +      |   | Dedicated Field Driver Flow  |   | MapLibre OSM + 25 Operations |
| Transporter Role Portals     |   | Live Foreground/BG GPS + POD |   | Pages + RBAC + CMS + Reports |
+--------------+---------------+   +--------------+---------------+   +--------------+---------------+
               |                                  |                                  |
               +----------------------------------+----------------------------------+
                                                  |
                                HTTPS REST (/api/v1) + Reverb WSS (8080)
                                                  |
                                  +---------------v---------------+
                                  |        04_backend_api         |
                                  | Laravel 12 (PHP 8.2)          |
                                  | Sanctum + Reverb + Queue +    |
                                  | Scheduler + Razorpay + OSRM   |
                                  +-------+---------------+-------+
                                          |               |
                        +-----------------+---+       +---+-----------------+
                        |      MySQL 8.0      |       |   S3 / MinIO /      |
                        |  (05_database DDL)  |       |  FCM / SMS / OSM    |
                        +---------------------+       +---------------------+
```

## 2. Core Architectural Guarantees

1. **Single Authoritative Backend**: All authentication, RBAC permissions, freight rate calculation, reverse auction awarding, dispatch assignment, Razorpay order/webhook verification, commission & settlement computation, and document issuance live strictly inside `04_backend_api`.
2. **Strict Role Isolation**:
   - **Customer** (`customer`): Cannot access Transporter fleet/bidding endpoints or Admin routes (enforced via Laravel `RoleMiddleware` + Policies and frontend Expo Router role guards).
   - **Transporter** (`transporter`): Verified GST + fleet onboarding; can browse loads, submit/revise bids, accept bookings, and assign verified trucks & drivers.
   - **Driver** (`driver`): Dedicated separate Expo codebase (`02_driver_app`); consumes `/api/v1/driver/*` endpoints and streams real device GPS coordinates via `expo-location`.
   - **Admin** (`admin`, `ops_manager`, `finance_admin`): Separate React/Vite web control tower (`03_admin_dashboard`) with fine-grained permissions and immutable `audit_logs`.
3. **Real-Time Event Bus (Laravel Reverb)**:
   - Private authenticated broadcast channels:
     - `private-auctions.{auctionId}` -> `BidPlacedEvent`, `AuctionAwardedEvent`
     - `private-marketplace.loads` -> `LoadPublishedEvent`
     - `private-bookings.{bookingId}` -> `BookingStatusUpdatedEvent`, `DriverAssignedEvent`, `GpsLocationUpdatedEvent`
     - `private-drivers.{driverId}` -> `DriverAssignmentDispatchedEvent`
     - `private-admin.alerts` -> `AdminAlertEvent` (SOS emergencies, Razorpay webhook anomalies, pending KYC)
4. **Financial Integrity (Razorpay)**:
   - Advance (90%) and Balance (10%) or 100% orders created exclusively server-side via Razorpay Orders API (with safe sandbox verification when test keys are configured for local dev, while never trusting unverified client flags).
   - Every payment verification validates `HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)`.
   - Every webhook validates `X-Razorpay-Signature` against `RAZORPAY_WEBHOOK_SECRET` and logs idempotently into `payment_events`.
5. **Geospatial Routing & Live Tracking**:
   - OpenStreetMap Nominatim location search + seeded Indian highway hub index (`routes_catalog`) with OSRM driving route distance & duration queries (`osrm.project-osrm.org` or self-hosted `OSRM_BASE_URL`).
   - Driver coordinates come strictly from device GPS (`Location.getCurrentPositionAsync` / `watchPositionAsync` / `startLocationUpdatesAsync`).
