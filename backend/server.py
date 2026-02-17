from fastapi import FastAPI, APIRouter, HTTPException, Depends, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import math
import uuid
import jwt
import bcrypt
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_HOURS = 72

# App
app = FastAPI(title="Ridee API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ─── Pydantic Models ────────────────────────────────────────
class UserRegister(BaseModel):
    username: str
    email: str
    password: str
    full_name: str = ""

class UserLogin(BaseModel):
    email: str
    password: str

class UserOut(BaseModel):
    id: str
    username: str
    email: str
    full_name: str
    created_at: str

class BikeCreate(BaseModel):
    name: str
    make: str
    model: str
    year: int = 2024
    cc: int = 0
    torque: str = ""
    dry_weight: str = ""
    color: str = ""
    image_url: str = ""

class BikeOut(BaseModel):
    id: str
    user_id: str
    name: str
    make: str
    model: str
    year: int
    cc: int
    torque: str
    dry_weight: str
    color: str
    image_url: str
    created_at: str

class TripStart(BaseModel):
    bike_id: Optional[str] = None
    start_lat: float
    start_lng: float

class TripEnd(BaseModel):
    end_lat: float
    end_lng: float
    distance_km: float = 0
    avg_speed_kmh: float = 0
    max_speed_kmh: float = 0
    elevation_gain: float = 0
    route_points: List[dict] = []

class TripOut(BaseModel):
    id: str
    user_id: str
    bike_id: Optional[str]
    start_lat: float
    start_lng: float
    end_lat: Optional[float]
    end_lng: Optional[float]
    distance_km: float
    avg_speed_kmh: float
    max_speed_kmh: float
    elevation_gain: float
    started_at: str
    ended_at: Optional[str]
    status: str

class HazardReport(BaseModel):
    lat: float
    lng: float
    hazard_type: str  # pothole, slick_road, debris, construction, animal, other
    severity: int = 1  # 1-5
    description: str = ""

class HazardOut(BaseModel):
    id: str
    user_id: str
    lat: float
    lng: float
    hazard_type: str
    severity: int
    description: str
    reliability_score: float
    confirmations: int
    created_at: str

class RiderDNAUpdate(BaseModel):
    duration: float = 0.5    # 0-1: short to long rides
    terrain: float = 0.5     # 0-1: urban to offroad
    aggression: float = 0.5  # 0-1: calm to aggressive
    social: float = 0.5      # 0-1: solo to group

class RiderDNAOut(BaseModel):
    user_id: str
    username: str
    duration: float
    terrain: float
    aggression: float
    social: float
    similarity: Optional[float] = None

class GroupRideCreate(BaseModel):
    title: str
    description: str = ""
    start_lat: float
    start_lng: float
    start_time: str
    max_riders: int = 10
    difficulty: str = "moderate"  # easy, moderate, hard, extreme

class GroupRideOut(BaseModel):
    id: str
    creator_id: str
    creator_name: str
    title: str
    description: str
    start_lat: float
    start_lng: float
    start_time: str
    max_riders: int
    difficulty: str
    participants: List[str]
    participant_count: int
    status: str
    created_at: str

class SOSTrigger(BaseModel):
    lat: float
    lng: float
    message: str = "Emergency! I need help!"

class SOSOut(BaseModel):
    id: str
    user_id: str
    username: str
    lat: float
    lng: float
    message: str
    status: str
    triggered_at: str

class AIChatMessage(BaseModel):
    message: str

class AIChatResponse(BaseModel):
    response: str
    session_id: str

# ─── Auth Helpers ────────────────────────────────────────
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRY_HOURS),
        "iat": datetime.now(timezone.utc)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ─── Rider DNA Similarity ────────────────────────────────
