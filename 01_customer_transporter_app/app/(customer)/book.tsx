import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, LabeledInput, SectionTitle } from '@/components/UiKit';
import { useFreightCatalog } from '@/hooks/useFreightCatalog';
import { logisticsApi } from '@/services/logisticsApi';
import { createLoadSchema } from '@/utils/schemas';
import { formatINR } from '@/utils/formatters';
import type { FreightQuoteResult, LocationCandidate } from '@/types';
import type { z } from 'zod';

type BookForm = z.input<typeof createLoadSchema>;

export default function BookFreightScreen() {
  const params = useLocalSearchParams<{ origin?: string; dest?: string; vehicleTypeId?: string; isPartLoad?: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { vehicleTypes } = useFreightCatalog();
  const trucks = vehicleTypes.data ?? [];

  const [suggestions, setSuggestions] = useState<{ field: 'pickup_city' | 'drop_city'; items: LocationCandidate[] } | null>(null);
  const [quote, setQuote] = useState<FreightQuoteResult | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<BookForm>({
    resolver: zodResolver(createLoadSchema),
    defaultValues: {
      vehicle_type_id: Number(params.vehicleTypeId) || trucks[4]?.id || trucks[0]?.id || 1,
      booking_mode: params.isPartLoad === 'true' ? 'part_load' : 'bidding',
      pickup_city: params.origin || 'Bengaluru',
      pickup_address: '',
      drop_city: params.dest || 'Chennai',
      drop_address: '',
      cargo_type: 'FMCG & Packaged Goods',
      cargo_weight_tonnes: 15,
      pickup_scheduled_at: new Date(Date.now() + 86400000).toISOString(),
      is_part_load: params.isPartLoad === 'true',
      is_return_load_eligible: true,
    },
  });

  const watched = watch();

  const quoteMutation = useMutation({
    mutationFn: () =>
      logisticsApi.calculateFreight({
        origin_city: watched.pickup_city,
        destination_city: watched.drop_city,
        vehicle_type_id: Number(watched.vehicle_type_id),
        is_part_load: watched.is_part_load,
        is_return_load: watched.is_return_load_eligible,
      }),
    onSuccess: (res) => setQuote(res),
  });

  const submitMutation = useMutation({
    mutationFn: (values: BookForm) => logisticsApi.createCustomerLoad(values as unknown as Record<string, unknown>),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['customer'] });
      if (data.booking) {
        router.replace(`/(customer)/bookings/${data.booking.id}`);
      } else {
        router.replace(`/(customer)/loads/${data.load.id}`);
      }
    },
    onError: (err) => Alert.alert('Booking Error', String(err)),
  });

  const lookupCity = async (field: 'pickup_city' | 'drop_city', text: string) => {
    setValue(field, text);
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
    <ScrollView contentContainerStyle={styles.container}>
      <SectionTitle title="Create Freight Load / Instant Booking" subtitle="Choose Instant Market Rate or Competitive Reverse Bidding" />

      <Card style={{ marginBottom: Spacing.md }}>
        <Text style={styles.label}>Booking Mode</Text>
        <View style={styles.modeGrid}>
          {(
            [
              ['bidding', 'Reverse Bidding'],
              ['instant', 'Instant Book'],
              ['scheduled', 'Scheduled'],
              ['part_load', 'Part-Load'],
              ['bulk', 'Bulk Contract'],
            ] as const
          ).map(([mode, lbl]) => {
            const active = watched.booking_mode === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => {
                  setValue('booking_mode', mode);
                  if (mode === 'part_load') setValue('is_part_load', true);
                }}
                style={[styles.modePill, active && styles.modePillActive]}
              >
                <Text style={[styles.modeText, active && { color: Colors.white }]}>{lbl}</Text>
              </Pressable>
            );
          })}
        </View>

        <Controller
          control={control}
          name="pickup_city"
          render={({ field: { value } }) => (
            <LabeledInput
              label="Pickup City (Autocomplete)"
              value={value}
              onChangeText={(t) => lookupCity('pickup_city', t)}
              error={errors.pickup_city?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="pickup_address"
          render={({ field: { onChange, value } }) => (
            <LabeledInput
              label="Pickup Warehouse / Dock Address"
              value={value}
              onChangeText={onChange}
              placeholder="Plot 12, Industrial Estate"
              error={errors.pickup_address?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="drop_city"
          render={({ field: { value } }) => (
            <LabeledInput
              label="Destination City (Autocomplete)"
              value={value}
              onChangeText={(t) => lookupCity('drop_city', t)}
              error={errors.drop_city?.message}
            />
          )}
        />
        {suggestions && suggestions.items.length > 0 ? (
          <View style={styles.suggestionBox}>
            {suggestions.items.map((item, i) => (
              <Pressable
                key={i}
                style={styles.suggestionItem}
                onPress={() => {
                  setValue(suggestions.field, item.city);
                  setSuggestions(null);
                }}
              >
                <Text style={{ fontFamily: Fonts.medium, fontSize: 13 }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Controller
          control={control}
          name="drop_address"
          render={({ field: { onChange, value } }) => (
            <LabeledInput
              label="Destination Unloading Address"
              value={value}
              onChangeText={onChange}
              placeholder="Logistics Park Gate 4"
              error={errors.drop_address?.message}
            />
          )}
        />

        <Text style={styles.label}>Select Truck Type</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
          {trucks.map((vt) => {
            const selected = Number(watched.vehicle_type_id) === vt.id;
            return (
              <Pressable
                key={vt.id}
                onPress={() => setValue('vehicle_type_id', vt.id)}
                style={[styles.truckChip, selected && styles.truckChipActive]}
              >
                <Text style={[styles.truckTitle, selected && { color: Colors.white }]}>{vt.name}</Text>
                <Text style={[styles.truckSub, selected && { color: Colors.orange100 }]}>
                  {vt.payload_min_tonnes}-{vt.payload_max_tonnes} MT
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Controller
          control={control}
          name="cargo_type"
          render={({ field: { onChange, value } }) => (
            <LabeledInput label="Cargo Type" value={value} onChangeText={onChange} error={errors.cargo_type?.message} />
          )}
        />
        <Controller
          control={control}
          name="cargo_weight_tonnes"
          render={({ field: { onChange, value } }) => (
            <LabeledInput
              label="Cargo Weight (Tonnes)"
              value={String(value)}
              onChangeText={onChange}
              keyboardType="decimal-pad"
              error={errors.cargo_weight_tonnes?.message}
            />
          )}
        />

        <View style={styles.switchRow}>
          <Text style={{ fontFamily: Fonts.medium, fontSize: 13 }}>Allow Return-Load Matching</Text>
          <Switch
            value={watched.is_return_load_eligible}
            onValueChange={(v) => setValue('is_return_load_eligible', v)}
          />
        </View>

        <Button
          title="Estimate Market Freight"
          variant="outline"
          onPress={() => quoteMutation.mutate()}
          loading={quoteMutation.isPending}
          style={{ marginBottom: 12 }}
        />

        {quote ? (
          <View style={styles.quoteBox}>
            <Badge label={`${quote.route.distance_km} km • ${quote.route.estimated_transit_hours} hrs`} tone="navy" />
            <Text style={styles.quotePrice}>
              Market Median: {formatINR(quote.pricing.median_freight)} (+GST = {formatINR(quote.pricing.total_payable)})
            </Text>
            <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal700 }}>
              Band: {formatINR(quote.pricing.market_range_min)} – {formatINR(quote.pricing.market_range_max)}
            </Text>
          </View>
        ) : null}

        <Button
          title={watched.booking_mode === 'instant' ? 'Confirm Instant Booking' : 'Publish Load for Bids'}
          onPress={handleSubmit((vals) => submitMutation.mutate(vals))}
          loading={submitMutation.isPending}
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  label: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.charcoal700, marginBottom: 6 },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  modePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.surface,
  },
  modePillActive: { backgroundColor: Colors.navy900, borderColor: Colors.navy900 },
  modeText: { fontFamily: Fonts.semibold, fontSize: 12, color: Colors.charcoal700 },
  suggestionBox: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 8,
    marginBottom: 12,
  },
  suggestionItem: { padding: 10, borderBottomWidth: 1, borderBottomColor: Colors.surfaceMuted },
  truckChip: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.surface,
    marginRight: 8,
  },
  truckChipActive: { backgroundColor: Colors.navy900, borderColor: Colors.navy900 },
  truckTitle: { fontFamily: Fonts.semibold, fontSize: 12, color: Colors.navy900 },
  truckSub: { fontFamily: Fonts.regular, fontSize: 11, color: Colors.charcoal500 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  quoteBox: { backgroundColor: Colors.orange100, padding: 12, borderRadius: 10, marginBottom: 14 },
  quotePrice: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.navy900, marginTop: 6 },
});
