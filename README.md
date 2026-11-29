<div align="center">

<img src="docs/readme/logo.svg" width="120" alt="CrowdView AI logo">

# CrowdView AI

**See which seats are empty, right now.**<br>
A camera-based seat occupancy dashboard for venue staff, which flags the seats that stay empty and leaves the decision to a person.

<p>
  <a href="https://crowdview-ai.vercel.app"><img src="https://img.shields.io/badge/Live_demo-crowdview--ai.vercel.app-2563EB?style=for-the-badge&logo=vercel&logoColor=white" alt="Live demo: crowdview-ai.vercel.app"></a>
  <a href="https://crowdview-ai.vercel.app/brag.mp4"><img src="https://img.shields.io/badge/Video-21_seconds-F59E0B?style=for-the-badge" alt="Video: 21 seconds"></a>
  <img src="https://img.shields.io/badge/Prototype-TRL_3-64748B?style=for-the-badge" alt="Prototype: TRL 3">
  <img src="https://img.shields.io/badge/Tests-50_passing-2ea44f?style=for-the-badge" alt="Tests 50 passing">
</p>

<sub>built with</sub>

<p>
  <img src="https://img.shields.io/badge/React_18-20232a?style=flat&logo=react&logoColor=61dafb" alt="React 18">
  <img src="https://img.shields.io/badge/Vite_8-646cff?style=flat&logo=vite&logoColor=white" alt="Vite 8">
  <img src="https://img.shields.io/badge/Python-3776ab?style=flat&logo=python&logoColor=white" alt="Python">
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white" alt="FastAPI">
</p>

<p>
  <img src="https://img.shields.io/badge/YOLOv8_Nano-00b4d8?style=flat" alt="YOLOv8 Nano">
  <img src="https://img.shields.io/badge/OpenCV-5c3ee8?style=flat&logo=opencv&logoColor=white" alt="OpenCV">
  <img src="https://img.shields.io/badge/Gemini_via_OpenRouter-8e75b2?style=flat&logo=googlegemini&logoColor=white" alt="Gemini via OpenRouter">
  <img src="https://img.shields.io/badge/SQLite-003b57?style=flat&logo=sqlite&logoColor=white" alt="SQLite">
</p>

<p>
  <img src="https://img.shields.io/badge/pytest-0a9edc?style=flat&logo=pytest&logoColor=white" alt="pytest">
  <img src="https://img.shields.io/badge/Vitest-6e9f18?style=flat&logo=vitest&logoColor=white" alt="Vitest">
  <img src="https://img.shields.io/badge/Vercel-000000?style=flat&logo=vercel&logoColor=white" alt="Vercel">
</p>

<sub>Developed for a pitch presentation at Universiti Teknologi PETRONAS</sub>

</div>

---

Large venues lose value through seats that are paid for, or prized, and sit empty without anyone noticing in time. CrowdView AI watches a camera, checks each mapped seat for a person, and turns the seats that stay empty orange. It can ask Gemini for energy and space suggestions, but it never acts on them: a person always decides.

