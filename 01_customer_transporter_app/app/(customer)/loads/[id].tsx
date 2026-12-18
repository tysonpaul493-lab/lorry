import React, { useCallback } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, SectionTitle } from '@/components/UiKit';
import { useReverbChannel } from '@/hooks/useReverbChannel';
import { logisticsApi } from '@/services/logisticsApi';
import { formatINR } from '@/utils/formatters';

export default function LoadBidsComparisonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const loadId = Number(id);
  const router = useRouter();
  const qc = useQueryClient();

  const loadQuery = useQuery({
    queryKey: ['customer', 'load', loadId],
    queryFn: () => logisticsApi.getCustomerLoadDetail(loadId),
  });

  const bidsQuery = useQuery({
    queryKey: ['customer', 'load-bids', loadId],
    queryFn: () => logisticsApi.getLoadBids(loadId),
  });

  const onBidEvent = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['customer', 'load-bids', loadId] });
    qc.invalidateQueries({ queryKey: ['customer', 'load', loadId] });
  }, [loadId, qc]);

  useReverbChannel(
    loadQuery.data?.auction?.id ? `auctions.${loadQuery.data.auction.id}` : null,
    'bid.placed',
    onBidEvent
  );

  const acceptMutation = useMutation({
    mutationFn: (bidId: number) => logisticsApi.acceptBid(bidId),
    onSuccess: (booking) => {
      qc.invalidateQueries({ queryKey: ['customer'] });
      router.replace(`/(customer)/bookings/${booking.id}`);
    },
    onError: (err) => Alert.alert('Award Failed', String(err)),
  });

  const load = loadQuery.data;
  const bids = bidsQuery.data ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {load ? (
        <Card style={{ backgroundColor: Colors.navy900, marginBottom: Spacing.lg }}>
          <Badge label={`Auction ${load.auction?.status ?? load.status}`} tone="orange" />
          <Text style={styles.title}>
            {load.pickup_city} → {load.drop_city}
          </Text>
          <Text style={styles.sub}>
            {load.load_number} • {load.vehicle_type?.name} • {load.cargo_weight_tonnes} MT
          </Text>
        </Card>
      ) : null}

      <SectionTitle title="Competitive Quotations" subtitle="Sorted lowest to highest • Real-time updates via Reverb" />
      {bids.length === 0 ? (
        <Card>
          <Text style={{ fontFamily: Fonts.regular, color: Colors.charcoal500 }}>
            Waiting for verified transporters to quote on this lane.
          </Text>
        </Card>
      ) : (
        bids.map((b, idx) => (
          <Card key={b.id} style={{ marginBottom: 12 }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.transName}>{b.transporter?.company_name ?? `Fleet #${b.transporter_id}`}</Text>
                <Text style={styles.meta}>
                  Rating: ★ {b.transporter?.rating_avg ?? 5} • Revisions: {b.revision_count}
                  {b.transit_hours_estimate ? ` • Est. ${b.transit_hours_estimate} hrs` : ''}
                </Text>
                {b.notes ? <Text style={styles.notes}>{b.notes}</Text> : null}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                {idx === 0 ? <Badge label="Lowest Bid" tone="success" /> : null}
                <Text style={styles.amount}>{formatINR(b.amount)}</Text>
              </View>
            </View>
            {b.status !== 'rejected' && b.status !== 'accepted' ? (
              <Button
                title="Accept Quotation & Confirm Booking"
                style={{ marginTop: 12 }}
                loading={acceptMutation.isPending}
                onPress={() => acceptMutation.mutate(b.id)}
              />
            ) : (
              <Badge label={b.status} tone={b.status === 'accepted' ? 'success' : 'neutral'} />
            )}
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  title: { fontFamily: Fonts.bold, fontSize: 20, color: Colors.white, marginTop: 8 },
  sub: { fontFamily: Fonts.regular, fontSize: 12, color: '#CBD5E1', marginTop: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  transName: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.navy900 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 3 },
  notes: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal700, marginTop: 6 },
  amount: { fontFamily: Fonts.bold, fontSize: 20, color: Colors.orange600, marginTop: 4 },
});
