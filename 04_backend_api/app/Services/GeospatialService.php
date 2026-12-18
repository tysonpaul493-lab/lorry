<?php

namespace App\Services;

use App\Models\RouteCatalog;
use Illuminate\Support\Facades\Http;

class GeospatialService
{
    private const INDIAN_HUBS = [
        ['city' => 'Bengaluru', 'state' => 'Karnataka', 'lat' => 12.9715987, 'lng' => 77.5945627, 'label' => 'Bengaluru, Karnataka'],
        ['city' => 'Chennai', 'state' => 'Tamil Nadu', 'lat' => 13.0826802, 'lng' => 80.2707184, 'label' => 'Chennai, Tamil Nadu'],
        ['city' => 'Mumbai', 'state' => 'Maharashtra', 'lat' => 19.0759837, 'lng' => 72.8776559, 'label' => 'Mumbai, Maharashtra'],
        ['city' => 'Delhi', 'state' => 'Delhi', 'lat' => 28.6139391, 'lng' => 77.2090212, 'label' => 'Delhi NCR, Delhi'],
        ['city' => 'Pune', 'state' => 'Maharashtra', 'lat' => 18.5204303, 'lng' => 73.8567437, 'label' => 'Pune, Maharashtra'],
        ['city' => 'Hyderabad', 'state' => 'Telangana', 'lat' => 17.3850440, 'lng' => 78.4866710, 'label' => 'Hyderabad, Telangana'],
        ['city' => 'Ahmedabad', 'state' => 'Gujarat', 'lat' => 23.0225050, 'lng' => 72.5713621, 'label' => 'Ahmedabad, Gujarat'],
        ['city' => 'Jaipur', 'state' => 'Rajasthan', 'lat' => 26.9124336, 'lng' => 75.7872709, 'label' => 'Jaipur, Rajasthan'],
        ['city' => 'Kolkata', 'state' => 'West Bengal', 'lat' => 22.5726460, 'lng' => 88.3638950, 'label' => 'Kolkata, West Bengal'],
        ['city' => 'Coimbatore', 'state' => 'Tamil Nadu', 'lat' => 11.0168445, 'lng' => 76.9558321, 'label' => 'Coimbatore, Tamil Nadu'],
        ['city' => 'Sri City', 'state' => 'Andhra Pradesh', 'lat' => 13.5535000, 'lng' => 80.0267000, 'label' => 'Sri City, Andhra Pradesh'],
        ['city' => 'Surat', 'state' => 'Gujarat', 'lat' => 21.1702401, 'lng' => 72.8310607, 'label' => 'Surat, Gujarat'],
        ['city' => 'Nagpur', 'state' => 'Maharashtra', 'lat' => 21.1458004, 'lng' => 79.0881546, 'label' => 'Nagpur, Maharashtra'],
        ['city' => 'Indore', 'state' => 'Madhya Pradesh', 'lat' => 22.7195687, 'lng' => 75.8577258, 'label' => 'Indore, Madhya Pradesh'],
        ['city' => 'Lucknow', 'state' => 'Uttar Pradesh', 'lat' => 26.8466937, 'lng' => 80.9461660, 'label' => 'Lucknow, Uttar Pradesh'],
        ['city' => 'Noida', 'state' => 'Uttar Pradesh', 'lat' => 28.5355161, 'lng' => 77.3910265, 'label' => 'Noida, Uttar Pradesh'],
    ];

    public function searchLocations(string $query): array
    {
        $needle = mb_strtolower(trim($query));
        $matches = collect(self::INDIAN_HUBS)
            ->filter(fn (array $hub) => $needle === '' || str_contains(mb_strtolower($hub['label']), $needle))
            ->values()
            ->all();

        if (count($matches) >= 3 || strlen($needle) < 3) {
            return $matches;
        }

        try {
            $response = Http::timeout(4)
                ->withHeaders(['User-Agent' => (string) config('services.osm.user_agent')])
                ->get(rtrim((string) config('services.osm.nominatim_url'), '/') . '/search', [
                    'q' => $query,
                    'format' => 'jsonv2',
                    'countrycodes' => 'in',
                    'addressdetails' => 1,
                    'limit' => 6,
                ]);

            if ($response->successful()) {
                $osmResults = collect($response->json())->map(function (array $row) {
                    $address = $row['address'] ?? [];
                    $city = $address['city'] ?? $address['town'] ?? $address['state_district'] ?? $row['name'] ?? 'Unknown';

                    return [
                        'city' => $city,
                        'state' => $address['state'] ?? 'India',
                        'lat' => (float) $row['lat'],
                        'lng' => (float) $row['lon'],
                        'label' => $row['display_name'] ?? $city,
                    ];
                })->all();

                return array_slice(array_merge($matches, $osmResults), 0, 8);
            }
        } catch (\Throwable) {
            // Fall back cleanly to local Indian logistics hub index
        }

        return $matches;
    }

