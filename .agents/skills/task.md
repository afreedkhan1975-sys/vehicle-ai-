# Gemini Integration Tasks

- `[/]` Backend Implementation
  - `[ ]` Install `@google/generative-ai` in `backend` directory
  - `[ ]` Create `backend/.env` with `GEMINI_API_KEY` placeholder
  - `[ ]` Create `/api/chat` route in `backend/src/server.ts` feeding vehicle telemetry context to Gemini
- `[ ]` Frontend Integration
  - `[ ]` Refactor `AIChatScreen.tsx` to send messages to the backend `/api/chat` route
- `[ ]` Verification
  - `[ ]` Verify server compiles and runs without issues
  - `[ ]` Confirm frontend communicates with the endpoint
