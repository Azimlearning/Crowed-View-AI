# CrowdView AI Demo Mode Instructions

This guide explains how to switch between the live webcam feed and the pre-recorded demo video.

## Prerequisites
- The backend must be running (`python app.py`).
- The demo video `CrowedView-Demo-vid.mp4` must exist in the `demo-video/` folder.

## Switching Modes via API

You can switch the video source dynamically while `python app.py` is running. Open a **new terminal window** and run the following commands:

### Option 1: Using PowerShell (Recommended on Windows)

**Switch to Video Mode (Demo):**
```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:8000/api/source" -Body '{"source": "video"}' -ContentType "application/json"
```

**Switch to Camera Mode (Live):**
```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:8000/api/source" -Body '{"source": "camera"}' -ContentType "application/json"
```

### Option 2: Using Command Prompt / Git Bash / Mac

PowerShell has a known bug where it strips the `\"` escape characters from `curl` JSON payloads, causing server errors. If you are not using PowerShell, you can use standard cURL:

**Switch to Video Mode (Demo):**
```bash
curl -X POST "http://localhost:8000/api/source" -H "Content-Type: application/json" -d "{\"source\": \"video\"}"
```

**Switch to Camera Mode (Live):**
```bash
curl -X POST "http://localhost:8000/api/source" -H "Content-Type: application/json" -d "{\"source\": \"camera\"}"
```

### Check Current Source
```powershell
# PowerShell
Invoke-RestMethod -Method Get -Uri "http://localhost:8000/api/source"

# cURL
curl http://localhost:8000/api/source
```

## How it works
- **Area-Based Detection**: Instead of simple radius checks, the system computes the actual pixel-overlap between person bounding boxes and seat rectangles (60% threshold).
- **Temporal Confirmation**: To avoid false positives from people walking past, occupancy is only confirmed after 30 seconds of sustained detection.
- **Vacancy Grace Period**: If a person stands up or leaves briefly, the seat stays "Occupied" for 20 minutes before turning "Empty".
- **Video Looping**: When the video reaches the end, the backend automatically restarts it from the first frame.
- **Real Detection**: The system runs the actual YOLOv8 detection on the video frames, so you will see real-time "Occupied" and "Empty" updates on your dashboard based on the video content.

## IP Camera (RTSP) Integration
If you have an IP camera (e.g., Imou Ranger 2), you can use it by setting the following in your `.env`:
```bash
RTSP_URL=rtsp://admin:SAFETY_CODE@DEVICE_IP:554/cam/realmonitor?channel=1&subtype=0
RTSP_TRANSPORT=tcp  # or udp
```
The system will prefer the RTSP stream over local webcam/video if `RTSP_URL` is present.
