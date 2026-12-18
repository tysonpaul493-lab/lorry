# FR8Pulse Driver Field Application (`02_driver_app`)

Dedicated independent Expo + React Native + TypeScript mobile app built exclusively for commercial drivers.

## Capabilities
- Driver Phone OTP Authentication
- Assigned Trip Acceptance / Rejection
- Native Turn-by-Turn Navigation Deep Links (Google Maps / Apple Maps)
- Foreground & Authorized Background Device GPS Telemetry (`expo-location` + `expo-task-manager`) — zero simulated coordinates
- Loading Confirmation (triggers automatic backend Lorry Receipt issuance)
- Shipment Milestone Updates (`en_route_pickup`, `arrived_pickup`, `loading_confirmed`, `in_transit`, `arrived_drop`)
- Digital Proof of Delivery (e-POD photo upload + touch receiver signature pad)
- Emergency Control Tower SOS Alert & Push Notifications (`expo-notifications`)

## Setup
```bash
cp .env.example .env
npm install
npx expo start --port 8082
```
