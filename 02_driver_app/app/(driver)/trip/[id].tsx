import React, { useCallback, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import type * as Location from 'expo-location';
import { Colors, Fonts } from '@/constants/theme';
import { SignaturePad } from '@/components/SignaturePad';
import { useDriverReverb } from '@/hooks/useDriverReverb';
import { driverApi } from '@/services/driverApi';
import {
  getCurrentHardwareLocation,
  startLiveTripTracking,
  stopLiveTripTracking,
} from '@/services/locationTrackingService';
import { formatStage } from '@/utils/formatters';

export default function DriverTripExecutionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const assignmentId = Number(id);
  const qc = useQueryClient();

  const [trackingActive, setTrackingActive] = useState(false);
  const [trackingMode, setTrackingMode] = useState<string | null>(null);
  const [lastCoords, setLastCoords] = useState<Location.LocationObject | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [podPhotoUri, setPodPhotoUri] = useState<string | undefined>(undefined);
  const [signatureBase64, setSignatureBase64] = useState('');
  const [damageReported, setDamageReported] = useState(false);
  const [remarks, setRemarks] = useState('');

  const tripQuery = useQuery({
    queryKey: ['driver', 'assignment', assignmentId],
    queryFn: () => driverApi.getAssignment(assignmentId),
    refetchInterval: 8000,
  });

  const refreshTrip = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['driver', 'assignment', assignmentId] });
  }, [assignmentId, qc]);

  useDriverReverb(
    tripQuery.data?.booking_id ? `bookings.${tripQuery.data.booking_id}` : null,
    ['booking.status_updated', 'driver.assigned'],
    refreshTrip
  );

  const acceptMutation = useMutation({
    mutationFn: () => driverApi.acceptTrip(assignmentId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['driver'] }),
  });

  const rejectMutation = useMutation({
    mutationFn: () => driverApi.rejectTrip(assignmentId, rejectReason || 'Vehicle unavailable'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['driver'] }),
  });

  const stageMutation = useMutation({
    mutationFn: async (stage: string) => {
      let lat: number | undefined;
      let lng: number | undefined;
      try {
        const loc = await getCurrentHardwareLocation();
        lat = loc.coords.latitude;
        lng = loc.coords.longitude;
      } catch {
        // Proceed with stage update even if single fix times out; GPS permission errors surface on tracking toggle
      }
      return driverApi.updateStage(assignmentId, { stage, lat, lng });
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['driver'] });
      if (res?.lorry_receipt?.lr_number) {
        Alert.alert('Lorry Receipt Issued', `Digital LR ${res.lorry_receipt.lr_number} auto-generated upon loading confirmation.`);
      }
    },
    onError: (e) => Alert.alert('Status Error', String(e)),
  });

  const podMutation = useMutation({
    mutationFn: async () => {
      let lat: number | undefined;
      let lng: number | undefined;
      try {
        const loc = await getCurrentHardwareLocation();
        lat = loc.coords.latitude;
        lng = loc.coords.longitude;
      } catch {
        // optional geo tag on POD
      }
      return driverApi.submitPod(assignmentId, {
        receiver_name: receiverName,
        receiver_phone: receiverPhone,
        delivered_lat: lat,
        delivered_lng: lng,
        damage_reported: damageReported,
        remarks,
        photoUri: podPhotoUri,
        signature_base64: signatureBase64,
      });
    },
    onSuccess: async () => {
      if (trackingActive) {
        await stopLiveTripTracking(assignmentId);
        setTrackingActive(false);
      }
      qc.invalidateQueries({ queryKey: ['driver'] });
      Alert.alert('Delivery Confirmed', 'e-POD & receiver signature uploaded.');
    },
    onError: (e) => Alert.alert('POD Upload Error', String(e)),
  });

  const toggleLiveGps = async () => {
    if (trackingActive) {
      await stopLiveTripTracking(assignmentId);
      setTrackingActive(false);
      setTrackingMode(null);
      return;
    }

    try {
      const { mode } = await startLiveTripTracking(assignmentId, (loc) => {
        setLastCoords(loc);
      });
      setTrackingActive(true);
      setTrackingMode(mode);
    } catch (err) {
      Alert.alert('GPS Permission Required', String(err));
    }
  };

  const openNavigation = (lat: number, lng: number, label: string) => {
    const url = Platform.select({
      ios: `http://maps.apple.com/?daddr=${lat},${lng}&q=${encodeURIComponent(label)}`,
      android: `google.navigation:q=${lat},${lng}`,
      default: `https://www.openstreetmap.org/directions?route=;${lat},${lng}`,
    });
    if (url) Linking.openURL(url);
  };

  const pickPodImage = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (perm.status !== 'granted') {
      const lib = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (!lib.canceled && lib.assets[0]) setPodPhotoUri(lib.assets[0].uri);
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!res.canceled && res.assets[0]) setPodPhotoUri(res.assets[0].uri);
  };

  const trip = tripQuery.data;
  if (!trip) {
    return (
      <View style={{ padding: 20 }}>
        <Text>Loading trip details...</Text>
      </View>
    );
  }

  const load = trip.booking?.load_record;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.heroCard}>
        <Text style={styles.bk}>{trip.booking?.booking_number}</Text>
        <Text style={styles.route}>
          {load?.pickup_city} → {load?.drop_city}
        </Text>
        <Text style={styles.heroSub}>
          Stage: {formatStage(trip.current_stage)} • Vehicle: {trip.vehicle?.registration_number}
        </Text>
        {trip.booking?.lorry_receipt ? (
          <Text style={styles.lrBadge}>LR: {trip.booking.lorry_receipt.lr_number}</Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.secTitle}>Customer & Addresses</Text>
        <Text style={styles.body}>Shipper: {trip.booking?.customer?.company_name}</Text>
        <Text style={styles.body}>Pickup: {load?.pickup_address}</Text>
        <Text style={styles.body}>Drop: {load?.drop_address}</Text>
        {load ? (
          <View style={styles.row}>
            <Pressable
              style={[styles.navBtn, { flex: 1 }]}
              onPress={() => openNavigation(load.pickup_lat, load.pickup_lng, load.pickup_city)}
            >
              <Text style={styles.navBtnText}>Navigate Pickup</Text>
            </Pressable>
            <Pressable
              style={[styles.navBtn, { flex: 1, backgroundColor: Colors.orange500 }]}
              onPress={() => openNavigation(load.drop_lat, load.drop_lng, load.drop_city)}
            >
              <Text style={styles.navBtnText}>Navigate Drop</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {trip.driver_acceptance_status === 'pending' ? (
        <View style={styles.card}>
          <Text style={styles.secTitle}>Trip Acceptance</Text>
          <Pressable style={styles.primaryBtn} onPress={() => acceptMutation.mutate()}>
            <Text style={styles.primaryBtnText}>Accept Trip Assignment</Text>
          </Pressable>
          <TextInput
            placeholder="Optional rejection reason"
            value={rejectReason}
            onChangeText={setRejectReason}
            style={[styles.input, { marginTop: 12 }]}
          />
          <Pressable style={styles.dangerOutlineBtn} onPress={() => rejectMutation.mutate()}>
            <Text style={styles.dangerText}>Reject Trip</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.secTitle}>Live Hardware GPS Telemetry</Text>
        <Text style={styles.meta}>
          Uses device foreground & authorized background GPS only (never simulated coordinates).
        </Text>
        <Pressable
          style={[styles.primaryBtn, trackingActive && { backgroundColor: Colors.danger }]}
          onPress={toggleLiveGps}
        >
          <Text style={styles.primaryBtnText}>
            {trackingActive ? `Stop Live GPS (${trackingMode})` : 'Start Live GPS Location Sharing'}
          </Text>
        </Pressable>
        {lastCoords ? (
          <Text style={styles.coordsTxt}>
            Latest Fix: {lastCoords.coords.latitude.toFixed(5)}, {lastCoords.coords.longitude.toFixed(5)} (±{Math.round(lastCoords.coords.accuracy ?? 0)}m)
          </Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.secTitle}>Shipment Milestones</Text>
        <View style={styles.stageGrid}>
          {(
            [
              ['arrived_pickup', 'Arrived at Pickup'],
              ['loading_confirmed', 'Confirm Loading (Auto LR)'],
              ['in_transit', 'Start Highway Transit'],
              ['arrived_drop', 'Arrived at Drop Gate'],
            ] as const
          ).map(([stageKey, label]) => (
            <Pressable
              key={stageKey}
              style={[
                styles.stageBtn,
                trip.current_stage === stageKey && { backgroundColor: Colors.navy900, borderColor: Colors.navy900 },
              ]}
              onPress={() => stageMutation.mutate(stageKey)}
            >
              <Text
                style={[
                  styles.stageBtnText,
                  trip.current_stage === stageKey && { color: Colors.white },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {trip.current_stage !== 'delivered' ? (
        <View style={styles.card}>
          <Text style={styles.secTitle}>Delivery Confirmation & e-POD</Text>
          <TextInput
            placeholder="Receiver Full Name"
            value={receiverName}
            onChangeText={setReceiverName}
            style={styles.input}
          />
          <TextInput
            placeholder="Receiver Phone"
            value={receiverPhone}
            onChangeText={setReceiverPhone}
            keyboardType="phone-pad"
            style={styles.input}
          />
          <Pressable style={styles.outlineBtn} onPress={pickPodImage}>
            <Text style={styles.outlineBtnText}>
              {podPhotoUri ? 'POD Photo Attached (Tap to Retake)' : 'Capture / Upload POD Document Photo'}
            </Text>
          </Pressable>

          <View style={{ marginVertical: 12 }}>
            <SignaturePad onChangeSvgPayload={setSignatureBase64} />
          </View>

          <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 10 }]}>
            <Text style={styles.body}>Report Cargo Damage?</Text>
            <Switch value={damageReported} onValueChange={setDamageReported} />
          </View>
          <TextInput
            placeholder="Delivery remarks (optional)"
            value={remarks}
            onChangeText={setRemarks}
            style={styles.input}
          />
          <Pressable
            style={[styles.primaryBtn, { backgroundColor: Colors.success }]}
            onPress={() => {
              if (!receiverName.trim() || !receiverPhone.trim()) {
                Alert.alert('Missing Receiver Details', 'Enter receiver name and phone.');
                return;
              }
              podMutation.mutate();
            }}
            disabled={podMutation.isPending}
          >
            <Text style={styles.primaryBtnText}>
              {podMutation.isPending ? 'Uploading e-POD...' : 'Submit Delivery & e-POD'}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: Colors.surface },
  heroCard: { backgroundColor: Colors.navy900, borderRadius: 16, padding: 18, marginBottom: 14 },
  bk: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.orange500 },
  route: { fontFamily: Fonts.bold, fontSize: 22, color: Colors.white, marginTop: 4 },
  heroSub: { fontFamily: Fonts.regular, fontSize: 13, color: '#CBD5E1', marginTop: 4 },
  lrBadge: { marginTop: 8, fontFamily: Fonts.bold, fontSize: 13, color: Colors.success },
  card: { backgroundColor: Colors.white, borderRadius: 16, borderWidth: 1, borderColor: Colors.border, padding: 16, marginBottom: 14 },
  secTitle: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.navy900, marginBottom: 8 },
  body: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.charcoal700, marginBottom: 4 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10, marginTop: 10, alignItems: 'center' },
  navBtn: { backgroundColor: Colors.navy900, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  navBtnText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.white },
  primaryBtn: { backgroundColor: Colors.orange500, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.white },
  outlineBtn: { borderWidth: 1.5, borderColor: Colors.navy900, borderRadius: 10, height: 46, alignItems: 'center', justifyContent: 'center' },
  outlineBtnText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.navy900 },
  dangerOutlineBtn: { borderWidth: 1.5, borderColor: Colors.danger, borderRadius: 10, height: 44, alignItems: 'center', justifyContent: 'center' },
  dangerText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.danger },
  input: {
    height: 46,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
    fontFamily: Fonts.regular,
    backgroundColor: Colors.surface,
  },
  coordsTxt: { marginTop: 8, fontFamily: Fonts.medium, fontSize: 12, color: Colors.navy900 },
  stageGrid: { gap: 8 },
  stageBtn: {
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.surface,
  },
  stageBtnText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.navy900 },
});
