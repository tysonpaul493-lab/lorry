import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, LabeledInput, SectionTitle } from '@/components/UiKit';
import { useReverbChannel } from '@/hooks/useReverbChannel';
import { logisticsApi } from '@/services/logisticsApi';
import { formatINR } from '@/utils/formatters';

export default function LoadMarketplaceScreen() {
  const qc = useQueryClient();
  const [originFilter, setOriginFilter] = useState('');
  const [dropFilter, setDropFilter] = useState('');
  const [returnOnly, setReturnOnly] = useState(false);
  const [partLoadOnly, setPartLoadOnly] = useState(false);
  const [bidAmounts, setBidAmounts] = useState<Record<number, string>>({});

  const marketQuery = useQuery({
    queryKey: ['transporter', 'marketplace', originFilter, dropFilter, returnOnly, partLoadOnly],
    queryFn: () =>
      logisticsApi.getMarketplaceLoads({
        origin_city: originFilter || undefined,
        drop_city: dropFilter || undefined,
        return_load_only: returnOnly || undefined,
        part_load_only: partLoadOnly || undefined,
      }),
    refetchInterval: 8000,
  });

  const onNewLoad = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['transporter', 'marketplace'] });
  }, [qc]);

  useReverbChannel('marketplace.loads', ['load.published', 'booking.request_created', 'booking.status_updated'], onNewLoad);

  const bidMutation = useMutation({
    mutationFn: ({ auctionId, amount }: { auctionId: number; amount: number }) =>
      logisticsApi.submitBid(auctionId, {
        amount,
        is_return_load_offer: returnOnly,
        notes: 'Verified GPS fleet ready for immediate placement',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transporter'] });
      Alert.alert('Quotation Submitted', 'Your bid is live on the shipper comparison board.');
    },
    onError: (err) => Alert.alert('Bid Error', String(err)),
  });

  const acceptInstantMutation = useMutation({
    mutationFn: (bookingId: number) => logisticsApi.acceptInstantBooking(bookingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transporter'] });
      Alert.alert('Booking Claimed', 'Assign truck and driver under the Trips tab.');
    },
    onError: (err) => Alert.alert('Claim Failed', String(err)),
  });

  const loads = marketQuery.data?.data ?? [];
  const instantBookings = marketQuery.data?.instant_bookings_available ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <SectionTitle title="Available Load Marketplace" subtitle="Filter corridors, return-loads & part-loads in real time" />

      <Card style={{ marginBottom: Spacing.md }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <LabeledInput label="Origin City" value={originFilter} onChangeText={setOriginFilter} placeholder="Bengaluru..." />
          </View>
          <View style={{ flex: 1 }}>
            <LabeledInput label="Destination" value={dropFilter} onChangeText={setDropFilter} placeholder="Chennai..." />
          </View>
        </View>
        <View style={styles.switchRow}>
          <View style={styles.switchItem}>
            <Switch value={returnOnly} onValueChange={setReturnOnly} />
            <Text style={styles.switchLabel}>Return-Load Match</Text>
          </View>
          <View style={styles.switchItem}>
            <Switch value={partLoadOnly} onValueChange={setPartLoadOnly} />
            <Text style={styles.switchLabel}>Part-Load Only</Text>
          </View>
        </View>
      </Card>

      {instantBookings.length > 0 ? (
        <View style={{ marginBottom: Spacing.lg }}>
          <SectionTitle title="Instant Bookings Ready to Claim" />
          {instantBookings.map((bk) => (
            <Card key={bk.id} style={{ marginBottom: 10, borderColor: Colors.orange500 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.route}>
                  {bk.load_record?.pickup_city} → {bk.load_record?.drop_city}
                </Text>
                <Badge label="Instant Book" tone="orange" />
              </View>
              <Text style={styles.meta}>
                {bk.booking_number} • {bk.load_record?.vehicle_type?.name} • {bk.load_record?.cargo_weight_tonnes} MT
              </Text>
              <View style={[styles.rowBetween, { marginTop: 10 }]}>
                <Text style={styles.price}>{formatINR(bk.base_freight_amount)}</Text>
                <Button
                  title="Accept Instant Trip"
                  style={{ height: 40 }}
                  loading={acceptInstantMutation.isPending}
                  onPress={() => acceptInstantMutation.mutate(bk.id)}
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      <SectionTitle title="Open Auctions & Bidding Loads" />
      {loads.map((ld) => (
        <Card key={ld.id} style={{ marginBottom: 12 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.route}>
              {ld.pickup_city} → {ld.drop_city}
            </Text>
            <Badge label={ld.is_part_load ? 'Part-Load' : ld.booking_mode} tone="navy" />
          </View>
          <Text style={styles.meta}>
            {ld.load_number} • {ld.vehicle_type?.name} • {ld.cargo_weight_tonnes} MT • {ld.distance_km} km
          </Text>
          <Text style={styles.meta}>
            Est. Market: {formatINR(ld.estimated_price)}
            {ld.auction?.lowest_bid_amount ? ` • Current Lowest: ${formatINR(ld.auction.lowest_bid_amount)}` : ''}
          </Text>

          {ld.auction ? (
            <View style={styles.bidRow}>
              <TextInput
                placeholder="Quote ₹"
                keyboardType="number-pad"
                value={bidAmounts[ld.auction.id] ?? String(Math.round(ld.estimated_price))}
                onChangeText={(t) => setBidAmounts((p) => ({ ...p, [ld.auction!.id]: t }))}
                style={styles.bidInput}
              />
              <Button
                title="Submit / Revise Bid"
                style={{ flex: 1, height: 42 }}
                loading={bidMutation.isPending}
                onPress={() =>
                  bidMutation.mutate({
                    auctionId: ld.auction!.id,
                    amount: Number(bidAmounts[ld.auction!.id] ?? ld.estimated_price),
                  })
                }
              />
            </View>
          ) : null}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },
  switchItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  switchLabel: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.charcoal700 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  route: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.navy900 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 4 },
  price: { fontFamily: Fonts.bold, fontSize: 17, color: Colors.orange600 },
  bidRow: { flexDirection: 'row', gap: 10, marginTop: 12, alignItems: 'center' },
  bidInput: {
    width: 115,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    paddingHorizontal: 10,
    fontFamily: Fonts.bold,
    backgroundColor: Colors.surface,
  },
});
