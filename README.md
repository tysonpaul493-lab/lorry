# FR8Pulse — Complete FR8-Inspired Logistics & Truck Booking Marketplace

A production-ready, multi-application Full-Truck-Load (FTL) & modular freight marketplace inspired by [fr8.in](https://www.fr8.in/), powered by a unified **Laravel 11 / PHP 8.2 + MySQL 8 + Laravel Reverb** backend serving three independent frontend applications.

## Repository Structure

| Folder | Application / Module | Primary Stack |
|---|---|---|
| `01_customer_transporter_app/` | Customer Booking, Public Freight Portal & Transporter Fleet Marketplace | React Native, Expo, Expo Router, TypeScript, React Query, Zustand, React Hook Form, Zod |
| `02_driver_app/` | Dedicated Field Driver Trip & Live GPS App | React Native, Expo, Expo Router, TypeScript, Expo Location, Expo Notifications |
| `03_admin_dashboard/` | Operations, Fleet, Financials, CMS & RBAC Control Tower | React 18, TypeScript, Vite, React Router, TanStack Query, Recharts, MapLibre GL |
| `04_backend_api/` | Shared REST API (`/api/v1`), Sanctum Auth, Reverb WebSockets, Queue & Scheduler | Laravel, PHP 8.2, MySQL 8, Sanctum, Reverb, Razorpay, OSRM, OSM, S3 |
| `05_database/` | Canonical MySQL 8 Schema DDL, Seed SQL, ERD Diagrams & Schema Docs | MySQL 8 |
| `06_shared_resources/` | Brand Assets, Owned Truck Images, Icons, Design Tokens & OpenAPI Contracts | JSON, YAML, SVG, PNG |
| `07_documentation/` | Architecture, DB Design, API Reference, Install, Deploy, Test & Status Guides | Markdown |

## Quick Start Overview

### Option A: Docker Compose (MySQL 8, Redis, MinIO S3, Backend API, Reverb, Queue, Admin)
```bash
docker compose up -d --build
docker compose exec backend_api php artisan migrate --seed
```

### Option B: Local Independent Development
1. **Backend API (`04_backend_api`)**:
   ```bash
   cd 04_backend_api
   cp .env.example .env
   composer install
   php artisan key:generate
   php artisan migrate --seed
   php artisan serve --port=8000
   # In separate terminals:
   php artisan reverb:start --port=8080
   php artisan queue:work
   ```
2. **Admin Dashboard (`03_admin_dashboard`)**:
   ```bash
   cd 03_admin_dashboard
   cp .env.example .env
   npm install
   npm run dev
   ```
3. **Customer + Transporter App (`01_customer_transporter_app`)**:
   ```bash
   cd 01_customer_transporter_app
   cp .env.example .env
   npm install
   npx expo start
   ```
4. **Driver App (`02_driver_app`)**:
   ```bash
   cd 02_driver_app
   cp .env.example .env
   npm install
   npx expo start --port 8082
   ```

See `07_documentation/INSTALLATION_GUIDE.md` and `07_documentation/IMPLEMENTATION_STATUS.md` for detailed setup, credentials, environment variables, and verification results.
