# GoStudio Agent

An AI creative agent built on the [fal Agent SDK](https://fal.ai/docs/documentation/agent/sdk). Users describe what they want in natural language and the agent generates images and videos, asks clarifying questions when needed, and shows everything inline in a streaming chat thread.

---

## Version 1 — Shipped

- **Chat thread** with streaming responses (SSE) — text appears as it arrives
- **Image generation** — results rendered as cards directly in the conversation
- **Video generation** — results play inline with download link
- **Conversation history** — persisted in `localStorage`; reopen, rename (auto-titled), delete
- **Agent questions & approvals** — the agent can ask follow-up questions; inline forms let you answer without leaving the chat
- **Graceful error handling** — HTTP errors, network drops, and fal failures all surface a readable message in the thread
- **Stop button** — cancel a running generation mid-stream
- **Mobile-responsive** — collapsible sidebar, full-screen chat view on small screens

## Version 2 — What comes next (in priority order)

| Feature | Why it matters |
|---|---|
| Image / video upload | Unlocks edit-my-photo and style-transfer workflows — the most common creative use case |
| User login + cloud history | Conversations survive browser clears; needed for real retention |
| Model selection | Power users want to pick the model for quality/speed trade-offs |
| Generation progress card | Long video jobs (30–60 s) need a live progress indicator so users don't think it crashed |
| Share conversation | Let users share their creations with a link |

---

## Setup

### 1. Clone and install

```bash
git clone <your-repo-url>
cd gostudio-agent
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

Open `.env.local` and set your fal API key:

```
FAL_KEY=your_fal_api_key_here
```

Get a key at [fal.ai/dashboard/keys](https://fal.ai/dashboard/keys). When creating the key, select the **AGENT** permission preset. Add a small credit balance to your account to run generations.

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Build for production

```bash
npm run build
npm start
```

---

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `FAL_KEY` | Yes | fal API key with AGENT permission. Keep server-side only — never expose in client code. |

---

## Project structure

```
src/
  app/
    api/
      chat/
        stream/route.ts   # POST — start a task, stream SSE events back
        answer/route.ts   # POST — answer a pending question, stream continuation
    globals.css
    layout.tsx
    page.tsx              # Main chat UI + state management
  components/
    ChatInput.tsx         # Auto-resizing textarea + send button
    ChatMessage.tsx       # Text bubbles, image cards, video player, pending input forms
    Sidebar.tsx           # Conversation list with new/delete/select
  lib/
    conversations.ts      # localStorage persistence helpers
  types/
    index.ts              # Shared TypeScript types
```

---

## How it works

1. User types a prompt and hits Enter.
2. `page.tsx` appends a loading placeholder to the thread and POSTs to `/api/chat/stream`.
3. The server calls `agent.stream()` from `@fal-ai/client` using the `FAL_KEY` credential. It pipes each SSE snapshot back to the browser.
4. The browser reads the event stream and updates the assistant message in-place: text streams in, then images / videos render as cards once generation completes.
5. If the agent asks a question (`pending_inputs`), an inline form appears. The user's answer POSTs to `/api/chat/answer`, which calls `agent.responses.answer()` then `responses.stream()` to continue.
6. All conversation state (messages, fal conversation ID) is saved to `localStorage` on every update.

---

## Tech stack

- **Next.js 14** (App Router, server components for the API routes, client components for the UI)
- **@fal-ai/client 1.11.0-alpha.4** (Agent SDK — `agent.stream`, `responses.answer`, `responses.stream`)
- **Tailwind CSS 3**
- **TypeScript**

---

## Notes

- Video generation typically takes 30–60 seconds. The loading dots indicate the agent is working. Use the **Stop** button to cancel.
- The fal Agent SDK is in alpha. If you hit unexpected errors, check [fal.ai/changelog](https://fal.ai/changelog) for SDK updates.
- Conversation history is stored in the browser's `localStorage` — it does not sync across devices.
