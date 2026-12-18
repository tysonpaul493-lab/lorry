import { useQuery } from '@tanstack/react-query';
import { driverApi } from '@/services/driverApi';

export function useDriverAssignments() {
  return useQuery({
    queryKey: ['driver', 'assignments'],
    queryFn: driverApi.getAssignments,
    refetchInterval: 8000,
  });
}

export function useDriverRequestsFeed() {
  return useQuery({
    queryKey: ['driver', 'requests-feed'],
    queryFn: driverApi.getRequestsFeed,
    refetchInterval: 6000,
  });
}
