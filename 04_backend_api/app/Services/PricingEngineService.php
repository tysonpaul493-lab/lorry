<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\PricingRule;
use App\Models\SystemSetting;
use App\Models\VehicleType;

class PricingEngineService
{
    public function __construct(private GeospatialService $geospatial) {}

    public function calculateFreightQuote(array $input): array
    {
        $vehicleType = VehicleType::findOrFail($input['vehicle_type_id']);
        $route = $this->geospatial->calculateRouteMetrics(
            $input['origin_city'],
            $input['destination_city'],
            $input['origin_lat'] ?? null,
            $input['origin_lng'] ?? null,
            $input['destination_lat'] ?? null,
            $input['destination_lng'] ?? null,
        );

        $rule = PricingRule::where('vehicle_type_id', $vehicleType->id)
            ->where('is_active', true)
            ->where(function ($q) use ($route) {
                $q->where(function ($lane) use ($route) {
                    $lane->whereRaw('LOWER(origin_city) = ?', [mb_strtolower($route['origin_city'])])
                        ->whereRaw('LOWER(destination_city) = ?', [mb_strtolower($route['destination_city'])]);
                })->orWhere(function ($generic) {
                    $generic->whereNull('origin_city')->whereNull('destination_city');
                });
            })
            ->orderByRaw('CASE WHEN origin_city IS NOT NULL THEN 0 ELSE 1 END')
            ->first();

        $distanceKm = (float) $route['distance_km'];
        $baseRate = $rule ? (float) $rule->base_rate : (float) $vehicleType->minimum_charge;
        $perKm = $rule ? (float) $rule->per_km_rate : (float) $vehicleType->base_rate_per_km;
        $fuelPct = $rule ? (float) $rule->fuel_surcharge_percent : 0.0;
        $gstPct = $rule ? (float) $rule->gst_percent : (float) SystemSetting::getValue('gst_freight_percent', 12);

        $rawFreight = max($baseRate, ($distanceKm * $perKm) + ($baseRate * 0.15));
        $rawFreight = $rawFreight * (1 + ($fuelPct / 100));

        $isPartLoad = (bool) ($input['is_part_load'] ?? false);
        if ($isPartLoad) {
            $partMultiplier = $rule ? (float) $rule->part_load_multiplier : 0.55;
            $rawFreight *= $partMultiplier;
        }

        $isReturnLoad = (bool) ($input['is_return_load'] ?? false);
        if ($isReturnLoad) {
            $returnDiscount = $rule ? (float) $rule->return_load_discount_percent : 12.0;
            $rawFreight *= (1 - ($returnDiscount / 100));
        }

        $medianFreight = round($rawFreight / 50) * 50;
        $minMult = $rule ? (float) $rule->market_min_multiplier : 0.90;
        $maxMult = $rule ? (float) $rule->market_max_multiplier : 1.15;

        $marketMin = round(($medianFreight * $minMult) / 50) * 50;
        $marketMax = round(($medianFreight * $maxMult) / 50) * 50;
        $gstAmount = round($medianFreight * ($gstPct / 100), 2);
        $totalAmount = round($medianFreight + $gstAmount, 2);

        $advancePct = (int) SystemSetting::getValue('default_advance_percent', 90);
        $advanceAmount = round($totalAmount * ($advancePct / 100), 2);
        $balanceAmount = round($totalAmount - $advanceAmount, 2);

        $recentTrips = Booking::with('loadRecord')
            ->whereHas('loadRecord', function ($q) use ($route, $vehicleType) {
                $q->where('vehicle_type_id', $vehicleType->id)
                    ->whereRaw('LOWER(pickup_city) = ?', [mb_strtolower($route['origin_city'])])
                    ->whereRaw('LOWER(drop_city) = ?', [mb_strtolower($route['destination_city'])]);
            })
            ->latest('id')
            ->limit(5)
            ->get()
            ->map(fn (Booking $b) => [
                'booking_number' => $b->booking_number,
                'freight_amount' => $b->base_freight_amount,
                'date' => $b->created_at?->toDateString(),
            ])
            ->values()
            ->all();

        return [
            'vehicle_type' => [
                'id' => $vehicleType->id,
                'code' => $vehicleType->code,
                'name' => $vehicleType->name,
                'category' => $vehicleType->category,
                'dimensions' => sprintf('%s x %s x %s ft', $vehicleType->length_ft, $vehicleType->width_ft, $vehicleType->height_ft),
                'payload_range_tonnes' => sprintf('%s - %s MT', $vehicleType->payload_min_tonnes, $vehicleType->payload_max_tonnes),
            ],
            'route' => $route,
            'pricing' => [
                'currency' => 'INR',
                'median_freight' => $medianFreight,
                'market_range_min' => $marketMin,
                'market_range_max' => $marketMax,
                'per_km_effective' => $distanceKm > 0 ? round($medianFreight / $distanceKm, 2) : $perKm,
                'gst_percent' => $gstPct,
                'gst_amount' => $gstAmount,
                'total_payable' => $totalAmount,
                'advance_percentage' => $advancePct,
                'advance_amount' => $advanceAmount,
                'balance_amount' => $balanceAmount,
                'is_part_load' => $isPartLoad,
                'is_return_load' => $isReturnLoad,
            ],
            'past_lane_rates' => $recentTrips,
        ];
    }
}
