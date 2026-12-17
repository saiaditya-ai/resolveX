# ResolveIQ

ResolveIQ is a MERN incident-response assistant that turns confirmed resolutions into reusable operational memory. Engineers report incidents, recall relevant past experience, receive evidence-based Groq guidance, confirm a real resolution, and make that experience available to future investigations.

## Why ResolveIQ is different

ResolveIQ separates two kinds of knowledge:

- **MongoDB** stores application records: users, incidents, comments, status, timestamps, root causes and resolutions.
- **Hindsight** stores operational memory: extracted facts and observations from confirmed resolutions that can be recalled by meaning.

This is the key innovation. A resolution is not hidden in an unsearchable ticket or duplicated into a prompt. It is retained in Hindsight with service, environment, symptoms, error signature, root cause and fix context. Later incidents can retrieve that experience and pass it to Groq as evidence, not as an assumed answer.

```mermaid
flowchart LR
    U[Engineer] --> W[React UI]
    W -->|HTTP + session cookie| A[Express API]
    A -->|JWT session and role checks| AUTH[Authentication]
    A -->|Incident CRUD| M[(MongoDB Atlas)]
    A -->|Recall by symptoms and service| H[(Hindsight Cloud\nMemory Bank)]
    H -->|Prior memories| A
    A -->|Incident + retrieved evidence| G[Groq\nopenai/gpt-oss-120b]
    G -->|Structured guidance| A
    A -->|Store incident and resolution| M
    U -->|Confirm real resolution| W
    A -->|Retain confirmed resolution| H
```

## Core workflow

1. An engineer reports an incident with title, service, symptoms, severity, environment and an optional sanitized error signature.
2. Express validates the request and stores the open incident in MongoDB.
3. ResolveIQ recalls relevant Hindsight memories using the service, symptoms and error context.
4. Groq produces a structured diagnosis, likely causes, investigation steps, suggested remediation and confidence level.
5. The UI shows each Hindsight memory that informed the recommendation.
6. The engineer confirms the outcome, root cause and actual resolution.
7. ResolveIQ updates MongoDB and retains the confirmed resolution in Hindsight.
8. A later related incident retrieves that experience and receives more contextual guidance.

Hindsight recall failure or missing credentials are surfaced clearly. ResolveIQ never invents prior incidents or successful memory retention.

## Platform setup

### 1. Prerequisites

Install:

- Node.js 20 or newer
- npm
- A MongoDB Atlas account and cluster
- A Hindsight Cloud account
- A Groq account and API key

### 2. MongoDB Atlas

1. Sign in at https://cloud.mongodb.com.
2. Create or select a project.
3. Create a cluster if none exists.
4. Open **Database Access**, create a database user, and grant read/write access.
5. Open **Network Access** and allow the IP addresses where the server runs.
6. Open **Database > Connect > Drivers** and copy the Node.js connection string.
7. Replace the username and password placeholders.
8. URL-encode password characters such as `@`, `:`, `/`, `#`, `%`, `?` and `&`.
9. Include a database name, for example `resolveiq`.

Expected format:

```text
mongodb+srv://DB_USER:URL_ENCODED_PASSWORD@CLUSTER_HOST/resolveiq?retryWrites=true&w=majority
```

Never commit this URI or password.

### 3. Groq

1. Sign in at https://console.groq.com.
2. Open **API Keys**.
3. Create a key and copy it once.
4. Configure the key only in `server/.env`.

ResolveIQ uses:

```env
GROQ_API_KEY=gsk_your_key
GROQ_MODEL=openai/gpt-oss-120b
```

Groq documentation: https://console.groq.com/docs/openai

### 4. Hindsight Cloud

1. Sign in at https://ui.hindsight.ai.
2. Create or select an organization.
3. Open **Memory Banks** and create a bank.
4. Set `HINDSIGHT_BANK_ID` to that exact bank ID, such as `resolveiq-incidents`.
5. Open **Connect** and create an API key beginning with `hsk_`.
6. Store the key only in `server/.env`.

ResolveIQ uses:

```env
HINDSIGHT_API_URL=https://api.hindsight.ai
HINDSIGHT_API_KEY=hsk_your_key
HINDSIGHT_BANK_ID=resolveiq-incidents
```

For the exact setup flow and API endpoints, see [HINDSIGHT_SETUP.md](HINDSIGHT_SETUP.md).

### 5. Server environment

From the repository root:

```powershell
Copy-Item .env.example server/.env
```

Fill `server/.env`:

