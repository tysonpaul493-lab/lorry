# FR8Pulse Design System & UI/UX Architecture

## 1. Visual Direction & Palette
Inspired by modern logistics marketplaces (`fr8.in`) and high-clarity enterprise dispatch UIs:
- **Primary Navy (`#0B1E3B`)**: Brand authority, navigation headers, primary dark surfaces, trust badges.
- **Safety Orange (`#FF6B00` / `#EA580C`)**: Instant booking CTAs, live route highlights, active bids, tracking pins.
- **Charcoal (`#18181B`, `#334155`, `#64748B`)**: High-legibility data tables, specifications, GST/LR numbers.
- **Crisp White & Slate Surface (`#FFFFFF`, `#F8FAFC`)**: Clean card elevation, calculator surfaces, mobile touch ergonomics.

## 2. Typography
- Primary Font: **Inter** (400 Regular, 500 Medium, 600 SemiBold, 700 Bold).
- Tabular figures (`tabular-nums`) for freight quotes (`₹24,500`), payload tonnage (`18 MT`), distance (`346 km`), and GST calculations.

## 3. Core User Flows & UX Principles
1. **Public Truck Booking & Rate Discovery (FR8-inspired)**:
   - Instant Origin/Destination route search with Indian industrial corridor autocomplete.
   - Live Freight Rate Calculator displaying median market rate, min-max market band, historical trips, and instant vs. bidding options.
   - Interactive Truck Catalogue comparing Closed Container (20ft, 22ft, 24ft, 32ft SXL, 32ft MXL) and Open Body (19ft, 10-Tyre, 12-Tyre, 14-Tyre, 16-Tyre) vehicles with dimensions and payload limits.
   - Transparent Compliance Hub covering instant digital Lorry Receipt (LR), GST E-Way Bill Part-A/Part-B sync, and digital Proof of Delivery (e-POD).
2. **Customer & Transporter Dual-Role App**:
   - Strict role isolation (`customer` vs `transporter` routes & guards).
   - Customer: Instant Book / Post Load for Competitive Bidding / Compare Quotations / Pay Advance via Razorpay / Track Live Map / Download LR & POD.
   - Transporter: GST-verified Fleet & Driver Onboarding / Load Marketplace with Return-Load & Part-Load filters / Submit & Revise Bids / Accept Bookings / Assign Driver & Truck / Earnings & Settlement Ledger.
3. **Driver Field App**:
   - High-contrast large tap targets (`>= 48px`) suited for cab mounting & sunlight.
   - Real hardware GPS foreground + authorized background tracking (`expo-location`) — zero simulated coordinates.
   - Stepwise trip execution: Accept Trip → En Route Pickup → Loading Confirmed (auto-triggers LR) → In Transit → Arrived Drop → Receiver Signature + POD Photo Upload → Delivered.
4. **Admin Control Tower**:
   - 25 operational pages with unified Navy/White/Orange sidebar, KPI telemetry cards, Recharts financial/lane charts, MapLibre + OSM live fleet tracking map, and CSV exports.
