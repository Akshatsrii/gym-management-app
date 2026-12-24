# IRONPULSE Backend (`backend/`)

This folder is reserved for the backend REST API server.

## Getting Started for the Backend Developer

1. Read the complete API specification, TypeScript DTOs, suggested PostgreSQL schema, error format, and business rules in [`../BACKEND_HANDOFF.md`](../BACKEND_HANDOFF.md).
2. Inspect the frontend service adapters and DTO definitions:
   - [`../frontend/data/types.ts`](../frontend/data/types.ts)
   - [`../frontend/services/config.ts`](../frontend/services/config.ts)
   - [`../frontend/services/authService.ts`](../frontend/services/authService.ts)
   - [`../frontend/services/memberService.ts`](../frontend/services/memberService.ts)
3. Once the server is running:
   - Copy `frontend/.env.example` to `frontend/.env` and set `EXPO_PUBLIC_API_URL`.
   - Set `ENV.USE_MOCK_API = false` in `frontend/services/config.ts`.
