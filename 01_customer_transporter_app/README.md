# FR8Pulse Customer & Transporter App (`01_customer_transporter_app`)

Expo + React Native + TypeScript application hosting:
1. **Public FR8-Inspired Storefront**: Truck Booking Homepage, Route Search, Freight Rate Calculator, Truck Dimensions/Payload Catalogue, Popular Corridors, Benefits, LR/E-Way/POD Compliance Hub, Testimonials & FAQ.
2. **Customer Portal (`/customer`)**: Phone OTP + GST Business Onboarding, Instant & Competitive Bidding Load Booking, Quotation Comparison, Razorpay Advance/Balance Checkout, Live OSM Tracking, LR/E-Way/POD Documents, Invoices, Support & Ratings.
3. **Transporter Portal (`/transporter`)**: GST Fleet & Driver Onboarding, Vehicle/Driver Document Uploads, Filtered Load Marketplace (including Return-Load & Part-Load filters), Competitive Bidding & Revisions, Booking Acceptance, Truck/Driver Assignment, Earnings, Commission & Payout History.

## Commands
```bash
cp .env.example .env
npm install
npx expo start
```

## Checks & Export
```bash
npx tsc --noEmit
npx expo export --platform web
```
