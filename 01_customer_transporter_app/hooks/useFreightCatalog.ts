import { useQuery } from '@tanstack/react-query';
import { logisticsApi } from '@/services/logisticsApi';

export function useFreightCatalog() {
  const vehicleTypes = useQuery({
    queryKey: ['public', 'vehicle-types'],
    queryFn: logisticsApi.getVehicleTypes,
    staleTime: 1000 * 60 * 10,
  });

  const popularRoutes = useQuery({
    queryKey: ['public', 'popular-routes'],
    queryFn: logisticsApi.getPopularRoutes,
    staleTime: 1000 * 60 * 5,
  });

  const cms = useQuery({
    queryKey: ['public', 'cms'],
    queryFn: logisticsApi.getCmsContent,
    staleTime: 1000 * 60 * 10,
  });

  return { vehicleTypes, popularRoutes, cms };
}
