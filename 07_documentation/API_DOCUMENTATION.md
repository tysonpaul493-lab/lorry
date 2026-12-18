# FR8Pulse REST API v1 Documentation

Base URL: `${APP_URL}/api/v1` (Local: `http://localhost:8000/api/v1`)
Authentication: `Authorization: Bearer <SanctumToken>`
OpenAPI 3.1 Contract: `06_shared_resources/api_contracts/openapi-v1.yaml`

## 1. Public FR8 Discovery Endpoints (No Auth)
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/public/health` | Service health check |
| GET | `/public/catalog/vehicle-types` | Container & open lorry catalog with dimensions & payload |
| GET | `/public/routes/popular` | Popular corridors with sample 32ft MXL market rates |
| GET | `/public/locations/search?q=...` | City autocomplete (Indian hub index + OSM Nominatim) |
| POST | `/public/freight-calculator` | Market median rate, min/max band, OSRM distance, GST, 90/10 split |
| GET | `/public/cms` | Benefits, LR/E-Way/POD guides, testimonials, FAQs |

## 2. Authentication & Onboarding
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/otp/request` | Send 6-digit SMS OTP (`customer`, `transporter`, `driver`) |
| POST | `/auth/otp/verify` | Verify OTP & issue Sanctum token + roles + permissions |
| POST | `/auth/admin/login` | Email/password Sanctum login for `admin`, `ops_manager`, `finance_admin` |
| POST | `/auth/register-business` | Submit GSTIN, PAN, legal name, address & settlement bank details |
| GET | `/auth/me` | Current user profile & RBAC permissions |

## 3. Customer Endpoints (`role:customer,admin`)
- `GET /customer/loads`, `POST /customer/loads` (modes: `instant`, `bidding`, `scheduled`, `bulk`, `part_load`)
- `GET /customer/loads/{load}`, `GET /customer/loads/{load}/bids`, `POST /customer/bids/{bid}/accept`
- `GET /customer/bookings`, `GET /customer/bookings/{booking}`, `GET /customer/bookings/{booking}/tracking`
- `POST /customer/bookings/{booking}/eway-bill`, `POST /customer/bookings/{booking}/reviews`
- `POST /customer/payments/razorpay/order`, `POST /customer/payments/razorpay/verify`
- `GET /customer/invoices`, `GET /customer/notifications`, `POST /customer/support-tickets`

## 4. Transporter Endpoints (`role:transporter,admin`)
- `GET/POST /transporter/vehicles`, `POST /transporter/vehicles/{vehicle}/documents`
- `GET/POST /transporter/drivers`, `POST /transporter/drivers/{driver}/documents`
- `GET /transporter/marketplace/loads` (filters: `origin_city`, `drop_city`, `return_load_only`, `part_load_only`)
- `POST /transporter/auctions/{auction}/bids`, `GET /transporter/bids`
- `GET /transporter/bookings`, `POST /transporter/bookings/{booking}/accept`, `POST /transporter/bookings/{booking}/assign`
- `GET /transporter/earnings`

## 5. Driver Endpoints (`role:driver,admin`)
- `GET /driver/profile`, `GET /driver/assignments`, `GET /driver/assignments/{assignment}`
- `POST /driver/assignments/{assignment}/accept`, `POST /driver/assignments/{assignment}/reject`
- `POST /driver/assignments/{assignment}/status` (`loading_confirmed` auto-issues LR)
- `POST /driver/assignments/{assignment}/tracking/start`, `POST /driver/assignments/{assignment}/gps`, `POST /driver/assignments/{assignment}/tracking/stop`
- `POST /driver/assignments/{assignment}/pod`, `POST /driver/emergency-sos`

## 6. Webhooks & Admin Control Tower
- `POST /webhooks/razorpay` (HMAC `X-Razorpay-Signature` verified)
- `/admin/*` endpoints for Overview KPIs, Entities, Verifications, Live Map, Finance/Settlements/Refunds, Disputes, CMS, Pricing, Routes, CSV Exports, RBAC, Audit Logs & Settings.
