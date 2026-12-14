# OpsPulse

**OpsPulse is a full-stack MERN uptime monitoring and incident management platform.** It checks the health of websites and APIs automatically, opens an incident when a service keeps failing, closes it when the service recovers, and shows everything on a live dashboard and a public status page.

> Teams often find out about downtime from angry customers. OpsPulse finds out within about a minute, records exactly when an outage started and ended, and lets customers see the current status.

## Features

- **Authentication:** register and log in with JWT; passwords are hashed with bcrypt.
- **Service monitoring:** add, edit, pause and delete services (URL, check interval, expected status code, timeout).
- **Automatic health checks:** a background scheduler checks each service at its own interval and stores the status code, response time and result.
- **Status detection:** a service is Up, Degraded (slow) or Down.
- **Incident management:** 3 failed checks in a row open one incident; the next successful check resolves it and records the downtime and a summary. A unique database index guarantees only one open incident per service.
- **Dashboard:** uptime %, average latency, open incidents and average recovery time (MTTR), refreshed every 10 seconds.
- **Service detail page:** response-time chart (24h / 7d / 30d) and incident history.
- **Public status page** (`/status`, no login): overall status, per-service uptime and recent incidents, exposing only safe information.
- **Live demo page** (`/demo`): a built-in API you can break and fix, to watch OpsPulse detect the outage and recovery.
- **Validation and error handling:** URL and interval validation, ownership checks on every query, consistent JSON errors.
- **Automated tests:** 40 Jest and Supertest tests.

## Screenshots

| Dashboard | Service detail |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Service detail](docs/screenshots/service-detail.png) |

| Demo: service broken | Public status page: outage |
|---|---|
| ![Demo broken](docs/screenshots/demo-broken.png) | ![Outage](docs/screenshots/status-outage.png) |

| Public status page: recovered | Tests |
|---|---|
| ![Recovered](docs/screenshots/status-ok.png) | ![Tests](docs/screenshots/tests.png) |

## Technologies used

| Layer | Technology |
|---|---|
| Frontend | React (Vite), React Router, Axios, Recharts |
| Backend | Node.js, Express, Mongoose, node-cron, JWT, bcryptjs, Helmet, CORS |
| Database | MongoDB |
| Testing | Jest, Supertest |

## Application architecture

```mermaid
flowchart LR
  Browser["React client"] -->|"REST + JWT"| API["Express API"]
  API --> DB[("MongoDB")]
  Scheduler["node-cron scheduler (every 10s)"] --> Checker["checkService"]
  Checker -->|"HTTP request with timeout"| Target["Monitored websites and APIs"]
  Checker --> Incidents["incidentService"]
  Incidents --> DB
```

**How a check works:** every 10 seconds the scheduler finds active services that are due, runs a check for each (overlapping checks are skipped), and saves the result. Then `incidentService` updates the service status: a success resets the failure counter and resolves any open incident; the 3rd consecutive failure opens an incident.

```
opspulse/
├── client/              React app (pages, components, context, api.js)
├── server/
│   ├── models/          User, Service, CheckResult, Incident
│   ├── controllers/     request handling
│   ├── routes/          URL definitions
│   ├── services/        checkService, incidentService, statsService
│   ├── jobs/            scheduler
│   ├── middleware/      JWT authentication
│   └── tests/           Jest + Supertest
└── docs/                SRS, screenshots, Code0 log
```

## Setup and installation

**Requirements:** Node.js 18 or newer, and MongoDB running locally (or a MongoDB Atlas connection string).

```bash
git clone https://github.com/abi-kavin/opspulse.git
cd opspulse

# Backend
cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env: set MONGO_URI and a long random JWT_SECRET

# Frontend
cd ../client
npm install
```

## Running the application

Open two terminals.

```bash
# Terminal 1: backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2: frontend (http://localhost:5173)
cd client
npm run dev
```

Open http://localhost:5173, create an account, and add a service. Public status page: http://localhost:5173/status. Live demo: log in and click **Demo**.

**Run the tests** (they use a separate `opspulse_test` database, never your real data):

```bash
cd server
npm test
```

## API overview

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Create account / log in | No |
| GET | `/api/auth/me` | Current user | Yes |
| GET, POST | `/api/services` | List / create services | Yes |
| GET, PUT, DELETE | `/api/services/:id` | Read / update / delete a service | Yes |
| POST | `/api/services/:id/check` | Run a check now | Yes |
| GET | `/api/services/:id/checks` | Check history | Yes |
| GET | `/api/services/:id/stats?range=24h\|7d\|30d` | Uptime, latency, MTTR | Yes |
| GET | `/api/incidents?status=open\|resolved` | Incidents | Yes |
| GET | `/api/dashboard/summary` | Totals for the dashboard | Yes |
| GET | `/api/public/status` | Public status data | No |
| GET, POST | `/api/demo/*` | Demo service: setup, break, fix | Mixed |

## Testing

40 automated tests across 5 suites cover authentication, ownership checks, validation, the incident rules (2 failures open nothing, the 3rd opens exactly one, no duplicates, recovery resolves), stats calculations, and the public API (no private data exposed). I also tested the break-and-fix demo manually end to end.

## AI development experience (Code0)

FILL IN: 3 to 5 sentences in your own words. Say how you used Code0 during the project, what it was good at, where you had to correct or verify its output, and what you learned.

### Tasks where I used Code0

| # | Task | How Code0 helped | What I verified independently | Outcome |
|---|---|---|---|---|
| 1 | FILL IN | FILL IN | FILL IN | FILL IN |
| 2 | FILL IN | FILL IN | FILL IN | FILL IN |
| 3 | FILL IN | FILL IN | FILL IN | FILL IN |

The full log is in [docs/code0-log.md](docs/code0-log.md).

## Known limitations

- OpsPulse reports problems; it does not fix them or find their root cause.
- Checks run from one location, so a regional outage may not be detected.
- It monitors external responses only, not CPU, memory or other server metrics.
- An outage shorter than the check interval can be missed.
- The scheduler runs inside the API process, so checks pause if the server stops or sleeps (for example on free hosting).
- The dashboard refreshes by polling every 10 seconds rather than WebSockets.
- Email and Slack alerts are not implemented yet.
- The demo's broken/healthy state is kept in memory and resets when the server restarts.

## Documentation

- [Software Requirements Specification](docs/SRS.pdf)
- [Code0 development log](docs/code0-log.md)

## Author

Abishek R