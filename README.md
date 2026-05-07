# Smart Live Session Backend

Backend service for the Smart Live Session app. Manages live video sessions, participants, network-quality telemetry, and real-time room events. Pairs with a VideoSDK-powered client — the `roomId` stored here is the same as the VideoSDK `meetingId`.

## Stack

- Node.js + Express (REST API)
- `ws` WebSocket server attached to the same HTTP server
- MongoDB via Mongoose
- `dotenv` for configuration

## Project structure

```
smart_live_session_backend/
├── server.js                  # Boots HTTP + WS server
└── src/
    ├── app.js                 # Express app, routes, health check
    ├── config/db.js           # Mongo connection
    ├── controllers/
    │   ├── sessionController.js
    │   └── adminController.js
    ├── models/
    │   ├── Session.js
    │   └── participant.js
    ├── routes/
    │   ├── sessionRoutes.js
    │   └── adminRoutes.js
    └── websocket/wsHandler.js # Real-time room signaling
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file in the project root (it is gitignored, so each environment needs its own):
   ```env
   PORT=8080
   MONGO_URI=mongodb://localhost:27017/smart_live_session
   ```

   | Variable    | Required | Description                                                                 |
   | ----------- | -------- | --------------------------------------------------------------------------- |
   | `PORT`      | no       | HTTP/WS port. Defaults to `8080`.                                           |
   | `MONGO_URI` | yes      | MongoDB connection string. Local Mongo or an Atlas `mongodb+srv://` URI.    |

3. Run the server:
   ```bash
   npm run dev    # nodemon (development)
   npm start      # production
   ```

   On boot:
   ```
   Server running on http://localhost:8080
   WebSocket ready on ws://localhost:8080/ws
   ```

## REST API

Base URL: `http://localhost:8080`

### Health

| Method | Path      | Description       |
| ------ | --------- | ----------------- |
| GET    | `/health` | Service heartbeat |

### Sessions — `/api/sessions`

| Method | Path              | Body                                                   | Description                                        |
| ------ | ----------------- | ------------------------------------------------------ | -------------------------------------------------- |
| POST   | `/create`         | `{ roomId?, hostId, hostName }`                        | Create a session. Pass the VideoSDK `meetingId` as `roomId` to keep the IDs aligned. |
| POST   | `/join`           | `{ roomId, userId, displayName }`                      | Join an active session as a viewer.                |
| POST   | `/leave`          | `{ roomId, userId }`                                   | Mark a participant inactive.                       |
| POST   | `/end`            | `{ roomId, hostId }`                                   | End the session and mark all participants inactive.|
| POST   | `/network-change` | `{ roomId, userId, quality, prevStreamQuality?, streamQuality }` | Persist a network/stream-quality change.   |
| GET    | `/:roomId`        | —                                                      | Fetch a session and its participants.              |

`quality` is one of `good`, `medium`, `poor`.

### Admin — `/api/admin`

| Method | Path                | Query                            | Description                                |
| ------ | ------------------- | -------------------------------- | ------------------------------------------ |
| GET    | `/dashboard`        | —                                | Aggregate stats + 10 most recent sessions. |
| GET    | `/sessions`         | `status?`, `limit=20`, `page=1`  | Paginated list of sessions.                |
| GET    | `/sessions/:roomId` | —                                | Full session detail with participants.     |

## WebSocket

Connect to `ws://<host>:<port>/ws`. Each message is a JSON object with a `type` field.

### Client → server

| Type             | Payload                                                                  | Effect                                                                           |
| ---------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `join_room`      | `{ roomId, userId, displayName }`                                        | Subscribe the socket to the room. Others get `user_joined`; the joiner gets `room_state`. |
| `network_change` | `{ roomId, userId, quality, prevStreamQuality?, streamQuality }`         | Broadcasts to the room and persists to `Session.networkLogs` / `Participant.networkQualityHistory`. |
| `audio_toggle`   | `{ roomId, userId, isEnabled }`                                          | Broadcasts mute/unmute to the rest of the room.                                  |
| `ping`           | —                                                                        | Server replies with `{ type: 'pong' }`.                                          |

### Server → client

`user_joined`, `user_left`, `room_state`, `network_change`, `audio_toggle`, `session_ended`, `pong`, `error`.

### Host disconnect behavior

If the host's socket closes (explicit end, app kill, or network drop), the session is automatically ended, all participants are marked inactive, and a `session_ended` event is broadcast — so the admin dashboard always reflects reality.

## Data models

**Session** — `roomId` (unique), `hostId`, `hostName`, `status` (`active`/`ended`), `startedAt`, `endedAt`, `durationMinutes`, `peakParticipants`, `networkLogs[]`, `streamTransitions[]`. `session.end()` finalizes timestamps and duration.

**Participant** — `sessionId` (the `roomId`), `userId`, `displayName`, `role` (`host`/`viewer`), `joinedAt`, `leftAt`, `isActive`, `networkQualityHistory[]`.
