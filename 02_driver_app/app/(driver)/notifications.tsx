import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Colors, Fonts } from '@/constants/theme';
import { driverApi } from '@/services/driverApi';

export default function DriverNotificationsScreen() {
  const { data = [] } = useQuery({
    queryKey: ['driver', 'notifications'],
    queryFn: driverApi.getNotifications,
    refetchInterval: 8000,
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Dispatch Alerts & Notifications</Text>
      {data.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.meta}>No notifications yet.</Text>
        </View>
      ) : (
        data.map((n: { id: number; title: string; body: string }) => (
          <View key={n.id} style={styles.card}>
            <Text style={styles.itemTitle}>{n.title}</Text>
            <Text style={styles.meta}>{n.body}</Text>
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
  itemTitle: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.navy900 },
  meta: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.charcoal500, marginTop: 4 },
});
