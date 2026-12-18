import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Fonts } from '@/constants/theme';
import { Badge, Button, Card } from '@/components/UiKit';
import { logisticsApi } from '@/services/logisticsApi';
import type { FreightQuoteResult, LocationCandidate, VehicleType } from '@/types';
import { formatINR } from '@/utils/formatters';

export function FreightCalculatorCard({
  vehicleTypes,
  onBookQuote,
}: {
  vehicleTypes: VehicleType[];
  onBookQuote?: (origin: string, destination: string, vehicleTypeId: number, isPartLoad: boolean) => void;
}) {
  const [origin, setOrigin] = useState('Bengaluru');
  const [destination, setDestination] = useState('Chennai');
  const [selectedVehicleId, setSelectedVehicleId] = useState<number>(vehicleTypes[4]?.id ?? vehicleTypes[0]?.id ?? 1);
  const [isReturnLoad, setIsReturnLoad] = useState(false);
  const [isPartLoad, setIsPartLoad] = useState(false);
  const [suggestions, setSuggestions] = useState<{ field: 'origin' | 'dest'; items: LocationCandidate[] } | null>(null);
  const [quote, setQuote] = useState<FreightQuoteResult | null>(null);

  const calcMutation = useMutation({
    mutationFn: () =>
      logisticsApi.calculateFreight({
        origin_city: origin,
        destination_city: destination,
        vehicle_type_id: selectedVehicleId,
        is_part_load: isPartLoad,
        is_return_load: isReturnLoad,
      }),
    onSuccess: (data) => setQuote(data),
  });

  const handleAutocomplete = async (field: 'origin' | 'dest', text: string) => {
    if (field === 'origin') setOrigin(text);
    else setDestination(text);
    if (text.trim().length >= 2) {
      try {
        const items = await logisticsApi.searchLocations(text);
        setSuggestions({ field, items: items.slice(0, 4) });
      } catch {
        setSuggestions(null);
      }
    } else {
      setSuggestions(null);
    }
  };

  return (
    <Card style={styles.container}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>FR8 Freight Rate Calculator</Text>
          <Text style={styles.subtitle}>Live lane benchmarks & OSRM distance estimation</Text>
        </View>
        <Badge label="Zero Hidden Fees" tone="orange" />
      </View>

      <View style={styles.inputRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Pickup City</Text>
          <TextInput
            value={origin}
            onChangeText={(t) => handleAutocomplete('origin', t)}
            placeholder="e.g. Bengaluru"
            style={styles.input}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Drop City</Text>
          <TextInput
            value={destination}
            onChangeText={(t) => handleAutocomplete('dest', t)}
            placeholder="e.g. Chennai"
            style={styles.input}
          />
        </View>
      </View>

      {suggestions && suggestions.items.length > 0 ? (
        <View style={styles.suggestionBox}>
          {suggestions.items.map((item, idx) => (
            <Pressable
              key={`${item.city}-${idx}`}
              style={styles.suggestionItem}
              onPress={() => {
                if (suggestions.field === 'origin') setOrigin(item.city);
                else setDestination(item.city);
                setSuggestions(null);
              }}
            >
              <Ionicons name="location-outline" size={14} color={Colors.orange500} />
              <Text style={styles.suggestionText}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Text style={[styles.label, { marginTop: 10 }]}>Select Truck Configuration</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        {vehicleTypes.map((vt) => {
          const active = vt.id === selectedVehicleId;
          return (
            <Pressable
              key={vt.id}
              onPress={() => setSelectedVehicleId(vt.id)}
              style={[styles.truckChip, active && styles.truckChipActive]}
            >
              <Text style={[styles.truckChipTitle, active && { color: Colors.white }]}>{vt.name}</Text>
              <Text style={[styles.truckChipMeta, active && { color: Colors.orange100 }]}>
                {vt.payload_min_tonnes}-{vt.payload_max_tonnes} MT
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.toggleRow}>
        <View style={styles.toggleItem}>
          <Switch
            value={isReturnLoad}
            onValueChange={setIsReturnLoad}
            trackColor={{ true: Colors.orange500, false: Colors.borderStrong }}
          />
          <Text style={styles.toggleLabel}>Return-Load Match (-12%)</Text>
        </View>
        <View style={styles.toggleItem}>
          <Switch
            value={isPartLoad}
            onValueChange={setIsPartLoad}
            trackColor={{ true: Colors.navy900, false: Colors.borderStrong }}
          />
          <Text style={styles.toggleLabel}>Part-Load Shared</Text>
        </View>
      </View>

      <Button
        title="Check Live Freight Rate"
        onPress={() => calcMutation.mutate()}
        loading={calcMutation.isPending}
      />

      {calcMutation.isError ? (
        <Text style={{ color: Colors.danger, fontSize: 12, marginTop: 8 }}>
          Unable to calculate quote right now. Check API connection.
        </Text>
      ) : null}

      {quote ? (
        <View style={styles.resultBox}>
          <View style={styles.resultHeader}>
            <View>
              <Text style={styles.resultRoute}>
                {quote.route.origin_city} → {quote.route.destination_city} ({quote.route.distance_km} km)
              </Text>
              <Text style={styles.resultMeta}>
                Est. Transit: {quote.route.estimated_transit_hours} hrs • {quote.vehicle_type.dimensions}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.resultPrice}>{formatINR(quote.pricing.median_freight)}</Text>
              <Text style={styles.resultGst}>+{quote.pricing.gst_percent}% GST = {formatINR(quote.pricing.total_payable)}</Text>
            </View>
          </View>
          <View style={styles.bandRow}>
            <Text style={styles.bandText}>
              Market Range: {formatINR(quote.pricing.market_range_min)} – {formatINR(quote.pricing.market_range_max)}
            </Text>
            <Text style={styles.bandText}>
              Advance (90%): {formatINR(quote.pricing.advance_amount)}
            </Text>
          </View>
          {onBookQuote ? (
            <Button
              title="Book Truck / Request Competitive Bids"
              variant="navy"
              style={{ marginTop: 12 }}
              onPress={() => onBookQuote(quote.route.origin_city, quote.route.destination_city, selectedVehicleId, isPartLoad)}
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { borderWidth: 1.5, borderColor: Colors.navy100 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, gap: 8 },
  title: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.navy900 },
  subtitle: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 2 },
  inputRow: { flexDirection: 'row', gap: 10 },
  label: { fontFamily: Fonts.semibold, fontSize: 12, color: Colors.charcoal700, marginBottom: 4 },
  input: {
    height: 44,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    paddingHorizontal: 12,
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: Colors.charcoal900,
  },
  suggestionBox: {
    backgroundColor: Colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    marginTop: 6,
    overflow: 'hidden',
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceMuted,
  },
  suggestionText: { fontFamily: Fonts.medium, fontSize: 13, color: Colors.charcoal900 },
  truckChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.surface,
    marginRight: 8,
  },
  truckChipActive: { backgroundColor: Colors.navy900, borderColor: Colors.navy900 },
  truckChipTitle: { fontFamily: Fonts.semibold, fontSize: 12, color: Colors.navy900 },
  truckChipMeta: { fontFamily: Fonts.regular, fontSize: 11, color: Colors.charcoal500, marginTop: 2 },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 8 },
  toggleItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toggleLabel: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.charcoal700 },
  resultBox: { marginTop: 14, backgroundColor: Colors.navy100, borderRadius: 12, padding: 14 },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  resultRoute: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.navy900 },
  resultMeta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal700, marginTop: 2 },
  resultPrice: { fontFamily: Fonts.bold, fontSize: 22, color: Colors.orange600 },
  resultGst: { fontFamily: Fonts.medium, fontSize: 11, color: Colors.charcoal700 },
  bandRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#CBD5E1',
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  bandText: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.navy900 },
});
