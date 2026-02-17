"""
Ridee Backend API Test Suite
Tests: Health, Auth, Dashboard, Bikes, Trips, Hazards, Rider DNA, Group Rides, SOS, AI
"""
import pytest
import os
from pathlib import Path
from dotenv import load_dotenv

# Load frontend .env to get EXPO_PUBLIC_BACKEND_URL
frontend_env = Path(__file__).parent.parent.parent / 'frontend' / '.env'
if frontend_env.exists():
    load_dotenv(frontend_env)

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')
if not BASE_URL:
    raise RuntimeError("EXPO_PUBLIC_BACKEND_URL not found in environment")

class TestHealth:
    """Health check endpoint"""
    
    def test_health_check(self, api_client):
        response = api_client.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "ridee-api"


class TestAuth:
    """Authentication endpoints"""
    
    def test_login_success(self, api_client):
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "demo@ridee.com",
            "password": "demo123"
        })
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "user" in data
        assert data["user"]["email"] == "demo@ridee.com"
        assert data["user"]["username"] == "RiderMax"
    
    def test_login_invalid_credentials(self, api_client):
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "demo@ridee.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401
    
    def test_register_new_user(self, api_client):
        import uuid
        unique_email = f"test_{uuid.uuid4().hex[:8]}@ridee.com"
        unique_username = f"Tester_{uuid.uuid4().hex[:6]}"
        
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "username": unique_username,
            "email": unique_email,
            "password": "testpass123",
            "full_name": "Test User"
        })
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "user" in data
        assert data["user"]["email"] == unique_email
    
    def test_get_me_authenticated(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == "demo@ridee.com"
        assert data["username"] == "RiderMax"


class TestDashboard:
    """Dashboard endpoint"""
    
    def test_get_dashboard(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/dashboard")
        assert response.status_code == 200
        data = response.json()
        
        # Verify all expected fields are present
        assert "total_trips" in data
        assert "total_bikes" in data
        assert "total_hazards_reported" in data
        assert "total_distance_km" in data
        assert "total_ride_hours" in data
        assert "active_hazards_nearby" in data
        assert "total_riders" in data
        assert "recent_trips" in data
        
        # Verify types
        assert isinstance(data["total_trips"], int)
        assert isinstance(data["total_bikes"], int)
        assert isinstance(data["recent_trips"], list)


class TestBikes:
    """Bike CRUD operations"""
    
    def test_create_bike_and_verify(self, demo_auth):
        client = demo_auth["client"]
        
        bike_data = {
            "name": "TEST_Rocket",
            "make": "Yamaha",
            "model": "R1",
            "year": 2024,
            "cc": 998,
            "torque": "113 Nm",
            "dry_weight": "201 kg",
            "color": "Racing Blue",
            "image_url": ""
        }
        
        # Create bike
        create_response = client.post(f"{BASE_URL}/api/bikes", json=bike_data)
        assert create_response.status_code == 200
        created = create_response.json()
        assert "id" in created
        assert created["name"] == bike_data["name"]
        assert created["make"] == bike_data["make"]
        bike_id = created["id"]
        
        # Verify bike appears in list
        get_response = client.get(f"{BASE_URL}/api/bikes")
        assert get_response.status_code == 200
        bikes = get_response.json()
        assert isinstance(bikes, list)
        assert any(b["id"] == bike_id for b in bikes)
        
        # Cleanup: Delete the test bike
        delete_response = client.delete(f"{BASE_URL}/api/bikes/{bike_id}")
        assert delete_response.status_code == 200
    
    def test_get_bikes(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/bikes")
        assert response.status_code == 200
        bikes = response.json()
        assert isinstance(bikes, list)


class TestTrips:
    """Trip start/end flow with real-time GPS position updates"""
    
    def test_start_and_end_trip(self, demo_auth):
        client = demo_auth["client"]
        
        # Start trip
        trip_start = {
            "start_lat": 40.7128,
            "start_lng": -74.0060
        }
        start_response = client.post(f"{BASE_URL}/api/trips/start", json=trip_start)
        assert start_response.status_code == 200
        trip = start_response.json()
        assert "id" in trip
        assert trip["status"] == "active"
        assert trip["start_lat"] == trip_start["start_lat"]
        trip_id = trip["id"]
        
        # Verify trip appears in list
        get_response = client.get(f"{BASE_URL}/api/trips")
        assert get_response.status_code == 200
        trips = get_response.json()
        assert any(t["id"] == trip_id for t in trips)
        
        # End trip
        trip_end = {
            "end_lat": 40.7580,
            "end_lng": -73.9855,
            "distance_km": 5.2,
            "avg_speed_kmh": 45,
            "max_speed_kmh": 65,
            "elevation_gain": 50
        }
        end_response = client.post(f"{BASE_URL}/api/trips/{trip_id}/end", json=trip_end)
        assert end_response.status_code == 200
        ended_trip = end_response.json()
        assert ended_trip["status"] == "completed"
        assert ended_trip["distance_km"] == trip_end["distance_km"]
    
    def test_update_trip_position_realtime(self, demo_auth):
        """Test the new real-time GPS position update endpoint"""
        client = demo_auth["client"]
        
        # Start a trip first
        trip_start = {
            "start_lat": 40.7128,
            "start_lng": -74.0060
        }
        start_response = client.post(f"{BASE_URL}/api/trips/start", json=trip_start)
        assert start_response.status_code == 200
        trip = start_response.json()
        trip_id = trip["id"]
        
        # Update position with real GPS data
        position_data = {
            "lat": 40.7150,
            "lng": -74.0050,
            "alt": 15.5,
            "speed": 45.2,
            "heading": 87.3
        }
        
        position_response = client.post(f"{BASE_URL}/api/trips/{trip_id}/position", json=position_data)
        assert position_response.status_code == 200
        result = position_response.json()
        assert result["status"] == "ok"
        assert "points_recorded" in result
        assert result["points_recorded"] >= 1
        
        # End the trip to cleanup
        trip_end = {
            "end_lat": 40.7150,
            "end_lng": -74.0050,
            "distance_km": 0.5,
            "avg_speed_kmh": 45,
            "max_speed_kmh": 50,
            "elevation_gain": 0
        }
        client.post(f"{BASE_URL}/api/trips/{trip_id}/end", json=trip_end)
    
    def test_get_trips(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/trips")
        assert response.status_code == 200
        trips = response.json()
        assert isinstance(trips, list)
    
    def test_get_active_trip(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/trips/active")
        assert response.status_code == 200
        # May be None or a trip object


class TestHazards:
    """Hazard reporting and retrieval"""
    
    def test_report_hazard_and_verify(self, demo_auth):
        client = demo_auth["client"]
        
        hazard_data = {
            "lat": 40.7300,
            "lng": -73.9950,
            "hazard_type": "pothole",
            "severity": 3,
            "description": "TEST_Large pothole on main road"
        }
        
        # Report hazard
        create_response = client.post(f"{BASE_URL}/api/hazards", json=hazard_data)
        assert create_response.status_code == 200
        hazard = create_response.json()
        assert "id" in hazard
        assert hazard["hazard_type"] == hazard_data["hazard_type"]
        assert hazard["severity"] == hazard_data["severity"]
        assert hazard["reliability_score"] == 1.0
        hazard_id = hazard["id"]
        
        # Verify hazard appears in list
        get_response = client.get(f"{BASE_URL}/api/hazards")
        assert get_response.status_code == 200
        hazards = get_response.json()
        assert isinstance(hazards, list)
        assert any(h["id"] == hazard_id for h in hazards)
    
    def test_get_hazards_with_location(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/hazards?lat=40.7128&lng=-74.0060&radius_km=50")
        assert response.status_code == 200
        hazards = response.json()
        assert isinstance(hazards, list)
    
    def test_confirm_hazard(self, demo_auth):
        client = demo_auth["client"]
        
        # Get first hazard
        get_response = client.get(f"{BASE_URL}/api/hazards")
        hazards = get_response.json()
        if len(hazards) > 0:
            hazard_id = hazards[0]["id"]
            confirm_response = client.post(f"{BASE_URL}/api/hazards/{hazard_id}/confirm")
            assert confirm_response.status_code == 200
            data = confirm_response.json()
            assert "confirmations" in data


class TestRiderDNA:
    """Rider DNA profile and matching"""
    
    def test_get_rider_dna(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/rider-dna")
        assert response.status_code == 200
        dna = response.json()
        assert "user_id" in dna
        assert "username" in dna
        assert "duration" in dna
        assert "terrain" in dna
        assert "aggression" in dna
        assert "social" in dna
    
    def test_update_rider_dna(self, demo_auth):
        client = demo_auth["client"]
        
        update_data = {
            "duration": 0.7,
            "terrain": 0.6,
            "aggression": 0.5,
            "social": 0.8
        }
        
        response = client.put(f"{BASE_URL}/api/rider-dna", json=update_data)
        assert response.status_code == 200
        dna = response.json()
        assert dna["duration"] == update_data["duration"]
        assert dna["terrain"] == update_data["terrain"]
    
    def test_get_similar_riders(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/rider-dna/similar")
        assert response.status_code == 200
        riders = response.json()
        assert isinstance(riders, list)
        # Should have similarity scores
        if len(riders) > 0:
            assert "similarity" in riders[0]
            assert 0 <= riders[0]["similarity"] <= 1


class TestGroupRides:
    """Group ride creation and joining"""
    
    def test_create_group_ride_and_verify(self, demo_auth):
        client = demo_auth["client"]
        
        ride_data = {
            "title": "TEST_Morning Cruise",
            "description": "Early morning test ride",
            "start_lat": 40.7128,
            "start_lng": -74.0060,
            "start_time": "2026-03-01T08:00:00Z",
            "max_riders": 8,
            "difficulty": "moderate"
        }
        
        create_response = client.post(f"{BASE_URL}/api/group-rides", json=ride_data)
        assert create_response.status_code == 200
        ride = create_response.json()
        assert "id" in ride
        assert ride["title"] == ride_data["title"]
        assert ride["status"] == "upcoming"
        assert ride["participant_count"] == 1
        ride_id = ride["id"]
        
        # Verify ride appears in list
        get_response = client.get(f"{BASE_URL}/api/group-rides")
        assert get_response.status_code == 200
        rides = get_response.json()
        assert isinstance(rides, list)
        assert any(r["id"] == ride_id for r in rides)
    
    def test_get_group_rides(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/group-rides")
        assert response.status_code == 200
        rides = response.json()
        assert isinstance(rides, list)


class TestSOS:
    """SOS emergency alerts"""
    
    def test_trigger_and_cancel_sos(self, demo_auth):
        client = demo_auth["client"]
        
        sos_data = {
            "lat": 40.7128,
            "lng": -74.0060,
            "message": "TEST_Emergency test"
        }
        
        # Trigger SOS
        trigger_response = client.post(f"{BASE_URL}/api/sos", json=sos_data)
        assert trigger_response.status_code == 200
        sos = trigger_response.json()
        assert "id" in sos
        assert sos["status"] == "active"
        assert sos["message"] == sos_data["message"]
        sos_id = sos["id"]
        
        # Cancel SOS
        cancel_response = client.post(f"{BASE_URL}/api/sos/{sos_id}/cancel")
        assert cancel_response.status_code == 200
    
    def test_get_active_sos(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/sos/active")
        assert response.status_code == 200
        alerts = response.json()
        assert isinstance(alerts, list)


class TestAI:
    """AI chat assistant"""
    
    def test_ai_chat(self, demo_auth):
        client = demo_auth["client"]
        
        chat_data = {
            "message": "What's a good beginner motorcycle?"
        }
        
        response = client.post(f"{BASE_URL}/api/ai/chat", json=chat_data)
        assert response.status_code == 200
        data = response.json()
        assert "response" in data
        assert "session_id" in data
        assert len(data["response"]) > 0
    
    def test_get_ai_history(self, demo_auth):
        client = demo_auth["client"]
        response = client.get(f"{BASE_URL}/api/ai/history")
        assert response.status_code == 200
        history = response.json()
        assert isinstance(history, list)
