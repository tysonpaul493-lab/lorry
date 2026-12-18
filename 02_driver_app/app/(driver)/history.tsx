import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Colors, Fonts } from '@/constants/theme';
import { useDriverAssignments } from '@/hooks/useDriverAssignments';
import { formatStage } from '@/utils/formatters';

export default function DriverHistoryScreen() {
  const { data = [] } = useDriverAssignments();
  const completed = data.filter((t) => ['delivered', 'cancelled'].includes(t.current_stage));

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Completed Trip History</Text>
      {completed.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.meta}>No completed trips yet.</Text>
        </View>
      ) : (
        completed.map((trip) => (
          <View key={trip.id} style={styles.card}>
            <Text style={styles.bk}>{trip.booking?.booking_number} • {formatStage(trip.current_stage)}</Text>
            <Text style={styles.route}>
              {trip.booking?.load_record?.pickup_city} → {trip.booking?.load_record?.drop_city}
            </Text>
            <Text style={styles.meta}>
              POD: {trip.booking?.proof_of_delivery ? `${trip.booking.proof_of_delivery.receiver_name} (${trip.booking.proof_of_delivery.verification_status})` : 'N/A'}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: Colors.surface, flexGrow: 1 },
  title: { fontFamily: Fonts.bold, fontSize: 20, color: Colors.navy900, marginBottom: 12 },
  card: { backgroundColor: Colors.white, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, padding: 14, marginBottom: 10 },
  bk: { fontFamily: Fonts.bold, fontSize: 12, color: Colors.orange600 },
  route: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.navy900, marginTop: 4 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 4 },
});
