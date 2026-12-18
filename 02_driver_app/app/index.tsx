import React from 'react';
import { Redirect } from 'expo-router';
import { useDriverAuthStore } from '@/store/driverAuthStore';

export default function DriverEntryRedirect() {
  const user = useDriverAuthStore((s) => s.user);
  if (user) {
    return <Redirect href="/(driver)" />;
  }
  return <Redirect href="/(auth)/login" />;
}
