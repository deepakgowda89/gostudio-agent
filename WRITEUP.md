# GoStudio Agent — Product Write-Up

## The user problem I focused on

Creative generation tools fail most users at the first step: the blank canvas. Products like Midjourney or Stable Diffusion web UIs present a prompt box and expect the user to know exactly what to type. Most don't. They have a vague idea — "make something that looks cool for my product" — not a carefully crafted prompt.

The fal Agent SDK fixes this at the infrastructure level: instead of one prompt → one generation, it supports a conversation where the agent can ask clarifying questions, propose a plan, and iterate. My goal was to make that conversation feel as natural as a ChatGPT session, so users can describe a goal instead of a prompt.

A second, quieter problem: creative tools lose your work. Users generate dozens of images in a session and can't find them again. I wanted every conversation and every generated asset to persist and be easy to return to.

---

## What I built (Version 1)

**Core flow**
A user types a request. The request hits a Next.js API route, which calls `agent.stream()` from the fal Agent SDK. The server pipes each SSE update back to the browser. The user sees the agent's reasoning text appear word by word, then the final image or video renders inline as a card — no page reload, no separate gallery page.

**Features shipped**
- Streaming chat thread — responses arrive incrementally, not all at once
- Image cards — rendered with Next.js `Image` for optimisation, with an open-full-size link
- Video player — inline `<video>` with controls and a download link
- Agent Q&A — if the agent needs more information, an inline form appears in the thread; the answer is submitted via `responses.answer()` and generation resumes
- Conversation history — stored in `localStorage`, auto-titled from the first message, restorable with one click
- Stop button — cancels the stream mid-generation
- Graceful error states — network failures and fal errors surface as readable messages in the thread, never silent crashes
- Mobile layout — collapsible sidebar, full-screen chat on small screens

**What I deliberately cut from V1**
Image and video upload, model selection, and user login were all within reach technically but each would have absorbed hours I spent instead on making the core flow reliable and the error handling thorough. A broken upload experience would hurt the submission more than a missing one.

---

## Version 2 — What I'd build next

| Feature | Why |
|---|---|
| Image / video upload | Editing a user's own photo is the highest-value creative workflow. Without it, the agent can only generate from scratch. |
| User login + cloud history | `localStorage` doesn't survive a browser wipe or a different device. Login is the prerequisite for real retention. |
| Model selection | Different models have different strengths (speed, photorealism, style). Letting users pick puts control in their hands without making the default experience more complex. |
| Generation progress card | A 60-second wait with only a spinner is anxious UX. A live progress card showing what step the agent is on (planning → generating → refining) would reduce abandonment. |
| Sharable conversation links | "Look what I made" is a powerful growth loop for a creative tool. |

---

## What I learned

The fal Agent SDK is a genuinely different model from a direct model API. With a direct call you specify the model, the parameters, and you get a result. With the agent, you describe a goal and the agent resolves which model to use, what prompt to pass, and when to ask for more. That means the streaming response isn't just a progress bar — it's a live window into the agent's reasoning, and surfacing that reasoning to the user is itself a design challenge.

The other lesson: SSE in Next.js App Router has a few sharp edges. The response stream needs `X-Accel-Buffering: no` to work correctly behind a proxy, and each SSE chunk from the fal SDK is a full snapshot of the response state (not a delta), so the UI replaces the displayed text rather than appending to it. Getting that model right up front saved me from a subtle display bug.

Finally, the assignment itself taught me something about scope decisions under time pressure: the temptation is to add one more feature, but the submission that ships and works beats the submission that almost does more.
