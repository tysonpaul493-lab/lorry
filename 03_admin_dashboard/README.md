# FR8Pulse Admin Operations Control Tower (`03_admin_dashboard`)

Independent React 19 + TypeScript + Vite administrative console serving the FR8Pulse Logistics Marketplace.

## Features
- **25 Dedicated Operations Pages**: Overview KPIs, Customers, Transporters, Drivers, Vehicles, Document Verification Queue, Loads, Bookings, Auctions, Live MapLibre + OpenStreetMap Fleet Tracking, Payments, Commissions, Settlements, Invoices, Refunds, Complaints & Disputes, Reviews, CMS Manager, Pricing Rules, Routes Catalog, Reports & CSV Exports, RBAC Roles & Permissions, Audit Logs, and System Settings.
- **Tech Stack**: React 19, TypeScript, Vite, React Router v7, TanStack Query v5, Recharts v3, MapLibre GL + OSM tiles, Tailwind CSS v4, Axios, Laravel Echo + Reverb WebSockets, `@fontsource/inter`.

## Setup & Commands
```bash
cp .env.example .env
npm install
npm run dev
```

## Production Build & Checks
```bash
npm run lint
npm run build
```
