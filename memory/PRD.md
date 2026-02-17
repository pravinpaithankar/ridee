# Ridee - Motorcycle Riding Platform PRD

## Overview
Ridee is a comprehensive motorcycle riding platform that combines real-time HUD display, trip tracking, social rider matching, crowdsourced safety features, and AI-powered ride recommendations into a single mobile application.

## Tech Stack
- **Frontend**: Expo React Native (SDK 54) with expo-router, react-native-reanimated
- **Backend**: FastAPI (Python) with JWT authentication
- **Database**: MongoDB with geospatial indexes (2dsphere) for hazard mapping
- **AI**: OpenAI GPT-5.2 via emergentintegrations library (Emergent LLM key)
- **GPS**: expo-location with real-time tracking, Haversine distance (client + server-side)

## Features Implemented

### 1. Authentication (JWT)
- User registration with username, email, password
- Login with JWT token (72-hour expiry)
- Persistent auth via AsyncStorage
- Demo account: demo@ridee.com / demo123

### 2. Home Dashboard
- Ride statistics (total distance, ride time, trips, bikes)
- Quick action shortcuts (Trip History, Group Rides, Find Riders, AI Assistant)
- Recent rides list with stats
- Community stats (riders count, active hazards)
- Pull-to-refresh

### 3. HUD Display (Heads-Up Display)
- Real-time speed display with animated speed ring
- Trip timer (HH:MM:SS format)
- Distance tracker
- Average speed calculator
- Direction indicator (when riding)
- Start/End ride controls
- Pulse animation for active ride state

### 4. Hazard Map
- Crowdsourced hazard reporting (pothole, slick road, debris, construction, animal, other)
- Severity levels (1-5 scale)
- Confirmation system (reliability score based on confirmations)
- Geospatial queries for nearby hazards (MongoDB 2dsphere index)
- Filter chips by hazard type

### 5. Bike Garage
- CRUD operations for motorcycle profiles
- Bike specs: name, make, model, year, cc, torque, dry weight, color
- Visual bike cards with spec badges
- Delete functionality

### 6. Rider DNA Profile
- Four-dimensional behavior vector: Duration, Terrain, Aggression, Social
- Visual progress bars (0-100%)
- Euclidean distance similarity algorithm for rider matching
- HNSW-inspired approach for fast retrieval

### 7. Rider Matching
- Find similar riders based on Rider DNA similarity
- Match percentage display with color coding (>80% green, >60% blue, >40% yellow)
- DNA breakdown for each matched rider
- Sorted by similarity score

### 8. Group Rides
- Create group rides with title, description, difficulty, max riders
- Join/leave functionality
- Difficulty levels: Easy, Moderate, Hard, Extreme
- Participant count tracking

### 9. SOS Emergency System
- Multi-tier emergency communication display:
  - Tier 1: Server Relay (Primary)
  - Tier 2: Wi-Fi Direct Mesh
  - Tier 3: Bluetooth LE P2P
- Animated SOS button with haptic feedback
- Active SOS status with cancel option

### 10. AI Ride Assistant
- OpenAI GPT-5.2 powered chat
- Context-aware (knows rider's bikes, DNA, recent trips)
- Suggestion chips for quick queries
- Chat history persistence
- Personalized ride recommendations

### 11. Trip History
- Complete ride log with date, status, distance, avg/max speed, elevation
- Status indicators (Completed, Active)

### 12. Profile & Settings
- User profile display
- Rider DNA visualization
- Quick action shortcuts
- Logout functionality

## Design System
- **Theme**: Dark HUD (#0F0F0F background, #CCFF00 Electric Lime accent)
- **Typography**: System font with tabular numerals, weight 400-900
- **Components**: Cards (#1A1A1A), Buttons (56px height), Inputs (56px height)
- **Touch targets**: 44px minimum, 56px preferred for gloved hands
- **Icons**: @expo/vector-icons (MaterialCommunityIcons)

## API Endpoints
All prefixed with `/api`:
- `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- `GET /dashboard`
- `GET/POST/DELETE /bikes`
- `POST /trips/start`, `POST /trips/{id}/end`, `GET /trips`, `GET /trips/active`
- `GET/POST /hazards`, `POST /hazards/{id}/confirm`
- `GET/PUT /rider-dna`, `GET /rider-dna/similar`
- `GET/POST /group-rides`, `POST /group-rides/{id}/join`, `POST /group-rides/{id}/leave`
- `POST /sos`, `POST /sos/{id}/cancel`, `GET /sos/active`
- `POST /ai/chat`, `GET /ai/history`
- `POST /seed`, `GET /health`

## Seed Data
- 1 demo user (RiderMax) + 5 other riders with unique DNA profiles
- 2 motorcycles (Kawasaki Z900, Honda CB650R)
- 3 completed trips with distance/speed data
- 3 hazard reports (pothole, slick road, debris)
- 2 upcoming group rides

## Future Enhancements
- Real GPS tracking with expo-location
- Live location sharing via WebSocket
- Push notifications for SOS alerts
- Route recording with elevation profiles
- Premium subscription for advanced analytics
- Feature flag system for regional rollouts
