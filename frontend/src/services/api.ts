const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

class ApiService {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
  }

  private async request(endpoint: string, options: RequestInit = {}) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const res = await fetch(`${BACKEND_URL}/api${endpoint}`, {
      ...options,
      headers,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Request failed' }));
      throw new Error(err.detail || 'Request failed');
    }
    return res.json();
  }

  // Auth
  register(data: { username: string; email: string; password: string; full_name: string }) {
    return this.request('/auth/register', { method: 'POST', body: JSON.stringify(data) });
  }
  login(data: { email: string; password: string }) {
    return this.request('/auth/login', { method: 'POST', body: JSON.stringify(data) });
  }
  getMe() {
    return this.request('/auth/me');
  }

  // Dashboard
  getDashboard() {
    return this.request('/dashboard');
  }

  // Bikes
  getBikes() {
    return this.request('/bikes');
  }
  createBike(data: any) {
    return this.request('/bikes', { method: 'POST', body: JSON.stringify(data) });
  }
  deleteBike(id: string) {
    return this.request(`/bikes/${id}`, { method: 'DELETE' });
  }

  // Trips
  getTrips() {
    return this.request('/trips');
  }
  getActiveTrip() {
    return this.request('/trips/active');
  }
  startTrip(data: { bike_id?: string; start_lat: number; start_lng: number }) {
    return this.request('/trips/start', { method: 'POST', body: JSON.stringify(data) });
  }
  endTrip(tripId: string, data: any) {
    return this.request(`/trips/${tripId}/end`, { method: 'POST', body: JSON.stringify(data) });
  }
  updateTripPosition(tripId: string, data: { lat: number; lng: number; alt?: number; speed?: number; heading?: number }) {
    return this.request(`/trips/${tripId}/position`, { method: 'POST', body: JSON.stringify(data) });
  }

  // Hazards
  getHazards(lat?: number, lng?: number) {
    const params = lat && lng ? `?lat=${lat}&lng=${lng}` : '';
    return this.request(`/hazards${params}`);
  }
  reportHazard(data: any) {
    return this.request('/hazards', { method: 'POST', body: JSON.stringify(data) });
  }
  confirmHazard(id: string) {
    return this.request(`/hazards/${id}/confirm`, { method: 'POST' });
  }

  // Rider DNA
  getRiderDNA() {
    return this.request('/rider-dna');
  }
  updateRiderDNA(data: any) {
    return this.request('/rider-dna', { method: 'PUT', body: JSON.stringify(data) });
  }
  getSimilarRiders() {
    return this.request('/rider-dna/similar');
  }

  // Group Rides
  getGroupRides() {
    return this.request('/group-rides');
  }
  createGroupRide(data: any) {
    return this.request('/group-rides', { method: 'POST', body: JSON.stringify(data) });
  }
  joinGroupRide(id: string) {
    return this.request(`/group-rides/${id}/join`, { method: 'POST' });
  }
  leaveGroupRide(id: string) {
    return this.request(`/group-rides/${id}/leave`, { method: 'POST' });
  }

  // SOS
  triggerSOS(data: { lat: number; lng: number; message?: string }) {
    return this.request('/sos', { method: 'POST', body: JSON.stringify(data) });
  }
  cancelSOS(id: string) {
    return this.request(`/sos/${id}/cancel`, { method: 'POST' });
  }
  getActiveSOS() {
    return this.request('/sos/active');
  }

  // AI
  aiChat(message: string) {
    return this.request('/ai/chat', { method: 'POST', body: JSON.stringify({ message }) });
  }
  getAIHistory() {
    return this.request('/ai/history');
  }

  // Seed
  seed() {
    return this.request('/seed', { method: 'POST' });
  }
}

export const api = new ApiService();
