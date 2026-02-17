import pytest
import requests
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

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture
def demo_auth(api_client):
    """Get demo user auth token"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": "demo@ridee.com",
        "password": "demo123"
    })
    if response.status_code != 200:
        pytest.skip("Demo user login failed")
    data = response.json()
    token = data["token"]
    user = data["user"]
    api_client.headers.update({"Authorization": f"Bearer {token}"})
    return {"token": token, "user": user, "client": api_client}