```env
NODE_ENV=development
PORT=5000
CLIENT_ORIGIN=http://localhost:5173

MONGODB_URI=mongodb+srv://DB_USER:URL_ENCODED_PASSWORD@CLUSTER_HOST/resolveiq?retryWrites=true&w=majority
JWT_SECRET=generate_a_unique_random_value_of_at_least_32_characters
JWT_ISSUER=resolveiq

GROQ_API_KEY=gsk_your_key
GROQ_MODEL=openai/gpt-oss-120b

HINDSIGHT_API_URL=https://api.hindsight.ai
HINDSIGHT_API_KEY=hsk_your_key
HINDSIGHT_BANK_ID=resolveiq-incidents

ADMIN_NAME=ResolveIQ Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change_this_demo_password
```

Generate a local JWT secret with PowerShell:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

Do not commit `server/.env`. It is ignored by Git.

### 6. Install and run

```powershell
cd C:\Users\Sai\Desktop\koi\resolveX
npm ci
npm run dev
```

Open:

- Frontend: http://localhost:5173
- API health: http://localhost:5000/api/health

Create the optional initial Admin:

```powershell
npm run seed:admin
```

Seed 30 clearly marked synthetic demo incidents:

```powershell
npm run seed:incidents
```

The incident seeder does not require synthetic incidents to be Hindsight memories until their confirmed resolution is successfully retained.

## 60-second demo

1. Sign in or register a Customer account.
2. Open **Report incident** and submit: `Order API database connection timeout`.
3. Open **AI Assistant** and analyze symptoms such as pooled database connections remaining checked out.
4. Inspect the prior Hindsight memories, if any.
5. Open an incident and confirm a resolution with a real root cause and fix.
6. Open a similar incident, such as `Payment API waiting for database connection`, and analyze it.
7. Open **Memory** and recall by service or symptom to show the retained memory.

The seed script creates MongoDB demo records. Hindsight retention happens only for confirmed resolutions and only after a successful Hindsight API response.

## Hindsight memory model

ResolveIQ retains one confirmed experience per incident document:

- Stable `document_id`: `resolveiq-incident-{MongoDB incident id}`
- Incident title and service
- Environment
- Symptoms
- Error signature
- Confirmed root cause
- Confirmed resolution
- Timestamp
- Safe tags and metadata

Recall queries combine incident title, service, symptoms and sanitized error context. MongoDB tracks:

- `hindsightRetained`
- `hindsightRetainedAt`
- Recall and retain activity
- Recalled memory identifiers

This prevents false success claims and avoids treating MongoDB incident records as Hindsight memories.

## API overview

All application routes use `/api`. Successful responses use `{ "data": ... }`; errors use `{ "error": { "code", "message", "requestId" } }`.

| Method | Route | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` | Register a Customer |
| `POST` | `/api/auth/login` | Start an authenticated session |
| `POST` | `/api/auth/logout` | End the session |
| `GET` | `/api/health` | Non-secret application and integration status |
| `GET` | `/api/dashboard/summary` | Incident totals and distributions |
| `GET` | `/api/tickets` | Search/filter incident records |
| `POST` | `/api/tickets` | Create an incident |
| `GET` | `/api/tickets/:id` | Read an incident |
| `POST` | `/api/tickets/:id/resolve` | Submit resolved or unresolved outcome |
| `POST` | `/api/assistant/analyze` | Recall Hindsight memory and generate Groq guidance |
| `POST` | `/api/memory/recall` | Perform live Hindsight recall |
| `GET` | `/api/memory/status` | Show non-secret Hindsight configuration status |

## Testing and build

```powershell
npm run test:server
npm run test:client
npm run build
```

Backend tests use deterministic mocks for Hindsight and Groq. MongoDB-backed tests use `mongodb-memory-server` where available.

## Security

- API keys remain in `server/.env` and are never returned to React or exposed through `VITE_*`.
- JWT sessions use HttpOnly cookies.
- Unsafe requests verify Origin and restricted CORS.
- Server-side validation protects request shapes and MongoDB IDs.
- Incident logs should exclude passwords, tokens, private keys and personal data.
- ResolveIQ does not claim a resolution is confirmed until the engineer submits and confirms it.
- Hindsight retain and recall requests use bearer authentication and request timeouts.

## Troubleshooting

**MongoDB `bad auth`**: verify the database username, password and URL encoding, then confirm the database user and network access in MongoDB Atlas.

**MongoDB `Invalid connection string`**: use the exact Atlas SRV URI and include `mongodb+srv://`, exactly one `@` credential separator and a database name.

**Groq `GROQ_NOT_CONFIGURED`**: set `GROQ_API_KEY` in `server/.env` and restart the API.

**Hindsight `HINDSIGHT_NOT_CONFIGURED`**: set `HINDSIGHT_API_URL`, `HINDSIGHT_API_KEY` and `HINDSIGHT_BANK_ID`, then restart the API.

**Hindsight recall returns no memories**: confirm that the bank ID is correct and confirm a resolution so the experience can be retained.
