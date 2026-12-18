import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Fonts } from '@/constants/theme';
import { useDriverAuthStore } from '@/store/driverAuthStore';

export default function DriverTabsLayout() {
  const user = useDriverAuthStore((s) => s.user);
  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: Colors.navy900 },
        headerTintColor: Colors.white,
        headerTitleStyle: { fontFamily: Fonts.semibold },
        tabBarActiveTintColor: Colors.orange500,
        tabBarInactiveTintColor: Colors.charcoal500,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Active Trips',
          tabBarIcon: ({ color, size }) => <Ionicons name="navigate-circle-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color, size }) => <Ionicons name="time-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Alerts',
          tabBarIcon: ({ color, size }) => <Ionicons name="notifications-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Driver & SOS',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-circle-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen name="trip/[id]" options={{ href: null, title: 'Trip Execution' }} />
    </Tabs>
  );
}
