# FR8Pulse Shared Backend API (`04_backend_api`)

Laravel 12 (PHP 8.2+) REST API, Sanctum token authentication, Laravel Reverb real-time WebSockets, Queue worker, Scheduler, Razorpay financial ledger, OSRM/OpenStreetMap routing, and S3-compatible document storage.

## Served Applications
- `01_customer_transporter_app` (Expo)
- `02_driver_app` (Expo)
- `03_admin_dashboard` (React + Vite)

## Local Setup
```bash
cp .env.example .env
composer install
php artisan key:generate
php artisan storage:link
php artisan migrate --seed
php artisan serve --port=8000
```

## Real-Time, Queue & Scheduler
```bash
php artisan reverb:start --host=0.0.0.0 --port=8080
php artisan queue:work --tries=3
php artisan schedule:work
```

## Testing
```bash
php artisan test
```
