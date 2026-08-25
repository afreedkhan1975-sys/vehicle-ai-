import api, { apiService } from './services/api';

export const fetchUser = () => apiService.getUserProfile();
export const fetchVehicles = () => apiService.getVehicles();
export const fetchTrips = () => apiService.getTrips();
export const fetchMaintenance = () => apiService.getMaintenance();

export { apiService };
export default api;
