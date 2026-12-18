import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { Badge, Button, Card, LabeledInput, SectionTitle } from '@/components/UiKit';
import { OsmTrackingMap } from '@/components/OsmTrackingMap';
import { useReverbChannel } from '@/hooks/useReverbChannel';
import { logisticsApi } from '@/services/logisticsApi';
import { formatDateTime, formatINR, formatStageLabel } from '@/utils/formatters';

export default function BookingTrackingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookingId = Number(id);
  const qc = useQueryClient();

  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [razorpayPayId, setRazorpayPayId] = useState('');
  const [razorpaySig, setRazorpaySig] = useState('');
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['customer', 'booking', bookingId],
    queryFn: () => logisticsApi.getCustomerBookingDetail(bookingId),
    refetchInterval: 8000,
  });

  const trackingQuery = useQuery({
    queryKey: ['customer', 'tracking', bookingId],
    queryFn: () => logisticsApi.getCustomerTracking(bookingId),
    refetchInterval: 8000,
  });

  const refreshBooking = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['customer', 'booking', bookingId] });
    qc.invalidateQueries({ queryKey: ['customer', 'tracking', bookingId] });
  }, [bookingId, qc]);

  useReverbChannel(`bookings.${bookingId}`, ['gps.updated', 'booking.status_updated', 'driver.assigned'], refreshBooking);

  const createOrderMutation = useMutation({
    mutationFn: (stage: 'advance' | 'balance') => logisticsApi.createRazorpayOrder(bookingId, stage),
    onSuccess: (order) => {
      setActiveOrderId(order.razorpay_order_id);
      Alert.alert(
        'Razorpay Order Created',
        `Order ${order.razorpay_order_id} for ${formatINR(order.amount)}. Complete Razorpay Checkout and submit gateway payment_id + signature for server verification.`
      );
    },
    onError: (err) => Alert.alert('Payment Order Error', String(err)),
  });

  const verifyMutation = useMutation({
    mutationFn: () =>
      logisticsApi.verifyRazorpayPayment({
        razorpay_order_id: activeOrderId ?? '',
        razorpay_payment_id: razorpayPayId,
        razorpay_signature: razorpaySig,
      }),
    onSuccess: () => {
      setActiveOrderId(null);
      refreshBooking();
      Alert.alert('Verified', 'Payment signature verified server-side and ledger updated.');
    },
    onError: (err) => Alert.alert('Verification Failed', String(err)),
  });

  const reviewMutation = useMutation({
    mutationFn: () => logisticsApi.submitReview(bookingId, { rating: Number(rating), comment }),
    onSuccess: () => Alert.alert('Thank You', 'Transporter rating submitted.'),
  });

  const bk = detailQuery.data;
  const track = trackingQuery.data;
  if (!bk) {
    return (
      <View style={{ padding: Spacing.lg }}>
        <Text>Loading shipment details...</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={{ backgroundColor: Colors.navy900, marginBottom: Spacing.md }}>
        <View style={styles.row}>
          <Text style={styles.bkNum}>{bk.booking_number}</Text>
          <Badge label={formatStageLabel(bk.status)} tone="orange" />
        </View>
        <Text style={styles.route}>
          {bk.load_record?.pickup_city} → {bk.load_record?.drop_city}
        </Text>
        <Text style={styles.sub}>
          Total: {formatINR(bk.total_amount)} • Paid: {formatINR(bk.paid_amount)} • {formatStageLabel(bk.payment_status)}
        </Text>
      </Card>

      {bk.load_record ? (
        <View style={{ marginBottom: Spacing.md }}>
          <OsmTrackingMap
            pickupLat={bk.load_record.pickup_lat}
            pickupLng={bk.load_record.pickup_lng}
            dropLat={bk.load_record.drop_lat}
            dropLng={bk.load_record.drop_lng}
            currentLat={track?.latest_location?.latitude}
            currentLng={track?.latest_location?.longitude}
            trail={track?.trail ?? []}
          />
        </View>
      ) : null}

      {bk.active_assignment ? (
        <Card style={{ marginBottom: Spacing.md }}>
          <SectionTitle title="Driver & Vehicle Telemetry" />
          <Text style={styles.txt}>
            Truck: {bk.active_assignment.vehicle?.registration_number} ({bk.active_assignment.vehicle?.make_model ?? 'Commercial FTL'})
          </Text>
          <Text style={styles.txt}>
            Driver: {bk.active_assignment.driver?.full_name} • {bk.active_assignment.driver?.phone}
          </Text>
          <Text style={styles.txt}>
            Stage: {formatStageLabel(bk.active_assignment.current_stage)} • ETA:{' '}
            {bk.active_assignment.eta_minutes ? `${bk.active_assignment.eta_minutes} mins` : 'Calculating'}
          </Text>
        </Card>
      ) : null}

      <Card style={{ marginBottom: Spacing.md }}>
        <SectionTitle title="Razorpay Freight Payments" subtitle="Server-verified HMAC order & balance settlement" />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {bk.payment_status === 'advance_pending' ? (
            <Button
              title={`Pay Advance (${formatINR(bk.advance_amount)})`}
              onPress={() => createOrderMutation.mutate('advance')}
              loading={createOrderMutation.isPending}
              style={{ flex: 1 }}
            />
          ) : null}
          {bk.payment_status === 'advance_paid' || bk.payment_status === 'partially_paid' ? (
            <Button
              title={`Pay Balance (${formatINR(bk.total_amount - bk.paid_amount)})`}
              variant="navy"
              onPress={() => createOrderMutation.mutate('balance')}
              loading={createOrderMutation.isPending}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>

        {activeOrderId ? (
          <View style={{ marginTop: 14 }}>
            <Text style={styles.txt}>Order ID: {activeOrderId}</Text>
            <LabeledInput label="Razorpay Payment ID" value={razorpayPayId} onChangeText={setRazorpayPayId} placeholder="pay_..." />
            <LabeledInput label="Razorpay HMAC Signature" value={razorpaySig} onChangeText={setRazorpaySig} placeholder="Hex signature from Razorpay SDK" />
            <Button title="Verify Payment Server-Side" onPress={() => verifyMutation.mutate()} loading={verifyMutation.isPending} />
          </View>
        ) : null}
      </Card>

      <Card style={{ marginBottom: Spacing.md }}>
        <SectionTitle title="Statutory Documents (LR, E-Way Bill & POD)" />
        <Text style={styles.txt}>
          Lorry Receipt (LR): {bk.lorry_receipt ? `${bk.lorry_receipt.lr_number} (Issued ${formatDateTime(bk.lorry_receipt.issued_at)})` : 'Auto-issued when driver confirms loading'}
        </Text>
        <Text style={styles.txt}>
          Proof of Delivery (e-POD): {bk.proof_of_delivery ? `Signed by ${bk.proof_of_delivery.receiver_name} (${bk.proof_of_delivery.verification_status})` : 'Pending delivery completion'}
        </Text>
      </Card>

      {bk.transporter ? (
        <Card style={{ marginBottom: Spacing.xl }}>
          <SectionTitle title="Rate Transporter Experience" />
          <LabeledInput label="Rating (1-5)" value={rating} onChangeText={setRating} keyboardType="number-pad" maxLength={1} />
          <LabeledInput label="Feedback Comment" value={comment} onChangeText={setComment} placeholder="On-time pickup & smooth POD" />
          <Button title="Submit Rating" variant="navy" onPress={() => reviewMutation.mutate()} loading={reviewMutation.isPending} />
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bkNum: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.orange400 },
  route: { fontFamily: Fonts.bold, fontSize: 20, color: Colors.white, marginTop: 6 },
  sub: { fontFamily: Fonts.regular, fontSize: 12, color: '#CBD5E1', marginTop: 4 },
  txt: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.charcoal700, marginBottom: 6 },
});