    public function calculateRouteMetrics(
        string $originCity,
        string $destinationCity,
        ?float $originLat = null,
        ?float $originLng = null,
        ?float $destLat = null,
        ?float $destLng = null,
    ): array {
        $catalog = RouteCatalog::whereRaw('LOWER(origin_city) = ?', [mb_strtolower(trim($originCity))])
            ->whereRaw('LOWER(destination_city) = ?', [mb_strtolower(trim($destinationCity))])
            ->first();

        if ($catalog) {
            return [
                'origin_city' => $catalog->origin_city,
                'destination_city' => $catalog->destination_city,
                'origin_lat' => $catalog->origin_lat,
                'origin_lng' => $catalog->origin_lng,
                'destination_lat' => $catalog->destination_lat,
                'destination_lng' => $catalog->destination_lng,
                'distance_km' => $catalog->distance_km,
                'estimated_transit_hours' => $catalog->estimated_transit_hours,
                'historical_trips_count' => $catalog->historical_trips_count,
                'source' => 'routes_catalog',
            ];
        }

        $orig = $this->resolveCoordinates($originCity, $originLat, $originLng);
        $dest = $this->resolveCoordinates($destinationCity, $destLat, $destLng);

        try {
            $osrmBase = rtrim((string) config('services.osm.osrm_url'), '/');
            $url = sprintf(
                '%s/route/v1/driving/%s,%s;%s,%s?overview=false',
                $osrmBase,
                $orig['lng'],
                $orig['lat'],
                $dest['lng'],
                $dest['lat']
            );
            $res = Http::timeout(4)->get($url);
            if ($res->successful() && ! empty($res->json('routes.0'))) {
                $route = $res->json('routes.0');
                $km = round(((float) $route['distance']) / 1000, 1);
                $hours = max(2, (int) ceil($km / 42));

                return [
                    'origin_city' => $orig['city'],
                    'destination_city' => $dest['city'],
                    'origin_lat' => $orig['lat'],
                    'origin_lng' => $orig['lng'],
                    'destination_lat' => $dest['lat'],
                    'destination_lng' => $dest['lng'],
                    'distance_km' => $km,
                    'estimated_transit_hours' => $hours,
                    'historical_trips_count' => 120,
                    'source' => 'osrm',
                ];
            }
        } catch (\Throwable) {
            // Fall back to Haversine road factor (1.24x Indian highway winding factor)
        }

        $straightKm = $this->haversineKm($orig['lat'], $orig['lng'], $dest['lat'], $dest['lng']);
        $roadKm = max(40.0, round($straightKm * 1.24, 1));

        return [
            'origin_city' => $orig['city'],
            'destination_city' => $dest['city'],
            'origin_lat' => $orig['lat'],
            'origin_lng' => $orig['lng'],
            'destination_lat' => $dest['lat'],
            'destination_lng' => $dest['lng'],
            'distance_km' => $roadKm,
            'estimated_transit_hours' => max(2, (int) ceil($roadKm / 40)),
            'historical_trips_count' => 45,
            'source' => 'haversine_road_estimate',
        ];
    }

    public function resolveCoordinates(string $city, ?float $lat = null, ?float $lng = null): array
    {
        if ($lat !== null && $lng !== null) {
            return ['city' => $city, 'lat' => $lat, 'lng' => $lng];
        }

        $needle = mb_strtolower(trim($city));
        foreach (self::INDIAN_HUBS as $hub) {
            if (mb_strtolower($hub['city']) === $needle || str_contains(mb_strtolower($hub['label']), $needle)) {
                return ['city' => $hub['city'], 'lat' => $hub['lat'], 'lng' => $hub['lng']];
            }
        }

        return ['city' => $city, 'lat' => 21.1458, 'lng' => 79.0882];
    }

    public function haversineKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earthRadius = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 2 * $earthRadius * asin(min(1.0, sqrt($a)));
    }
}
