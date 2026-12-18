import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Colors, Fonts } from '@/constants/theme';

interface MapProps {
  pickupLat: number;
  pickupLng: number;
  dropLat: number;
  dropLng: number;
  currentLat?: number | null;
  currentLng?: number | null;
  trail?: Array<{ latitude: number; longitude: number }>;
  height?: number;
}

export function OsmTrackingMap({
  pickupLat,
  pickupLng,
  dropLat,
  dropLng,
  currentLat,
  currentLng,
  trail = [],
  height = 240,
}: MapProps) {
  const centerLat = currentLat ?? (pickupLat + dropLat) / 2;
  const centerLng = currentLng ?? (pickupLng + dropLng) / 2;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5.1.0/dist/maplibre-gl.css" />
  <script src="https://unpkg.com/maplibre-gl@5.1.0/dist/maplibre-gl.js"></script>
  <style>
    html, body, #map { margin:0; padding:0; width:100%; height:100%; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = new maplibregl.Map({
      container: 'map',
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap'
          }
        },
        layers: [{ id: 'osm', type: 'raster', source: 'osm' }]
      },
      center: [${centerLng}, ${centerLat}],
      zoom: 6
    });
    new maplibregl.Marker({ color: '#0B1E3B' }).setLngLat([${pickupLng}, ${pickupLat}]).addTo(map);
    new maplibregl.Marker({ color: '#10B981' }).setLngLat([${dropLng}, ${dropLat}]).addTo(map);
    ${
      currentLat != null && currentLng != null
        ? `new maplibregl.Marker({ color: '#FF6B00' }).setLngLat([${currentLng}, ${currentLat}]).addTo(map);`
        : ''
    }
    const coords = ${JSON.stringify(
      trail.length > 1
        ? trail.map((p) => [p.longitude, p.latitude])
        : [
            [pickupLng, pickupLat],
            [dropLng, dropLat],
          ]
    )};
    map.on('load', () => {
      map.addSource('route', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: coords } }
      });
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        paint: { 'line-color': '#FF6B00', 'line-width': 4 }
      });
      const bounds = coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
      map.fitBounds(bounds, { padding: 36 });
    });
  </script>
</body>
</html>`;

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, { height }]}>
        <iframe
          title="Live Route Map"
          srcDoc={html}
          style={{ width: '100%', height: '100%', border: 'none', borderRadius: 12 }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { height }]}>
      <WebView source={{ html }} style={{ flex: 1 }} />
      <View style={styles.caption}>
        <Text style={styles.captionText}>
          OpenStreetMap + MapLibre Live Corridor {currentLat != null ? `(${currentLat.toFixed(4)}, ${currentLng?.toFixed(4)})` : ''}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
  },
  caption: {
    backgroundColor: Colors.navy900,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  captionText: {
    color: Colors.white,
    fontFamily: Fonts.medium,
    fontSize: 11,
  },
});
