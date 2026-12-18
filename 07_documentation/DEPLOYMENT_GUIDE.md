# FR8Pulse Production Deployment Guide

## 1. Backend & Worker Deployment (`04_backend_api`)
1. Provision MySQL 8.0, Redis 7, and an S3-compatible bucket (AWS S3 / MinIO / Cloudflare R2).
2. Configure production `.env`:
   - `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://api.yourdomain.com`
   - `DB_CONNECTION=mysql` with least-privilege credentials
   - `FILESYSTEM_DISK=s3` with bucket & endpoint credentials
   - `BROADCAST_CONNECTION=reverb`, `QUEUE_CONNECTION=redis`
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `SMS_OTP_DRIVER=msg91` (or configured SMS gateway) & `FCM_SERVER_KEY`
3. Run optimizations & migrations:
   ```bash
   composer install --no-dev --optimize-autoloader
   php artisan migrate --force
   php artisan config:cache
   php artisan route:cache
   ```
4. Supervise `php artisan reverb:start`, `php artisan queue:work`, and `php artisan schedule:work` under Supervisor or systemd with TLS termination via Nginx/Caddy.
5. Register `https://api.yourdomain.com/api/v1/webhooks/razorpay` in Razorpay Dashboard (`payment.captured`, `payment.failed`).

## 2. Admin Dashboard (`03_admin_dashboard`)
```bash
VITE_API_URL=https://api.yourdomain.com/api/v1 npm run build
```
Deploy `03_admin_dashboard/dist/` to Vercel, Cloudflare Pages, or Nginx static hosting with SPA fallback to `index.html`.

## 3. Expo Mobile Builds (`01_customer_transporter_app` & `02_driver_app`)
Configure `EXPO_PUBLIC_API_URL=https://api.yourdomain.com/api/v1` and build signed Android APK / AAB & iOS IPA bundles via EAS Build or local Android Studio Gradle:
```bash
# EAS Cloud Builds (Android APK/AAB + iOS IPA)
npx eas build --platform android --profile production
npx eas build --platform ios --profile production

# Local Expo Web / Static Bundle
npx expo export --platform web
```
