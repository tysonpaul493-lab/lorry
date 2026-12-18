<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\FreightQuoteRequest;
use App\Models\CmsContent;
use App\Models\RouteCatalog;
use App\Models\VehicleType;
use App\Services\GeospatialService;
use App\Services\PricingEngineService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicCatalogController extends Controller
{
    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'FR8Pulse Logistics API',
            'version' => 'v1',
            'timestamp' => now()->toIso8601String(),
        ]);
    }

    public function vehicleTypes(): JsonResponse
    {
        $types = VehicleType::where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        return response()->json(['data' => $types]);
    }

    public function popularRoutes(PricingEngineService $pricing): JsonResponse
    {
        $routes = RouteCatalog::where('is_popular', true)->orderByDesc('historical_trips_count')->get();
        $defaultContainer = VehicleType::where('code', 'CONT_32FT_MXL')->first() ?? VehicleType::first();

        $enriched = $routes->map(function (RouteCatalog $route) use ($pricing, $defaultContainer) {
            $sampleQuote = null;
            if ($defaultContainer) {
                $sampleQuote = $pricing->calculateFreightQuote([
                    'origin_city' => $route->origin_city,
                    'destination_city' => $route->destination_city,
                    'vehicle_type_id' => $defaultContainer->id,
                ])['pricing'];
            }

            return [
                'id' => $route->id,
                'origin_city' => $route->origin_city,
                'origin_state' => $route->origin_state,
                'destination_city' => $route->destination_city,
                'destination_state' => $route->destination_state,
                'distance_km' => $route->distance_km,
                'estimated_transit_hours' => $route->estimated_transit_hours,
                'demand_level' => $route->demand_level,
                'historical_trips_count' => $route->historical_trips_count,
                'sample_32ft_mxl_pricing' => $sampleQuote,
            ];
        });

        return response()->json(['data' => $enriched]);
    }

    public function searchLocations(Request $request, GeospatialService $geospatial): JsonResponse
    {
        $q = (string) $request->query('q', '');

        return response()->json([
            'data' => $geospatial->searchLocations($q),
        ]);
    }

    public function calculateFreight(FreightQuoteRequest $request, PricingEngineService $pricing): JsonResponse
    {
        return response()->json([
            'data' => $pricing->calculateFreightQuote($request->validated()),
        ]);
    }

    public function cms(): JsonResponse
    {
        $items = CmsContent::where('is_published', true)
            ->orderBy('sort_order')
            ->get()
            ->groupBy('section_key');

        return response()->json([
            'data' => [
                'stats' => [
                    'daily_shipments' => '1,250+',
                    'verified_trucks' => '95,000+',
                    'national_routes' => '500+',
                    'branch_offices' => '40+',
                    'pod_centers' => '50+',
                ],
                'sections' => $items,
            ],
        ]);
    }
}
