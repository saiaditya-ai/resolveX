# Hindsight Cloud setup

Hindsight is ResolveIQ's agent memory layer. MongoDB is the application record store; Hindsight stores and retrieves confirmed operational experience.

Official Hindsight pages:

- Getting started: https://docs.hindsight.ai/cloud/getting-started/
- API reference: https://hindsight.ai/oss/api-reference
- Cloud dashboard: https://ui.hindsight.ai

## 1. Create a Hindsight account

1. Open https://ui.hindsight.ai.
2. Sign up or sign in.
3. Create an organization if prompted.
4. The organization owns memory banks, API keys and usage.

## 2. Create the ResolveIQ memory bank

1. Open **Memory Banks**.
2. Choose **Create Memory Bank**.
3. Use `resolveiq-incidents` as the bank ID or enter a stable custom ID.
4. Use the exact ID as `HINDSIGHT_BANK_ID`.

Keep the bank ID stable. Changing it switches ResolveIQ to another memory bank and does not move existing memories.

## 3. Create an API key

1. Open **Connect** in the Hindsight dashboard.
2. Create a new API key.
3. Give it a recognizable name such as `ResolveIQ Server`.
4. Copy the key immediately. Hindsight will not normally show it again.
5. Store it in `server/.env` only.

Hindsight keys use the format `hsk_...`.

```env
HINDSIGHT_API_URL=https://api.hindsight.ai
HINDSIGHT_API_KEY=hsk_your_key
HINDSIGHT_BANK_ID=resolveiq-incidents
```

Never place `HINDSIGHT_API_KEY` in React, `VITE_*` variables or source control.

## 4. Documented REST operations

ResolveIQ uses the current Hindsight Cloud REST contract:

| Operation | Method and endpoint |
|---|---|
| Recall memories | `POST /v1/default/banks/{bank_id}/memories/recall` |
| Retain memories | `POST /v1/default/banks/{bank_id}/memories` |
| Create or update a bank | `PUT /v1/default/banks/{bank_id}` |

Base URL:

```text
https://api.hindsight.ai
```

Authentication header:

```text
Authorization: Bearer hsk_your_key
```

The server uses a timeout and does not log API keys or secret values.

## 5. How recall works

ResolveIQ sends a recall request containing:

- Incident title
- Service/component
- Symptoms
- Environment
- Sanitized error signature

The request is broad enough to find similar incidents across service names while remaining relevant to the incident domain.

Example application request:

```http
POST /api/memory/recall
Content-Type: application/json

{
  "query": "Payment API database timeout under production load"
}
```

Example Hindsight endpoint:

```text
POST https://api.hindsight.ai/v1/default/banks/resolveiq-incidents/memories/recall
Authorization: Bearer hsk_your_key
```

The response contains memory results and identifiers. ResolveIQ only claims memory was used when Hindsight returned results.

## 6. How retain works

ResolveIQ retains a resolution only after the engineer confirms:

- Outcome is `Resolved`
- Root cause is present
- Actual resolution steps are present

The retained record includes:

- `Confirmed incident resolution`
- Incident title
- Service/component
- Environment
- Symptoms
- Error signature
- Confirmed root cause
- Confirmed resolution
- Timestamp
- Safe tags and metadata

ResolveIQ retains synchronously with `async:false` and uses the stable document ID:

```text
resolveiq-incident-{mongodb_incident_id}
```

The stable document ID makes retries idempotent at the application level and prevents the same incident resolution from being represented as a new document.

## 7. Confirming the integration

Start the API and open:

```text
http://localhost:5000/api/health
```

The health response should show `hindsight.configured` as `true`.

To test recall, authenticate in the UI, open **Memory**, enter a query, and choose **Recall memories**.

A newly created bank may return no memories. Confirm a resolution first, then recall using similar symptoms or service context.

## 8. Failure behavior

- Missing key or bank ID: visible configuration error
- Hindsight unavailable or timeout: visible integration error
- Recall failure: no invented prior incident and no memory-based claim
- Retain failure: MongoDB stores the resolution, but `hindsightRetained` remains false
- Retry after retain failure: ResolveIQ can retry because the incident record and stable document ID are retained
- Groq failure: useful error, incident remains in MongoDB

## 9. Troubleshooting

**401 or 403**

- Confirm the key is correct and belongs to the organization containing the bank.
- Confirm there are no extra spaces or line breaks around the key.

**404 bank not found**

- Confirm `HINDSIGHT_BANK_ID` exactly matches the Hindsight memory bank ID.

**No recall results**

- The bank may be empty.
- Seed data is MongoDB data and is not automatically Hindsight memory.
- Confirm and retain a resolution, then query using similar symptoms.

**MongoDB marked retention false**

- Review the API server logs for a non-secret Hindsight request failure.
- Retry the confirmed resolution only after the integration is fixed.
