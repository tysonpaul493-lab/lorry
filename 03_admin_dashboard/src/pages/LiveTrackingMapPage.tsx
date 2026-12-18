import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import maplibregl from 'maplibre-gl';
import { adminApi } from '../services/adminApi';
import { StatusPill } from '../components/DataTable';
import { formatDate } from '../utils/formatters';

export function LiveTrackingMapPage() {
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  const { data: trips = [], refetch } = useQuery({
    queryKey: ['admin', 'live-tracking'],
    queryFn: adminApi.getLiveTracking,
    refetchInterval: 15000,
  });

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const tileUrl =
      import.meta.env.VITE_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    mapRef.current = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: [tileUrl],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
      },
      center: [78.9629, 20.5937],
      zoom: 4.5,
    });

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = trips.map((t) => {
      const popup = new maplibregl.Popup({ offset: 20 }).setHTML(
        `<div style="font-family:Inter,sans-serif;font-size:12px">
          <strong>${t.booking_number}</strong><br/>
          ${t.vehicle_registration} (${t.driver_name})<br/>
          ${t.origin_city} → ${t.destination_city}<br/>
          Stage: ${t.current_stage}
        </div>`
      );
      return new maplibregl.Marker({ color: '#FF6B00' })
        .setLngLat([t.longitude, t.latitude])
        .setPopup(popup)
        .addTo(map);
    });
  }, [trips]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E3B]">Live Fleet Tracking Map</h1>
          <p className="text-sm text-slate-500">MapLibre + OpenStreetMap active highway vehicles ({trips.length} live)</p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-bold text-white"
        >
          Refresh Telemetry
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div ref={mapContainer} className="h-[540px] rounded-2xl border border-slate-200 bg-slate-200 lg:col-span-2" />

        <div className="max-h-[540px] space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#0B1E3B]">Active Dispatches</h2>
          {trips.length === 0 ? (
            <p className="text-sm text-slate-400">No active dispatches streaming right now.</p>
          ) : (
            trips.map((t) => (
              <div key={t.trip_assignment_id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#FF6B00]">{t.booking_number}</span>
                  <StatusPill status={t.current_stage} />
                </div>
                <div className="mt-1 text-sm font-bold text-[#0B1E3B]">
                  {t.origin_city} → {t.destination_city}
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  {t.vehicle_registration} • {t.driver_name} ({t.driver_phone})
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  Coords: {t.latitude.toFixed(4)}, {t.longitude.toFixed(4)} • Last ping: {formatDate(t.recorded_at)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
