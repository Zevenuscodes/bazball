# Bazball — Distributed Cricket Analytics Platform

Bazball is a production-grade, distributed cricket analytics platform designed with F1 broadcast-style UI and a microservice backend pipeline.

## Architecture Diagram

```mermaid
flowchart LR
  subgraph Services
    Ingestor -->|RAW_SCORES| Redis[(Redis Pub/Sub)]
    Analytics -->|LIVE_ANALYTICS| Redis
    Prediction -->|PREDICTIONS_STREAM| Redis
    Broadcaster -->|WebSocket| Frontend
    History -->|HTTP API| Frontend
  end
  CricAPI[(CricAPI)] --> Ingestor
  Redis --> Analytics
  Redis --> Prediction
  Redis --> Broadcaster
  Dataset[(Match JSON Data)] --> History
```

## Data Flow

1. **Ingestor** polls CricAPI every 10 seconds (or mock generator) and publishes `RAW_SCORES`.
2. **Analytics Worker** subscribes to `RAW_SCORES`, normalizes match state, computes momentum + phase performance, publishes `LIVE_ANALYTICS`.
3. **Prediction Worker** subscribes to `LIVE_ANALYTICS`, computes next-ball probabilities, publishes `PREDICTIONS_STREAM`.
4. **Broadcaster** merges analytics + predictions and pushes updates to the frontend via WebSockets.

## Services

```
services/
  ingestor/
  analytics/
  prediction/
  broadcaster/
  history/
```

## Running the Stack

### Prereqs

- Node.js 18+
- Redis running locally on `redis://localhost:6379`

### Backend Services (run each in a separate terminal)

```bash
cd services/ingestor && npm install && npm run dev
cd services/analytics && npm install && npm run dev
cd services/prediction && npm install && npm run dev
cd services/broadcaster && npm install && npm run dev
cd services/history && npm install && npm run dev
```

Each service has a `.env.example` you can copy to `.env` if you want to override defaults.

### Frontend

```bash
cd frontend && npm install && npm run dev
```

Open `http://localhost:5173`.

If the WebSocket server is on a different host/port, copy `frontend/.env.example` to
`frontend/.env` and set `VITE_WS_URL`.

## Environment Variables

### Ingestor

- `REDIS_URL` (default: `redis://localhost:6379`)
- `POLL_INTERVAL` (default: `10000`)
- `USE_MOCK` (default: `true`)
- `CRIC_API_KEY` (optional, for live CricAPI)
- `CRIC_API_URL` (default: `https://api.cricapi.com/v1/currentMatches`)
- `CRIC_API_OFFSET` (default: `0`)

### Analytics / Prediction / Broadcaster

- `REDIS_URL` (default: `redis://localhost:6379`)

### Broadcaster

- `WS_PORT` (default: `8080`)

### Frontend

- `VITE_WS_URL` (default: `ws://localhost:8080`)
- `VITE_HISTORY_URL` (default: `http://localhost:8090`)

### History Service

- `PORT` (default: `8090`)
- `DATA_DIR` (path to the match JSON files)
- `REBUILD_INDEX` (default: `false`)
- `TRAIN_MODEL` (default: `false`)

## UI Overview

- Dark gradient base with neon red + electric blue accents.
- Broadcast-style live match hero with momentum + win probability overlays.
- Analytics tab with radar, line, and pie charts.
- Predictions tab with telemetry bars and risk meters.
- Engine tab with pipeline status and Redis topic activity.

## Extensibility Notes

- Redis Pub/Sub topics are Kafka-compatible for future migration.
- Prediction worker is designed to swap heuristics for ML models.
- Services are isolated and independently runnable.
