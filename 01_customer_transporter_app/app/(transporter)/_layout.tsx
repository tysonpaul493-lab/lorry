import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Fonts } from '@/constants/theme';
import { useAuthStore } from '@/store/authStore';

export default function TransporterTabsLayout() {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.primary_role !== 'transporter' && !user.roles.includes('transporter')) {
    return <Redirect href="/(customer)" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: Colors.navy900 },
        headerTintColor: Colors.white,
        headerTitleStyle: { fontFamily: Fonts.semibold },
        tabBarActiveTintColor: Colors.orange500,
        tabBarInactiveTintColor: Colors.charcoal500,
        tabBarLabelStyle: { fontFamily: Fonts.medium, fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Earnings',
          tabBarIcon: ({ color, size }) => <Ionicons name="wallet-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="marketplace"
        options={{
          title: 'Load Board',
          tabBarIcon: ({ color, size }) => <Ionicons name="search-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Trips',
          tabBarIcon: ({ color, size }) => <Ionicons name="clipboard-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="fleet"
        options={{
          title: 'Fleet & Drivers',
          tabBarIcon: ({ color, size }) => <Ionicons name="bus-outline" size={size} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="support"
        options={{
          title: 'Support',
          tabBarIcon: ({ color, size }) => <Ionicons name="headset-outline" size={size} color={String(color)} />,
        }}
      />
    </Tabs>
  );
}
