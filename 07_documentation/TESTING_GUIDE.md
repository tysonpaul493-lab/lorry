# FR8Pulse Testing & Verification Guide

## 1. Backend PHPUnit Suite (`04_backend_api`)
```bash
cd FR8_LOGISTICS_PLATFORM/04_backend_api
php artisan test
```
Covers:
- Public FR8 catalog, popular corridors, and freight rate calculator (`PricingEngineService`).
- Phone OTP authentication & strict RBAC isolation (Customer blocked from Transporter/Admin APIs with `403`).
- Full bidding -> bid revision -> award -> booking -> Razorpay HMAC order & verification -> invalid signature rejection -> truck/driver dispatch -> loading confirmation auto-LR -> hardware GPS ping -> live customer tracking -> POD upload -> Admin verification -> settlement disbursement -> signed webhook idempotency.

## 2. TypeScript, Lint & Production Builds
- **Admin Dashboard**:
  ```bash
  cd 03_admin_dashboard
  npm run lint
  npm run build
  ```
- **Customer + Transporter App**:
  ```bash
  cd 01_customer_transporter_app
  npm run typecheck
  npm run export:web
  ```
- **Driver App**:
  ```bash
  cd 02_driver_app
  npm run typecheck
  npm run export:web
  ```