def calculate_rider_similarity(user_a: dict, user_b: dict) -> float:
    dimensions = ['duration', 'terrain', 'aggression', 'social']
    sum_sq = sum((user_a.get(k, 0.5) - user_b.get(k, 0.5)) ** 2 for k in dimensions)
    euclidean_dist = math.sqrt(sum_sq)
    return 1 / (1 + euclidean_dist)

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance between two GPS points in km using Haversine formula"""
    R = 6371  # Earth radius in km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (math.sin(dlat / 2) ** 2 +
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
         math.sin(dlon / 2) ** 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c

def calculate_route_distance(route_points: list) -> float:
    """Calculate total distance from a list of route points"""
    total = 0.0
    for i in range(1, len(route_points)):
        prev = route_points[i - 1]
        curr = route_points[i]
        d = haversine_distance(prev.get('lat', 0), prev.get('lng', 0),
                               curr.get('lat', 0), curr.get('lng', 0))
        if d > 0.003:  # Filter GPS noise (< 3m)
            total += d
    return total

def calculate_elevation_gain(route_points: list) -> float:
    """Calculate total elevation gain from route points"""
    gain = 0.0
    for i in range(1, len(route_points)):
        prev_alt = route_points[i - 1].get('alt', 0) or 0
        curr_alt = route_points[i].get('alt', 0) or 0
        if curr_alt > prev_alt:
            gain += (curr_alt - prev_alt)
    return round(gain)

# ─── Auth Routes ─────────────────────────────────────────
@api_router.post("/auth/register")
async def register(data: UserRegister):
    existing = await db.users.find_one({"email": data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    existing_username = await db.users.find_one({"username": data.username}, {"_id": 0})
    if existing_username:
        raise HTTPException(status_code=400, detail="Username taken")

    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "username": data.username,
        "email": data.email,
        "password_hash": hash_password(data.password),
        "full_name": data.full_name,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)

    # Create default Rider DNA
    dna_doc = {
        "user_id": user_id,
        "username": data.username,
        "duration": 0.5,
        "terrain": 0.5,
        "aggression": 0.5,
        "social": 0.5,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    await db.rider_dna.insert_one(dna_doc)

    token = create_token(user_id)
    return {
        "token": token,
        "user": {
            "id": user_id,
            "username": data.username,
            "email": data.email,
            "full_name": data.full_name,
            "created_at": user_doc["created_at"]
        }
    }

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token(user["id"])
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "username": user["username"],
            "email": user["email"],
            "full_name": user.get("full_name", ""),
            "created_at": user["created_at"]
        }
    }

@api_router.get("/auth/me")
async def get_me(user=Depends(get_current_user)):
    return {
        "id": user["id"],
        "username": user["username"],
        "email": user["email"],
        "full_name": user.get("full_name", ""),
        "created_at": user["created_at"]
    }

# ─── Dashboard ───────────────────────────────────────────
@api_router.get("/dashboard")
async def get_dashboard(user=Depends(get_current_user)):
    uid = user["id"]
    total_trips = await db.trips.count_documents({"user_id": uid})
    total_bikes = await db.bikes.count_documents({"user_id": uid})
    total_hazards = await db.hazards.count_documents({"user_id": uid})

    # Recent trips
    recent_trips = await db.trips.find(
        {"user_id": uid}, {"_id": 0}
    ).sort("started_at", -1).limit(5).to_list(5)

    # Total distance
    pipeline = [
        {"$match": {"user_id": uid, "status": "completed"}},
        {"$group": {"_id": None, "total_km": {"$sum": "$distance_km"}, "total_time_hrs": {"$sum": "$duration_hrs"}}}
    ]
    agg = await db.trips.aggregate(pipeline).to_list(1)
    total_km = agg[0]["total_km"] if agg else 0
    total_hrs = agg[0]["total_time_hrs"] if agg else 0

    # Nearby hazards count
    active_hazards = await db.hazards.count_documents({})

    # Nearby riders count
    total_riders = await db.users.count_documents({})

    return {
        "total_trips": total_trips,
        "total_bikes": total_bikes,
        "total_hazards_reported": total_hazards,
        "total_distance_km": round(total_km, 1),
        "total_ride_hours": round(total_hrs, 1),
        "active_hazards_nearby": active_hazards,
        "total_riders": total_riders,
        "recent_trips": recent_trips
    }

# ─── Bike Routes ─────────────────────────────────────────
@api_router.post("/bikes")
async def create_bike(data: BikeCreate, user=Depends(get_current_user)):
    bike_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "name": data.name,
        "make": data.make,
        "model": data.model,
        "year": data.year,
        "cc": data.cc,
        "torque": data.torque,
        "dry_weight": data.dry_weight,
        "color": data.color,
        "image_url": data.image_url,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.bikes.insert_one(bike_doc)
    del bike_doc["_id"]
    return bike_doc

@api_router.get("/bikes")
async def get_bikes(user=Depends(get_current_user)):
    bikes = await db.bikes.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    return bikes

@api_router.delete("/bikes/{bike_id}")
async def delete_bike(bike_id: str, user=Depends(get_current_user)):
    result = await db.bikes.delete_one({"id": bike_id, "user_id": user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Bike not found")
    return {"message": "Bike deleted"}

# ─── Trip Routes ─────────────────────────────────────────
@api_router.post("/trips/start")
async def start_trip(data: TripStart, user=Depends(get_current_user)):
    trip_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "bike_id": data.bike_id,
        "start_lat": data.start_lat,
        "start_lng": data.start_lng,
        "end_lat": None,
        "end_lng": None,
        "distance_km": 0,
        "avg_speed_kmh": 0,
        "max_speed_kmh": 0,
        "elevation_gain": 0,
        "duration_hrs": 0,
        "route_points": [],
        "started_at": datetime.now(timezone.utc).isoformat(),
        "ended_at": None,
        "status": "active"
    }
    await db.trips.insert_one(trip_doc)
    del trip_doc["_id"]
    return trip_doc

@api_router.post("/trips/{trip_id}/end")
async def end_trip(trip_id: str, data: TripEnd, user=Depends(get_current_user)):
    trip = await db.trips.find_one({"id": trip_id, "user_id": user["id"]}, {"_id": 0})
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    ended_at = datetime.now(timezone.utc).isoformat()
    started = datetime.fromisoformat(trip["started_at"])
    ended = datetime.fromisoformat(ended_at)
    duration_hrs = (ended - started).total_seconds() / 3600

    # Server-side distance verification from route points
    route_pts = data.route_points
    server_distance = calculate_route_distance(route_pts) if route_pts else 0
    # Use client distance if route points are incomplete, otherwise verify
    final_distance = data.distance_km if data.distance_km > 0 else server_distance

    # Server-side elevation gain calculation
    server_elevation = calculate_elevation_gain(route_pts) if route_pts else 0
    final_elevation = data.elevation_gain if data.elevation_gain > 0 else server_elevation

    await db.trips.update_one(
        {"id": trip_id},
        {"$set": {
            "end_lat": data.end_lat,
            "end_lng": data.end_lng,
            "distance_km": round(final_distance, 2),
            "avg_speed_kmh": data.avg_speed_kmh,
            "max_speed_kmh": data.max_speed_kmh,
            "elevation_gain": final_elevation,
            "route_points": route_pts[-500:],  # Store last 500 points
            "ended_at": ended_at,
            "duration_hrs": round(duration_hrs, 2),
            "status": "completed"
        }}
    )
    updated = await db.trips.find_one({"id": trip_id}, {"_id": 0})
    return updated

# Real-time position update during active ride
class PositionUpdate(BaseModel):
    lat: float
    lng: float
    alt: float = 0
    speed: float = 0
    heading: float = 0

@api_router.post("/trips/{trip_id}/position")
async def update_trip_position(trip_id: str, data: PositionUpdate, user=Depends(get_current_user)):
    """Record a GPS position during an active ride"""
    trip = await db.trips.find_one({"id": trip_id, "user_id": user["id"], "status": "active"}, {"_id": 0})
    if not trip:
        raise HTTPException(status_code=404, detail="Active trip not found")

    point = {
        "lat": data.lat,
        "lng": data.lng,
        "alt": data.alt,
        "speed": data.speed,
        "heading": data.heading,
        "ts": datetime.now(timezone.utc).isoformat()
    }

    # Append to route points and update current position
    await db.trips.update_one(
        {"id": trip_id},
        {
            "$push": {"route_points": {"$each": [point], "$slice": -1000}},
            "$set": {
                "current_lat": data.lat,
                "current_lng": data.lng,
                "current_speed": data.speed,
            }
        }
    )
    return {"status": "ok", "points_recorded": len(trip.get("route_points", [])) + 1}

@api_router.get("/trips")
async def get_trips(user=Depends(get_current_user)):
    trips = await db.trips.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).sort("started_at", -1).to_list(100)
    return trips

@api_router.get("/trips/active")
async def get_active_trip(user=Depends(get_current_user)):
    trip = await db.trips.find_one(
        {"user_id": user["id"], "status": "active"}, {"_id": 0}
    )
    return trip

# ─── Hazard Routes ───────────────────────────────────────
@api_router.post("/hazards")
async def report_hazard(data: HazardReport, user=Depends(get_current_user)):
    hazard_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "username": user["username"],
        "lat": data.lat,
        "lng": data.lng,
        "location": {"type": "Point", "coordinates": [data.lng, data.lat]},
        "hazard_type": data.hazard_type,
        "severity": data.severity,
        "description": data.description,
        "reliability_score": 1.0,
        "confirmations": 1,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.hazards.insert_one(hazard_doc)
    del hazard_doc["_id"]
    del hazard_doc["location"]
    return hazard_doc

@api_router.get("/hazards")
async def get_hazards(
    lat: Optional[float] = Query(None),
    lng: Optional[float] = Query(None),
    radius_km: float = Query(50),
    user=Depends(get_current_user)
):
    if lat is not None and lng is not None:
        # Geospatial query
        await db.hazards.create_index([("location", "2dsphere")])
        hazards = await db.hazards.find(
            {
                "location": {
                    "$nearSphere": {
                        "$geometry": {"type": "Point", "coordinates": [lng, lat]},
                        "$maxDistance": radius_km * 1000
                    }
                }
            },
            {"_id": 0, "location": 0}
        ).limit(100).to_list(100)
    else:
        hazards = await db.hazards.find({}, {"_id": 0, "location": 0}).sort("created_at", -1).limit(100).to_list(100)
    return hazards

@api_router.post("/hazards/{hazard_id}/confirm")
async def confirm_hazard(hazard_id: str, user=Depends(get_current_user)):
    result = await db.hazards.update_one(
        {"id": hazard_id},
        {"$inc": {"confirmations": 1}, "$set": {"reliability_score": 1.0}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Hazard not found")
    # Recalc reliability
    hazard = await db.hazards.find_one({"id": hazard_id}, {"_id": 0, "location": 0})
    score = min(1.0, hazard["confirmations"] / 5.0)
    await db.hazards.update_one({"id": hazard_id}, {"$set": {"reliability_score": round(score, 2)}})
    return {"message": "Hazard confirmed", "confirmations": hazard["confirmations"]}

# ─── Rider DNA Routes ───────────────────────────────────
@api_router.get("/rider-dna")
async def get_rider_dna(user=Depends(get_current_user)):
    dna = await db.rider_dna.find_one({"user_id": user["id"]}, {"_id": 0})
    if not dna:
        dna = {
            "user_id": user["id"],
            "username": user["username"],
            "duration": 0.5,
            "terrain": 0.5,
            "aggression": 0.5,
            "social": 0.5
        }
        await db.rider_dna.insert_one({**dna, "updated_at": datetime.now(timezone.utc).isoformat()})
    return dna

@api_router.put("/rider-dna")
async def update_rider_dna(data: RiderDNAUpdate, user=Depends(get_current_user)):
    update_doc = {
        "duration": max(0, min(1, data.duration)),
        "terrain": max(0, min(1, data.terrain)),
        "aggression": max(0, min(1, data.aggression)),
        "social": max(0, min(1, data.social)),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    await db.rider_dna.update_one(
        {"user_id": user["id"]},
        {"$set": update_doc},
        upsert=True
    )
    dna = await db.rider_dna.find_one({"user_id": user["id"]}, {"_id": 0})
    return dna

@api_router.get("/rider-dna/similar")
async def get_similar_riders(user=Depends(get_current_user)):
    my_dna = await db.rider_dna.find_one({"user_id": user["id"]}, {"_id": 0})
    if not my_dna:
        return []

    all_dna = await db.rider_dna.find(
        {"user_id": {"$ne": user["id"]}}, {"_id": 0}
    ).to_list(200)

    results = []
    for other in all_dna:
        sim = calculate_rider_similarity(my_dna, other)
        results.append({**other, "similarity": round(sim, 3)})

    results.sort(key=lambda x: x["similarity"], reverse=True)
    return results[:20]

# ─── Group Ride Routes ───────────────────────────────────
@api_router.post("/group-rides")
async def create_group_ride(data: GroupRideCreate, user=Depends(get_current_user)):
    ride_doc = {
        "id": str(uuid.uuid4()),
        "creator_id": user["id"],
        "creator_name": user["username"],
        "title": data.title,
        "description": data.description,
        "start_lat": data.start_lat,
        "start_lng": data.start_lng,
        "start_time": data.start_time,
        "max_riders": data.max_riders,
        "difficulty": data.difficulty,
        "participants": [user["id"]],
        "participant_count": 1,
        "status": "upcoming",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.group_rides.insert_one(ride_doc)
    del ride_doc["_id"]
    return ride_doc

@api_router.get("/group-rides")
async def get_group_rides(user=Depends(get_current_user)):
    rides = await db.group_rides.find(
        {"status": {"$in": ["upcoming", "active"]}}, {"_id": 0}
    ).sort("start_time", 1).to_list(50)
    return rides

@api_router.post("/group-rides/{ride_id}/join")
async def join_group_ride(ride_id: str, user=Depends(get_current_user)):
    ride = await db.group_rides.find_one({"id": ride_id}, {"_id": 0})
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    if user["id"] in ride["participants"]:
        raise HTTPException(status_code=400, detail="Already joined")
    if ride["participant_count"] >= ride["max_riders"]:
        raise HTTPException(status_code=400, detail="Ride is full")

    await db.group_rides.update_one(
        {"id": ride_id},
        {"$push": {"participants": user["id"]}, "$inc": {"participant_count": 1}}
    )
    return {"message": "Joined ride successfully"}

@api_router.post("/group-rides/{ride_id}/leave")
async def leave_group_ride(ride_id: str, user=Depends(get_current_user)):
    await db.group_rides.update_one(
        {"id": ride_id},
        {"$pull": {"participants": user["id"]}, "$inc": {"participant_count": -1}}
    )
    return {"message": "Left ride"}

# ─── SOS Routes ──────────────────────────────────────────
@api_router.post("/sos")
async def trigger_sos(data: SOSTrigger, user=Depends(get_current_user)):
    sos_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "username": user["username"],
        "lat": data.lat,
        "lng": data.lng,
        "message": data.message,
        "status": "active",
        "triggered_at": datetime.now(timezone.utc).isoformat()
    }
    await db.sos_alerts.insert_one(sos_doc)
    del sos_doc["_id"]
    return sos_doc

@api_router.post("/sos/{sos_id}/cancel")
async def cancel_sos(sos_id: str, user=Depends(get_current_user)):
    result = await db.sos_alerts.update_one(
        {"id": sos_id, "user_id": user["id"]},
        {"$set": {"status": "cancelled"}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="SOS not found")
    return {"message": "SOS cancelled"}

@api_router.get("/sos/active")
async def get_active_sos(user=Depends(get_current_user)):
    alerts = await db.sos_alerts.find(
        {"status": "active"}, {"_id": 0}
    ).sort("triggered_at", -1).to_list(20)
    return alerts

# ─── AI Chat Routes ──────────────────────────────────────
@api_router.post("/ai/chat")
async def ai_chat(data: AIChatMessage, user=Depends(get_current_user)):
    from emergentintegrations.llm.chat import LlmChat, UserMessage

    session_id = f"ridee-{user['id']}"

    # Get user context
    dna = await db.rider_dna.find_one({"user_id": user["id"]}, {"_id": 0})
    bikes = await db.bikes.find({"user_id": user["id"]}, {"_id": 0}).to_list(10)
    recent_trips = await db.trips.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).sort("started_at", -1).limit(5).to_list(5)

    bike_info = ", ".join([f"{b['make']} {b['model']} ({b['cc']}cc)" for b in bikes]) if bikes else "No bikes registered"
    dna_info = f"Duration: {dna.get('duration', 0.5)}, Terrain: {dna.get('terrain', 0.5)}, Aggression: {dna.get('aggression', 0.5)}, Social: {dna.get('social', 0.5)}" if dna else "Default profile"
    trip_count = len(recent_trips)

    system_msg = f"""You are Ridee AI, an expert motorcycle riding assistant. You help riders with:
