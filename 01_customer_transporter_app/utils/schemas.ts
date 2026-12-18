import { z } from 'zod';

export const phoneOtpRequestSchema = z.object({
  phone: z.string().trim().min(10, 'Enter a valid 10-digit mobile number'),
  role_hint: z.enum(['customer', 'transporter']),
});

export const otpVerifySchema = z.object({
  phone: z.string().trim().min(10),
  otp: z.string().trim().length(6, 'OTP must be 6 digits'),
  role: z.enum(['customer', 'transporter']),
  name: z.string().trim().optional(),
});

export const registerBusinessSchema = z.object({
  role: z.enum(['customer', 'transporter']),
  legal_name: z.string().trim().min(2, 'Company legal name is required'),
  trade_name: z.string().trim().optional(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Enter a valid 15-character GSTIN'),
  business_type: z.enum([
    'manufacturer',
    'trader',
    'ecommerce',
    'fmcg',
    'fleet_owner',
    'broker_agency',
    'enterprise',
  ]),
  address_line1: z.string().trim().min(4, 'Business address is required'),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().trim().min(2, 'State is required'),
  pincode: z.string().trim().min(6, 'Valid 6-digit pincode required').max(10),
  bank_account_name: z.string().trim().optional(),
  bank_account_number: z.string().trim().optional(),
  bank_ifsc: z.string().trim().optional(),
  upi_id: z.string().trim().optional(),
});

export const createLoadSchema = z.object({
  vehicle_type_id: z.number().int().positive('Select a truck type'),
  booking_mode: z.enum(['instant', 'bidding', 'scheduled', 'bulk', 'part_load']),
  pickup_city: z.string().trim().min(2, 'Pickup city required'),
  pickup_address: z.string().trim().min(5, 'Pickup loading address required'),
  drop_city: z.string().trim().min(2, 'Destination city required'),
  drop_address: z.string().trim().min(5, 'Destination unloading address required'),
  cargo_type: z.string().trim().min(2, 'Specify cargo category'),
  cargo_weight_tonnes: z.coerce.number().min(0.2, 'Minimum 0.2 MT').max(50, 'Maximum 50 MT'),
  cargo_value: z.coerce.number().optional(),
  pickup_scheduled_at: z.string().min(8),
  is_part_load: z.boolean().default(false),
  is_return_load_eligible: z.boolean().default(true),
  target_budget: z.coerce.number().optional(),
  special_instructions: z.string().optional(),
});

export const submitBidSchema = z.object({
  amount: z.coerce.number().min(500, 'Minimum bid ₹500'),
  transit_hours_estimate: z.coerce.number().int().min(1).max(300).optional(),
  vehicle_id: z.number().int().positive().optional(),
  notes: z.string().max(500).optional(),
  is_return_load_offer: z.boolean().default(false),
});