**Try it: [crowdview-ai.vercel.app](https://crowdview-ai.vercel.app)**. The hosted demo runs entirely in your browser. It replays a recording (faces blurred) with person detections computed beforehand, timers sped up, and hand-written sample suggestions. It uses no camera of yours and calls no AI.

## Watch it

<a href="https://crowdview-ai.vercel.app/brag.mp4"><img src="docs/readme/video-poster.jpg" alt="Video: seats turning red and orange over cafeteria footage" width="100%"></a>

**[Play the 21-second video](https://crowdview-ai.vercel.app/brag.mp4)** ([file in this repo](brag-output/brag.mp4))<br>
<sub>Music: "Happy Beats &amp; Business Moves Vol. 12" by Sascha Ende (<a href="https://ende.app">ende.app</a>), CC BY 4.0.</sub>

## What it does

| | |
|---|---|
| **Seat status** | YOLOv8-Nano finds people; a seat counts as covered when person boxes overlap 60% of it. |
| **No flicker** | Cover must last 30 s before a seat turns occupied, and a vacated seat is held for a 20 minute grace period. |
| **Actionable seats** | A seat empty past its zone's threshold turns orange. Click it for suggestions. |
| **Live analytics** | A short written report on the current state and recent trend. |
| **Layout editor** | Drag, resize, add and delete seats; detect them with OpenCV or Gemini; save named profiles. |
| **Two views** | The camera picture with seat overlays, or a plain floor grid. Press `V` to switch. |
| **Export** | Download the current seat status as CSV. |
| **Testing mode** | Skips every timer, for setting up and demonstrating. |

The thresholds above are the defaults in [`data/config.json`](data/config.json) and can be changed.

## Architecture

```mermaid
flowchart LR
    source["Webcam, RTSP camera<br/>or video file"]
    subgraph web["Browser · React + Vite (5173)"]
        ui["Dashboard, camera overlay,<br/>seat grid, layout editor"]
    end
    subgraph api["backend/ · FastAPI (8000)"]
        app["app.py<br/>REST, WebSocket, MJPEG"]
        engine["vision_engine.py<br/>YOLOv8-Nano + timing rules"]
        logger["db_logger.py"]
    end
    db[("SQLite<br/>seat events")]
    llm["Gemini via OpenRouter"]
    source --> engine
    ui -- "HTTP and WebSocket" --> app
    app --> engine --> logger --> db
    app --> llm
```

Frames are processed on the machine running the backend. OpenRouter receives seat statistics only when you ask for suggestions or analytics, and an image only when you use Gemini seat detection. The hosted demo swaps the backend for [`frontend/src/demo/`](frontend/src/demo/), which ports the same timing rules to JavaScript.

## What has been checked

| What | Result |
|---|---|
| Backend: overlap maths, timing rules, layout and image endpoints | 26 tests pass |
| Frontend: demo replay on the real detections, timing rules, onboarding | 24 tests pass |
| Hosted demo in a headless browser at 1440 × 900 and 390 × 844 | intro, tour, suggestions, export and editor work, no console errors |

## Honest limits

- **Detection accuracy has not been measured.** There is no labelled dataset or user study. YOLOv8-Nano misses people who are partly hidden, small or at the edge of the frame.
- The tests check the rules and the interface, not how often the camera is right.
- One camera, with seats mapped by hand in a 640 × 480 space.
- Analytics history is kept in memory and lost on restart.
- The API has no authentication or rate limiting. It listens on `127.0.0.1` only unless you change `HOST`.
- The demo uses a 40% overlap threshold, tuned to its footage, and shortened timers.

## Run it locally

Requirements: Python 3.10 or newer, Node.js 24 (or 22.22+), and a webcam, RTSP camera or video file. Seat tracking works without any API key.

```bash
git clone https://github.com/Azimlearning/Crowed-View-AI.git && cd Crowed-View-AI

python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # add OPENROUTER_API_KEY for the AI features

cd backend && python app.py       # API on http://127.0.0.1:8000
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev                       # dashboard on http://localhost:5173
```

The YOLO weights download on first run. To see the interface with no backend or camera, run `npm run dev:demo`.

### Settings in `.env`

| Variable | Use |
|---|---|
| `OPENROUTER_API_KEY` | Suggestions, analytics and Gemini seat detection |
| `OPENROUTER_MODEL` | Model to call (default `google/gemini-3.8-flash`) |
| `RTSP_URL` | IP camera stream |
| `CAMERA_INDEX` | Which webcam to open |
| `VIDEO_FILE_PATH` | A video to use instead of a camera, see below |
| `HOST`, `PORT` | Where the API listens (default `127.0.0.1:8000`) |

To switch a running backend to the video file:

```bash
curl -X POST http://localhost:8000/api/source -H "Content-Type: application/json" -d '{"source":"video"}'
```

### Mapping seats

Use **Edit Layout** in the dashboard, or the OpenCV window tool:

```bash
python backend/calibrate_seats.py
```

Left click adds a seat, drag moves it, drag the bottom-right corner to resize, right click deletes, `1`–`9` picks the zone, `S` saves, `Q` quits.

## API

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/seats`, `/api/zones` | Seat and zone status |
| `WS` | `/ws/seats` | Seat updates every second |
| `GET` | `/api/camera-stream`, `/api/debug-seat-map` | Annotated stream and snapshot |
| `GET`, `POST` | `/api/config` | Read or change thresholds and testing mode |
| `GET`, `POST` | `/api/source` | Camera or video file |
| `POST` | `/api/seating-map` | Publish a layout |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/layouts…` | Saved layout profiles |
| `POST` | `/api/auto-calibrate`, `/api/upload-layout-image` | Detect seats |
| `GET`, `DELETE` | `/api/background-image`, `/api/background` | Reference image for the editor |
| `POST` | `/api/suggestions`, `/api/analytics/insights` | AI text |

## Tests

| What | Command |
|---|---|
| Backend | `pip install -r requirements-dev.txt` then `python -m pytest` |
| Frontend | `cd frontend && npm test` |
| Camera and setup diagnostics | `python backend/test_system.py` |

## Deployment

Only the demo is hosted. [`vercel.json`](vercel.json) builds `frontend/` with `npm run build:demo`, and [`.vercelignore`](.vercelignore) keeps everything else off Vercel. The real system needs a camera and a long-running Python process, so run it on your own machine.

```bash
vercel deploy --prod
```

## Repository layout

```text
backend/        FastAPI server, vision engine, calibration tool, tests
frontend/       React dashboard
  src/demo/       in-browser stand-in for the backend
  src/onboarding/ first-run intro and tour (demo only)
  public/demo/    blurred footage and precomputed detections
data/           seating map, config and layout profiles
scripts/        builds the demo assets from the private recording
brag-output/    the video, its poster, share copy and source
docs/           technical breakdown, presentation scripts, README pictures
```

## Documentation

| Doc | What's in it |
|---|---|
| [`docs/SYSTEM_BREAKDOWN.md`](docs/SYSTEM_BREAKDOWN.md) | Technical overview from February 2026 (historical) |
| [`docs/presenter_script.md`](docs/presenter_script.md) | Pitch presentation script |
| [`docs/pitch_video_guidance.md`](docs/pitch_video_guidance.md) | Pitch video notes |
| [`brag-output/brag-plan.md`](brag-output/brag-plan.md) | Storyboard for the video |

## Screens

<table>
  <tr>
    <td width="50%"><img src="docs/readme/dashboard.jpg" alt="Dashboard with seats marked red and orange over the camera picture"><br><sub><b>Live camera.</b> Red seats are occupied, orange ones need attention.</sub></td>
    <td width="50%"><img src="docs/readme/suggestions.jpg" alt="Suggestions dialog for a zone"><br><sub><b>Suggestions.</b> Samples in the demo, Gemini in the local app.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/grid.jpg" alt="Abstract grid view of the seats"><br><sub><b>Floor grid.</b> The same seats without the picture.</sub></td>
    <td width="50%"><img src="docs/readme/editor.jpg" alt="Layout editor with draggable seats"><br><sub><b>Layout editor.</b> Move, resize and rezone seats, then publish.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/intro.jpg" alt="Welcome slide on first visit"><br><sub><b>First visit.</b> Three slides and a short tour.</sub></td>
    <td width="50%"></td>
  </tr>
</table>

## Author

Built by [@Azimlearning](https://github.com/Azimlearning).

## Licence

No open-source licence has been chosen yet, so all rights are reserved. The video's music is CC BY 4.0 as credited above.