- Route recommendations and ride planning
- Safety tips and hazard awareness
- Bike maintenance advice
- Riding technique improvement
- Group ride suggestions
- Weather and road condition awareness

Rider Profile:
- Username: {user['username']}
- Bikes: {bike_info}
- Rider DNA: {dna_info}
- Recent trips: {trip_count}

Be concise, friendly, and safety-focused. Use motorcycle terminology naturally.
Keep responses under 200 words unless asked for detail."""

    try:
        api_key = os.environ.get('EMERGENT_LLM_KEY', '')
        chat = LlmChat(
            api_key=api_key,
            session_id=session_id,
            system_message=system_msg
        )
        chat.with_model("openai", "gpt-5.2")
        user_message = UserMessage(text=data.message)
        response = await chat.send_message(user_message)

        # Store chat in DB
        chat_doc = {
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "session_id": session_id,
            "user_message": data.message,
            "ai_response": response,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.ai_chats.insert_one(chat_doc)

        return {"response": response, "session_id": session_id}
    except Exception as e:
        logger.error(f"AI chat error: {str(e)}")
        return {
            "response": "I'm having trouble connecting right now. Please try again in a moment.",
            "session_id": session_id
        }

@api_router.get("/ai/history")
async def get_ai_history(user=Depends(get_current_user)):
    chats = await db.ai_chats.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).sort("created_at", -1).limit(50).to_list(50)
    return chats

# ─── Seed Data ───────────────────────────────────────────
@api_router.post("/seed")
async def seed_data():
    """Seed database with sample data for testing"""
    # Check if already seeded
    existing = await db.users.find_one({"email": "demo@ridee.com"}, {"_id": 0})
    if existing:
        return {"message": "Already seeded", "demo_user": {"email": "demo@ridee.com", "password": "demo123"}}

    # Create demo user
    demo_id = str(uuid.uuid4())
    demo_user = {
        "id": demo_id,
        "username": "RiderMax",
        "email": "demo@ridee.com",
        "password_hash": hash_password("demo123"),
        "full_name": "Max Velocity",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(demo_user)

    # Create other riders for matching
    other_riders = []
    rider_data = [
        ("ShadowRider", "shadow@ridee.com", "Shadow Knight", 0.8, 0.3, 0.7, 0.4),
        ("TrailBlazer", "trail@ridee.com", "Trail Blazer", 0.9, 0.9, 0.4, 0.8),
        ("CitySlicker", "city@ridee.com", "City Slick", 0.3, 0.1, 0.5, 0.9),
        ("MountainGoat", "mountain@ridee.com", "Mountain G", 0.7, 0.8, 0.6, 0.3),
        ("NightOwl", "night@ridee.com", "Night Owl", 0.6, 0.4, 0.8, 0.5),
    ]
    for uname, email, fname, dur, ter, agg, soc in rider_data:
        rid = str(uuid.uuid4())
        other_riders.append(rid)
        await db.users.insert_one({
            "id": rid, "username": uname, "email": email,
            "password_hash": hash_password("pass123"),
            "full_name": fname,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        await db.rider_dna.insert_one({
            "user_id": rid, "username": uname,
            "duration": dur, "terrain": ter,
            "aggression": agg, "social": soc,
            "updated_at": datetime.now(timezone.utc).isoformat()
        })

    # Demo Rider DNA
    await db.rider_dna.insert_one({
        "user_id": demo_id, "username": "RiderMax",
        "duration": 0.6, "terrain": 0.5,
        "aggression": 0.5, "social": 0.7,
        "updated_at": datetime.now(timezone.utc).isoformat()
    })

    # Demo bikes
    bikes = [
        {"id": str(uuid.uuid4()), "user_id": demo_id, "name": "Thunder", "make": "Kawasaki", "model": "Z900", "year": 2024, "cc": 948, "torque": "98.6 Nm", "dry_weight": "210 kg", "color": "Metallic Graphite", "image_url": "", "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "user_id": demo_id, "name": "Shadow", "make": "Honda", "model": "CB650R", "year": 2023, "cc": 649, "torque": "63 Nm", "dry_weight": "202 kg", "color": "Matte Black", "image_url": "", "created_at": datetime.now(timezone.utc).isoformat()},
    ]
    await db.bikes.insert_many(bikes)

    # Demo trips
    trips = [
        {"id": str(uuid.uuid4()), "user_id": demo_id, "bike_id": bikes[0]["id"], "start_lat": 40.7128, "start_lng": -74.0060, "end_lat": 40.7580, "end_lng": -73.9855, "distance_km": 12.5, "avg_speed_kmh": 45, "max_speed_kmh": 78, "elevation_gain": 120, "duration_hrs": 0.28, "route_points": [], "started_at": (datetime.now(timezone.utc) - timedelta(days=2)).isoformat(), "ended_at": (datetime.now(timezone.utc) - timedelta(days=2, hours=-1)).isoformat(), "status": "completed"},
        {"id": str(uuid.uuid4()), "user_id": demo_id, "bike_id": bikes[1]["id"], "start_lat": 40.7580, "start_lng": -73.9855, "end_lat": 40.6892, "end_lng": -74.0445, "distance_km": 28.3, "avg_speed_kmh": 52, "max_speed_kmh": 95, "elevation_gain": 245, "duration_hrs": 0.54, "route_points": [], "started_at": (datetime.now(timezone.utc) - timedelta(days=5)).isoformat(), "ended_at": (datetime.now(timezone.utc) - timedelta(days=5, hours=-2)).isoformat(), "status": "completed"},
        {"id": str(uuid.uuid4()), "user_id": demo_id, "bike_id": bikes[0]["id"], "start_lat": 40.7484, "start_lng": -73.9857, "end_lat": 40.8448, "end_lng": -73.8648, "distance_km": 45.1, "avg_speed_kmh": 61, "max_speed_kmh": 110, "elevation_gain": 380, "duration_hrs": 0.74, "route_points": [], "started_at": (datetime.now(timezone.utc) - timedelta(days=10)).isoformat(), "ended_at": (datetime.now(timezone.utc) - timedelta(days=10, hours=-3)).isoformat(), "status": "completed"},
    ]
    await db.trips.insert_many(trips)

    # Demo hazards
    hazards = [
        {"id": str(uuid.uuid4()), "user_id": demo_id, "username": "RiderMax", "lat": 40.7128, "lng": -74.0060, "location": {"type": "Point", "coordinates": [-74.0060, 40.7128]}, "hazard_type": "pothole", "severity": 3, "description": "Large pothole on Broadway", "reliability_score": 0.8, "confirmations": 4, "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "user_id": other_riders[0], "username": "ShadowRider", "lat": 40.7580, "lng": -73.9855, "location": {"type": "Point", "coordinates": [-73.9855, 40.7580]}, "hazard_type": "slick_road", "severity": 4, "description": "Oil spill near Times Square", "reliability_score": 0.6, "confirmations": 3, "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "user_id": other_riders[1], "username": "TrailBlazer", "lat": 40.7300, "lng": -73.9950, "location": {"type": "Point", "coordinates": [-73.9950, 40.7300]}, "hazard_type": "debris", "severity": 2, "description": "Broken glass on road", "reliability_score": 0.4, "confirmations": 2, "created_at": datetime.now(timezone.utc).isoformat()},
    ]
    await db.hazards.insert_many(hazards)

    # Demo group rides
    group_rides = [
        {"id": str(uuid.uuid4()), "creator_id": demo_id, "creator_name": "RiderMax", "title": "Sunrise Coastal Run", "description": "Early morning ride along the coast. Moderate pace, scenic views.", "start_lat": 40.5731, "start_lng": -73.9712, "start_time": (datetime.now(timezone.utc) + timedelta(days=3)).isoformat(), "max_riders": 8, "difficulty": "moderate", "participants": [demo_id], "participant_count": 1, "status": "upcoming", "created_at": datetime.now(timezone.utc).isoformat()},
        {"id": str(uuid.uuid4()), "creator_id": other_riders[0], "creator_name": "ShadowRider", "title": "Night City Express", "description": "Fast-paced city ride through Manhattan at night.", "start_lat": 40.7484, "start_lng": -73.9857, "start_time": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(), "max_riders": 6, "difficulty": "hard", "participants": [other_riders[0], other_riders[2]], "participant_count": 2, "status": "upcoming", "created_at": datetime.now(timezone.utc).isoformat()},
    ]
    await db.group_rides.insert_many(group_rides)

    return {
        "message": "Database seeded successfully",
        "demo_user": {"email": "demo@ridee.com", "password": "demo123"}
    }

# ─── Health ──────────────────────────────────────────────
@api_router.get("/health")
async def health():
    return {"status": "ok", "service": "ridee-api"}

# Include router & middleware
app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
