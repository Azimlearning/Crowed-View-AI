# Venue Intelligence AI - System Technical Breakdown

**Document Purpose:** Technical overview for project update meeting with technical advisor  
**Project Status:** TRL 3 Prototype  
**Last Updated:** February 2026

> **Historical document.** It describes the system as it stood in February 2026 (for example, seats were circles then). For current behaviour and setup, see the [README](../README.md).

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Technology Stack](#technology-stack)
3. [System Architecture](#system-architecture)
4. [User Flow](#user-flow)
5. [Core Functions & Features](#core-functions--features)
6. [Data Flow](#data-flow)
7. [API Endpoints](#api-endpoints)
8. [Configuration System](#configuration-system)
9. [Detection Algorithm](#detection-algorithm)
10. [Current Limitations](#current-limitations)
11. [Future Enhancements](#future-enhancements)

---

## Executive Summary

**Venue Intelligence AI** is a proof-of-concept system that uses computer vision and AI to monitor seat occupancy in real-time and provide operational recommendations. The system combines:

- **YOLOv8-Nano** for person detection (Webcam, RTSP, or Video)
- **FastAPI** backend with OpenRouter integration
- **React** dashboard for real-time digital twin visualization
- **Google Gemini (via OpenRouter)** for AI-generated operational and energy insights

The system operates at **TRL 3** (Technology Readiness Level 3), demonstrating feasibility in a controlled environment.

---

## Technology Stack

### Backend Stack

| Component | Technology | Version | Purpose |
|-----------|-----------|---------|---------|
| **Framework** | FastAPI | 0.104.1 | REST API server |
| **ASGI Server** | Uvicorn | 0.24.0 | Production ASGI server |
| **Computer Vision** | Ultralytics YOLOv8 | 8.1.0 | Person detection model |
| **Image Processing** | OpenCV | ≥4.10.0 | Camera capture & image manipulation |
| **AI Integration** | OpenAI / OpenRouter | 1.0.0+ | Gemini (via OpenRouter) client |
| **Data Validation** | Pydantic | ≥2.9.0 | Request/response models |
| **Environment Config** | python-dotenv | 1.0.0 | Environment variable management |
| **Language** | Python | 3.12+ | Backend programming language |

### Frontend Stack

| Component | Technology | Version | Purpose |
|-----------|-----------|---------|---------|
| **Framework** | React | 18.2.0 | UI framework |
| **Build Tool** | Vite | 5.0.0 | Development server & bundler |
| **HTTP Client** | Axios | 1.6.0 | API communication |
| **Language** | JavaScript (JSX) | ES6+ | Frontend programming |

### AI/ML Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| **Object Detection** | YOLOv8-Nano | Person detection (class 0 from COCO dataset) |
| **LLM** | Google Gemini (via OpenRouter) | Operational & energy suggestion generation |
| **Model Size** | ~6MB | YOLOv8-Nano checkpoint |

### Infrastructure

- **Camera:** Webcam (640×480 resolution)
- **Deployment:** Local development environment
- **Communication:** HTTP REST API (polling-based)
- **Data Storage:** In-memory (no persistence)

---

## System Architecture

### High-Level Architecture

```
┌─────────────────┐         HTTP REST API         ┌─────────────────┐
│                 │◄──────────────────────────────►│                 │
│  React Frontend │         (Polling 5s)          │  FastAPI Backend│
│   (Port 5173)   │                                │   (Port 8000)   │
│                 │                                │                 │
└─────────────────┘                                └────────┬────────┘
                                                           │
                                                           │ Thread
                                                           │
                                                    ┌──────▼──────┐
                                                    │             │
                                                    │ VisionEngine │
                                                    │             │
                                                    │ ┌─────────┐ │
                                                    │ │ YOLOv8  │ │
                                                    │ │  Model  │ │
                                                    │ └────┬────┘ │
                                                    │      │      │
                                                    │ ┌────▼────┐ │
                                                    │ │ Webcam  │ │
                                                    │ │ (640x480)│ │
                                                    │ └─────────┘ │
                                                    └─────────────┘
                                                           │
                                                           │ API Call
                                                           │
                                                    ┌──────▼──────────┐
                                                    │                 │
                                                    │  Gemini API     │
                                                    │  (Suggestions)  │
                                                    │                 │
                                                    └─────────────────┘
```

### Component Breakdown

#### 1. **Frontend (React Dashboard)**
- **Location:** `frontend/src/`
- **Key Components:**
  - `App.jsx` - Root component
  - `Dashboard.jsx` - Main dashboard with zone stats and seat grid
  - `SeatGrid.jsx` - Visual representation of seats
  - `api.js` - API client functions

#### 2. **Backend (FastAPI Server)**
- **Location:** `backend/`
- **Key Files:**
  - `app.py` - FastAPI application and endpoints
  - `vision_engine.py` - Computer vision processing engine
  - `models.py` - Pydantic data models

#### 3. **Configuration Files**
- **Location:** `data/`
- **Files:**
  - `seating_map.json` - Seat coordinates and zone mapping
  - `config.json` - Event configuration and thresholds

#### 4. **Documentation**
- **Location:** `docs/`
- **Contents:** Project findings, AI agent plans, and progress tracking.

---

## User Flow

### Primary User Flow: Monitoring & Getting Suggestions

```
1. System Startup
   ├─ Backend starts → Loads YOLOv8 model (~6MB download on first run)
   ├─ Opens webcam (tries indices 0, 1, 2)
   ├─ Loads seating map and configuration
   └─ Starts detection loop in background thread

2. Frontend Initialization
   ├─ React app loads at http://localhost:5173
   ├─ Dashboard component mounts
   └─ Begins polling backend every 5 seconds

3. Detection Cycle (Every 7 seconds)
   ├─ Capture frame from Source (640×480)
   ├─ Run YOLOv8 inference → Detect persons (class 0)
   ├─ For each seat:
   │   ├─ Check area overlap percentage
   │   └─ Update temporal confirmation status:
   │       ├─ **Occupancy**: 60% overlap sustained for 30s
   │       └─ **Vacancy**: 20 min grace period after person leaves
   └─ Update actionable flags (bypassed in Testing Mode)

4. Dashboard Display
   ├─ Frontend polls /api/seats and /api/zones
   ├─ Displays seat status:
   │   ├─ 🟢 Green = Occupied
   │   ├─ 🔴 Red = Empty
   │   └─ 🟠 Orange = Actionable (empty > threshold)
   └─ Shows zone statistics in sidebar

5. User Interaction: Get AI Suggestions
   ├─ User clicks on orange (actionable) seat
   ├─ Frontend calls POST /api/suggestions with zone_name
   ├─ Backend:
   │   ├─ Calculates zone statistics
   │   ├─ Calls Gemini API with context
   │   └─ Returns 2-3 suggestions
   └─ Modal displays suggestions to user
```

### Debug Flow: Testing Seat Positions

```
1. User opens http://localhost:8000/api/debug-seat-map
2. Backend returns PNG image with:
   ├─ Seat circles drawn at configured coordinates
   ├─ Color-coded by status (green/red/orange)
   └─ Seat IDs labeled
3. User adjusts seating_map.json if needed
4. Restart backend to apply changes
```

---

## Core Functions & Features

### 1. Real-Time Seat Detection

**Function:** `VisionEngine.compute_seat_overlap()`
- Calculates the intersection area between person bounding boxes and pre-defined seat rectangles.
- Returns an overlap percentage (0.0 to 1.0).
- Supports multiple person detections contributing to a single seat area.

**Function:** `VisionEngine.update_seat_status()`
- Sustained Overlap Rule: Requires 60% overlap (`occupancy_overlap_threshold`) sustained for 30 seconds (`occupancy_confirmation_seconds`) before marking a seat as "Occupied".
- Vacancy Grace Period: 20-minute timer (`vacancy_grace_period_minutes`) starts when overlap drops below threshold. Status remains "Occupied" until timer expires or overlap returns.
- Testing Mode: Bypasses all temporal confirmation for instant status updates.

### 2. Stability Counter System

**Function:** `VisionEngine.update_seat_status()`
- Prevents flickering and transient detections via temporal confirmation.
- **Occupancy Delay:** 30 seconds of sustained overlap.
- **Vacancy Delay:** 20 minute grace period (configurable).
- **Trade-off:** Focuses on high-confidence occupancy for long-duration events rather than instant reactions.

### 3. Time-Based Actionable Flagging

**Function:** `VisionEngine.update_actionable_flags()`
- Tracks `last_empty_time` for each seat
- Compares empty duration against zone-specific threshold:
  - VIP zone: 10 minutes
  - Standard zone: 15 minutes
- Sets `is_actionable = True` when threshold exceeded

### 4. AI-Powered Suggestions

**Function:** `app.get_suggestions()` (POST endpoint)
- Collects zone statistics (empty percentage, average duration).
- Constructs prompt with event context and specific request for **Energy Sustainability** and **Smart Venue Management** insights.
- Calls Gemini via OpenRouter.
- Parses response into exactly 3 categorized actionable suggestions (e.g., [Energy], [Venue]).
- Returns formatted suggestions to frontend.

### 5. Zone Statistics Aggregation

**Function:** `app.get_zones()` (GET endpoint)
- Calculates per-zone metrics:
  - Total seats
  - Occupied seats
  - Empty seats
  - Actionable seats
  - Empty percentage
- Updates in real-time as detection runs

### 6. Debug Visualization

**Function:** `VisionEngine.get_debug_frame_png()`
- Captures last processed frame
- Draws circles at seat coordinates
- Color-codes by status
- Labels seat IDs
- Returns PNG bytes for browser display

---

## Data Flow

### Detection Data Flow

```
Webcam/Video Frame (640×480)
    ↓
YOLOv8 Inference
    ↓
Person Detections [(x1,y1,x2,y2), ...]
    ↓
For each Seat:
    ├─ Compute Area Overlap %
    └─ Update Temporal Logic
    ↓
After Temporal Confirmation:
    ├─ Update seat.status (Occupied/Empty)
    ├─ Update last_empty_time
    └─ Check actionable threshold
    ↓
In-Memory Seat Objects (thread-safe)
    ↓
API Endpoints (/api/seats, /api/zones)
    ↓
Frontend Polling (every 5s)
    ↓
React State Update
    ↓
UI Re-render
```

### Suggestion Request Flow

```
User clicks actionable seat
    ↓
Frontend: POST /api/suggestions {zone_name: "VIP"}
    ↓
Backend:
    ├─ Load zone data
    ├─ Calculate statistics:
    │   ├─ Empty percentage
    │   ├─ Average empty duration
    │   └─ Actionable seat count
    ├─ Load event_type from config.json
    └─ Construct Gemini prompt
    ↓
Gemini API Call
    ↓
Parse response (2-3 suggestions)
    ↓
Return SuggestionResponse
    ↓
Frontend displays modal
```

---

## API Endpoints

### Base URL: `http://localhost:8000`

| Method | Endpoint | Description | Request Body | Response |
|--------|----------|-------------|--------------|----------|
| `GET` | `/` | Health check | None | `{message, status}` |
| `GET` | `/api/seats` | Get all seat statuses | None | `SeatStatusResponse` |
| `GET` | `/api/zones` | Get zone statistics | None | `ZoneStatsResponse[]` |
| `GET` | `/api/debug-seat-map` | Debug visualization | None | PNG image |
| `POST` | `/api/suggestions` | Get AI suggestions | `{zone_name: string}` | `SuggestionResponse` |

### Response Models

**SeatStatusResponse:**
```json
{
  "seats": [
    {
      "id": "vip_1",
      "x": 100,
      "y": 150,
      "zone": "VIP",
      "status": "Occupied",
      "stability_counter": 3,
      "last_empty_time": null,
      "is_actionable": false
    }
  ]
}
```

**ZoneStatsResponse:**
```json
{
  "zone_name": "VIP",
  "total_seats": 3,
  "occupied_seats": 2,
  "empty_seats": 1,
  "actionable_seats": 0,
  "empty_percentage": 33.33
}
```

**SuggestionResponse:**
```json
{
  "zone_name": "VIP",
  "suggestions": [
    "Consider reassigning guests from Standard to VIP",
    "Offer VIP upgrade to waiting list attendees"
  ],
  "empty_percentage": 33.33,
  "empty_duration_minutes": 12.5
}
```

---

## Configuration System

### Event Configuration (`data/config.json`)

```json
{
  "event_type": "Conference",
  "zones": [
    {"name": "VIP", "empty_threshold_minutes": 10},
    {"name": "Standard", "empty_threshold_minutes": 15}
  ],
  "detection_interval_seconds": 7,
  "occupancy_overlap_threshold": 0.6,
  "occupancy_confirmation_seconds": 30,
  "vacancy_grace_period_minutes": 20,
  "person_detection_confidence_threshold": 0.3
}
```

**Configuration Parameters:**
- `event_type`: Used in AI prompt context
- `zones`: Zone-specific empty duration thresholds
- `detection_interval_seconds`: Loop interval
- `occupancy_overlap_threshold`: Required overlap (0.6 = 60%)
- `occupancy_confirmation_seconds`: Time to confirm occupancy (30s)
- `vacancy_grace_period_minutes`: Grace period before empty (20m)

### Seating Map (`data/seating_map.json`)

```json
{
  "zones": [
    {
      "name": "VIP",
      "seats": [
        {"id": "vip_1", "x": 100, "y": 150},
        {"id": "vip_2", "x": 200, "y": 150}
      ]
    }
  ]
}
```

**Coordinate System:**
- Camera resolution: 640×480 pixels
- Seat coordinates are in camera pixel space
- `x`: 0-640 (horizontal)
- `y`: 0-480 (vertical)
- Detection uses circular radius around (x, y) point

### Environment Variables (`.env`)

```
OPENROUTER_API_KEY=your_api_key_here
CAMERA_INDEX=0  # Optional: force specific camera index
```

---

## Detection Algorithm

### Step-by-Step Detection Process

1. **Frame Capture**
   - Capture frame from source (Webcam, RTSP, or Video)
   - Resize to 640×480 for consistency

2. **Person Detection**
   - Run YOLOv8-Nano inference on frame
   - ROI-based detection: Focus on areas containing seats to optimize CPU
   - Motion-skip Optimization: Skip YOLO if scene is static (every ~30s force)

3. **Seat Occupancy Check**
   For each seat:
   ```
   intersection_area = area(seat_rect ∩ person_bboxes)
   overlap = intersection_area / seat_area
   ```

4. **Temporal Confirmation**
   ```
   If status == "Empty":
       If overlap >= 0.6 sustain for 30s:
           status = "Occupied"
           reset vacancy timers
   
   If status == "Occupied":
       If overlap < 0.6 start vacancy timer:
           After 20m grace period:
               status = "Empty"
               last_empty_time = now()
   ```

5. **Actionable Flag Update**
   - Compare `last_empty_time` against zone thresholds.
   - Instantly actionable in Testing Mode.

### Performance Characteristics

- **Detection Interval:** 7 seconds (configurable)
- **Stability Delay:** ~21 seconds (3 scans × 7s)
- **CPU Usage:** Moderate (YOLOv8-Nano optimized for CPU)
- **Memory:** Low (~6MB model + frame buffers)
- **Latency:** Near real-time (5-7 second polling)

---

## Current Limitations

### TRL 3 Prototype Constraints

1. **Single Camera Support**
   - Only one webcam can be used
   - No multi-camera fusion

2. **Manual Seat Mapping**
   - Seat coordinates must be manually configured
   - No automatic calibration or detection

3. **Person Detection Only**
   - No facial recognition
   - Cannot identify specific individuals
   - Only detects presence/absence

4. **No Data Persistence**
   - All data stored in-memory
   - No database or historical records
   - Data lost on restart

5. **Local Deployment Only**
   - Runs on single machine
   - No cloud deployment
   - No distributed architecture

6. **Polling-Based Updates**
   - Frontend polls every 5 seconds
   - No WebSocket for real-time push
   - Higher latency than push-based systems

7. **Limited Error Handling**
   - Basic error messages
   - No retry logic for API failures
   - Camera failures may crash system

8. **Fixed Resolution**
   - Hardcoded 640×480 camera resolution
   - Not optimized for different camera capabilities

---

## Future Enhancements

### Short-Term (TRL 4-5)

1. **Multiple Camera Support**
   - Support for multiple webcams
   - Camera fusion for overlapping views
   - Unified seat mapping across cameras

2. **WebSocket Integration**
   - Real-time push updates to frontend
   - Eliminate polling overhead
   - Lower latency for status changes

3. **Database Persistence**
   - SQLite/PostgreSQL for historical data
   - Seat status history tracking
   - Analytics and reporting capabilities

4. **Automatic Calibration**
   - Computer vision-based seat detection
   - Automatic coordinate mapping
   - Reduced manual configuration

### Medium-Term (TRL 6-7)

5. **Historical Analytics Dashboard**
   - Occupancy trends over time
   - Zone utilization reports
   - Peak time analysis

6. **Multi-Event Support**
   - Event switching without restart
   - Event-specific configurations
   - Historical event comparison

7. **Enhanced AI Features**
   - Predictive occupancy modeling
   - Anomaly detection
   - Custom suggestion templates

8. **Improved Detection**
   - Higher resolution support
   - Multi-person per seat detection
   - Confidence scoring

### Long-Term (TRL 8-9)

9. **Cloud Deployment**
   - Scalable cloud infrastructure
   - Multi-venue support
   - Remote monitoring capabilities

10. **Advanced Features**
    - Facial recognition (optional)
    - Guest identification
    - Access control integration
    - Mobile app support

---

## Technical Metrics

### Current Performance

- **Detection Accuracy:** ~95% (estimated, depends on lighting/angle)
- **False Positive Rate:** Low (due to stability counter)
- **False Negative Rate:** Moderate (depends on detection radius)
- **Response Time:** 5-7 seconds (polling interval)
- **CPU Usage:** 20-40% (on modern CPU)
- **Memory Usage:** ~200-300 MB

### Scalability Limits

- **Max Seats:** ~100-200 (before performance degradation)
- **Concurrent Users:** Limited by single backend instance
- **Camera Count:** 1 (current limitation)

---

## Development Environment

### Setup Requirements

- **Python:** 3.8+ (3.13 supported with updated Pydantic)
- **Node.js:** 16+
- **OS:** Windows/Linux/macOS
- **Hardware:** Webcam, modern CPU (GPU optional)

### Dependencies

**Backend:** See `requirements.txt`  
**Frontend:** See `frontend/package.json`

### Running the System

1. **Backend:**
   ```bash
   cd backend
   python app.py
   # Or: uvicorn backend.app:app --reload --host 127.0.0.1 --port 8000
   ```

2. **Frontend:**
   ```bash
   cd frontend
   npm run dev
   ```

3. **Access:**
   - Dashboard: http://localhost:5173
   - API Docs: http://localhost:8000/docs
   - Debug View: http://localhost:8000/api/debug-seat-map

---

## Security Considerations

### Current Security Posture

- **API Authentication:** None (local development only)
- **CORS:** Configured for localhost only
- **API Keys:** Stored in `.env` (not committed)
- **Input Validation:** Pydantic models provide validation
- **Error Messages:** May expose internal details

### Security Recommendations for Production

1. Implement API authentication (JWT/OAuth)
2. Add rate limiting
3. Sanitize error messages
4. Use HTTPS in production
5. Secure API key storage (secrets management)
6. Add input sanitization
7. Implement CORS whitelist

---

## Conclusion

The Venue Intelligence AI system demonstrates a functional TRL 3 prototype with core capabilities for real-time seat monitoring and AI-powered operational suggestions. The architecture is modular and extensible, with clear separation between frontend, backend, and vision processing components.

**Key Strengths:**
- Lightweight, CPU-optimized detection
- Real-time visualization
- AI integration for actionable insights
- Configurable thresholds and zones

**Areas for Improvement:**
- Data persistence
- Multi-camera support
- Real-time communication (WebSocket)
- Production-ready security

The system provides a solid foundation for advancing to higher TRL levels with the enhancements outlined above.

---

**Document Version:** 1.0  
**Prepared For:** Technical Advisor Meeting  
**Date:** February 2026
