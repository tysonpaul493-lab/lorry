# FR8Pulse Installation Guide

## Prerequisites
- **PHP**: 8.2+ (`bcmath`, `curl`, `mbstring`, `openssl`, `pdo_mysql`, `pdo_sqlite`, `zip`, `xml`)
- **Composer**: 2.7+
- **Node.js**: 20+ / 22+ & npm 10+
- **MySQL**: 8.0+ (or Docker Desktop with `docker-compose.yml`)
- **Mobile**: Expo Go / Android Studio SDK (for native APK compilation) / Xcode (macOS for iOS builds)

## 1. Backend API (`04_backend_api`)
```bash
cd FR8_LOGISTICS_PLATFORM/04_backend_api
cp .env.example .env
composer install
php artisan key:generate
# Configure DB_CONNECTION=mysql, DB_HOST, DB_DATABASE, DB_USERNAME, DB_PASSWORD in .env
php artisan storage:link
php artisan migrate --seed
php artisan serve --port=8000
```
Run real-time Reverb WebSocket server & Queue worker in separate terminals:
```bash
php artisan reverb:start --host=0.0.0.0 --port=8080
php artisan queue:work --tries=3
php artisan schedule:work
```

## 2. Admin Dashboard (`03_admin_dashboard`)
```bash
cd FR8_LOGISTICS_PLATFORM/03_admin_dashboard
cp .env.example .env
npm install
npm run dev
```
Default seeded Admin login: `admin@fr8pulse.local` / `Admin@12345`

## 3. Customer + Transporter App (`01_customer_transporter_app`)
```bash
cd FR8_LOGISTICS_PLATFORM/01_customer_transporter_app
cp .env.example .env
npm install
npx expo start
```
Demo OTP accounts (`SMS_OTP_DRIVER=log` returns `dev_otp_preview` in local mode):
- Customer: `9876543210`
- Transporter: `9876500001`

## 4. Driver App (`02_driver_app`)
```bash
cd FR8_LOGISTICS_PLATFORM/02_driver_app
cp .env.example .env
npm install
npx expo start --port 8082
```
Demo Driver phone: `9876511111`
