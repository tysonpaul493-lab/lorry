import React, { useCallback } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Colors, Fonts } from '@/constants/theme';
import { useDriverRequestsFeed } from '@/hooks/useDriverAssignments';
import { useDriverReverb } from '@/hooks/useDriverReverb';
import { driverApi } from '@/services/driverApi';
import { useDriverAuthStore } from '@/store/driverAuthStore';
import { formatStage } from '@/utils/formatters';

export default function DriverActiveTripsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const user = useDriverAuthStore((s) => s.user);
  const driverId = user?.driver?.id;

  const { data, isLoading, refetch } = useDriverRequestsFeed();

  const refreshFeed = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['driver'] });
  }, [qc]);

  useDriverReverb('drivers.requests', ['booking.request_created', 'booking.status_updated', 'driver.assigned'], refreshFeed);
  useDriverReverb(driverId ? `drivers.${driverId}` : null, ['driver.assigned'], refreshFeed);

  const acceptAssignedMutation = useMutation({
    mutationFn: (assignmentId: number) => driverApi.acceptTrip(assignmentId),
    onSuccess: (_res, assignmentId) => {
      refreshFeed();
      router.push(`/(driver)/trip/${assignmentId}`);
    },
    onError: (err) => Alert.alert('Accept Failed', String(err)),
  });

  const claimRequestMutation = useMutation({
    mutationFn: (bookingId: number) => driverApi.claimBookingRequest(bookingId),
    onSuccess: (assignment) => {
      refreshFeed();
      Alert.alert('Booking Accepted', 'Trip assigned to your truck. Proceed to pickup.');
      router.push(`/(driver)/trip/${assignment.id}`);
    },
    onError: (err) => Alert.alert('Unable to Claim Booking', String(err)),
  });

  const assignedTrips = (data?.assigned_trips ?? []).filter((t) => !['delivered', 'cancelled'].includes(t.current_stage));
  const incomingBookings = data?.incoming_booking_requests ?? [];
  const openLoads = data?.open_load_requests ?? [];
  const updates = data?.recent_updates ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.liveBanner}>
        <View style={styles.liveDot} />
        <Text style={styles.liveText}>Live API & Reverb Dispatch Sync Active</Text>
        <Pressable onPress={() => refetch()}>
          <Text style={styles.refresh}>Sync Now</Text>
        </Pressable>
      </View>

      <Text style={styles.heading}>My Assigned Trips ({assignedTrips.length})</Text>
      {isLoading ? <Text style={styles.muted}>Syncing dispatch board...</Text> : null}

      {assignedTrips.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.muted}>No directly assigned trips yet. Check incoming customer booking requests below.</Text>
        </View>
      ) : (
        assignedTrips.map((trip) => (
          <View key={trip.id} style={styles.card}>
            <Pressable onPress={() => router.push(`/(driver)/trip/${trip.id}`)}>
              <View style={styles.rowBetween}>
                <Text style={styles.bk}>{trip.booking?.booking_number}</Text>
                <Text style={styles.stageBadge}>{formatStage(trip.current_stage)}</Text>
              </View>
              <Text style={styles.route}>
                {trip.booking?.load_record?.pickup_city} → {trip.booking?.load_record?.drop_city}
              </Text>
              <Text style={styles.meta}>
                Truck: {trip.vehicle?.registration_number} • Cargo: {trip.booking?.load_record?.cargo_type} ({trip.booking?.load_record?.cargo_weight_tonnes} MT)
              </Text>
              <Text style={styles.customer}>Shipper: {trip.booking?.customer?.company_name}</Text>
            </Pressable>
            {trip.driver_acceptance_status === 'pending' ? (
              <Pressable
                style={[styles.claimBtn, { marginTop: 10 }]}
                onPress={() => acceptAssignedMutation.mutate(trip.id)}
              >
                <Text style={styles.claimBtnText}>Accept Trip & Start Pickup</Text>
              </Pressable>
            ) : (
              <Pressable
                style={[styles.openBtn, { marginTop: 10 }]}
                onPress={() => router.push(`/(driver)/trip/${trip.id}`)}
              >
                <Text style={styles.openBtnText}>Open Trip Controls</Text>
              </Pressable>
            )}
          </View>
        ))
      )}

      <Text style={[styles.heading, { marginTop: 12 }]}>
        Incoming Customer Booking Requests ({incomingBookings.length})
      </Text>
      {incomingBookings.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.muted}>No new customer booking requests waiting right now.</Text>
        </View>
      ) : (
        incomingBookings.map((bk) => (
          <View key={bk.id} style={[styles.card, { borderColor: Colors.orange500, borderWidth: 1.5 }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.bk}>{bk.booking_number} • {bk.booking_type.toUpperCase()}</Text>
              <Text style={styles.newPill}>NEW BOOKING</Text>
            </View>
            <Text style={styles.route}>
              {bk.load_record?.pickup_city} → {bk.load_record?.drop_city}
            </Text>
            <Text style={styles.meta}>
              {bk.load_record?.vehicle_type?.name} • {bk.load_record?.cargo_weight_tonnes} MT • {bk.load_record?.distance_km} km
            </Text>
            <Text style={styles.customer}>
              Customer: {bk.customer?.company_name} • Freight: ₹{Math.round(bk.base_freight_amount).toLocaleString('en-IN')}
            </Text>
            <Pressable
              style={[styles.claimBtn, { marginTop: 10 }]}
              onPress={() => claimRequestMutation.mutate(bk.id)}
              disabled={claimRequestMutation.isPending}
            >
              <Text style={styles.claimBtnText}>
                {claimRequestMutation.isPending ? 'Claiming...' : 'Accept Booking Request'}
              </Text>
            </Pressable>
          </View>
        ))
      )}

      <Text style={[styles.heading, { marginTop: 12 }]}>
        Open Customer Load Requests ({openLoads.length})
      </Text>
      {openLoads.map((ld) => (
        <View key={ld.id} style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.bk}>{ld.load_number}</Text>
            <Text style={styles.stageBadge}>{ld.booking_mode.toUpperCase()}</Text>
          </View>
          <Text style={styles.route}>
            {ld.pickup_city} → {ld.drop_city}
          </Text>
          <Text style={styles.meta}>
            {ld.vehicle_type?.name} • {ld.cargo_weight_tonnes} MT • Est. ₹{Math.round(ld.estimated_price).toLocaleString('en-IN')}
          </Text>
          <Text style={styles.customer}>Customer: {ld.customer?.company_name}</Text>
        </View>
      ))}

      {updates.length > 0 ? (
        <>
          <Text style={[styles.heading, { marginTop: 12 }]}>Recent Live Updates</Text>
          {updates.slice(0, 5).map((u) => (
            <View key={u.id} style={styles.updateRow}>
              <Text style={styles.updateTitle}>{u.title}</Text>
              <Text style={styles.meta}>{u.body}</Text>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: Colors.surface, flexGrow: 1 },
  liveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.navy900,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 14,
    gap: 8,
  },
  liveDot: { width: 8, height: 8, borderRadius: 99, backgroundColor: Colors.success },
  liveText: { flex: 1, fontFamily: Fonts.semibold, fontSize: 12, color: Colors.white },
  heading: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.navy900, marginBottom: 10 },
  refresh: { fontFamily: Fonts.bold, fontSize: 12, color: Colors.orange500 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 12,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bk: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.orange600 },
  stageBadge: {
    backgroundColor: Colors.navy100,
    color: Colors.navy900,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontFamily: Fonts.semibold,
    fontSize: 11,
  },
  newPill: {
    backgroundColor: Colors.orange100,
    color: Colors.orange600,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontFamily: Fonts.bold,
    fontSize: 11,
  },
  route: { fontFamily: Fonts.bold, fontSize: 17, color: Colors.navy900, marginTop: 8 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 4 },
  customer: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.charcoal700, marginTop: 6 },
  muted: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.charcoal500 },
  claimBtn: {
    backgroundColor: Colors.orange500,
    borderRadius: 10,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimBtnText: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.white },
  openBtn: {
    backgroundColor: Colors.navy900,
    borderRadius: 10,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openBtnText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.white },
  updateRow: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    marginBottom: 8,
  },
  updateTitle: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.navy900 },
});
