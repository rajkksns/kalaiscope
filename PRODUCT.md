# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Engineering college students, faculty, and lifelong learners (across ECE, AI, Machine Learning, NLP, IoT, Robotics, and Wireless Networks, as well as global self-learners) arriving to understand complex technical topics, upload PDFs/slide decks, run live interactive lessons, or explore shared course showcases.

## Product Purpose

KalaiScope turns any topic prompt, PDF, Word document, or `.pptx` slide deck into a live, multi-agent interactive classroom with narrated spotlight slides, live whiteboard drawings, interactive HTML/JS simulations, AI-graded quizzes, real-time voice/chat hand-raising, in-browser editing, and one-click `.pptx` / standalone `.html` export.

## Positioning

Unlike static slide generators or single-turn chat interfaces, KalaiScope orchestrates a synchronized multi-agent classroom — Lead Faculty, Teaching Assistant, and distinct AI Student Peers — grounded in technical storytelling and live interactive labs.

## Operating Context

- Primary cloud deployment served 24/7 over HTTPS (`https://kalaiscope-h7a3.onrender.com`), guarded by an optional shared access-code modal on first visit.
- Classic entry composer (`app/classic-home.tsx`), live classroom playback stage (`app/classroom/[id]`), PBL workspace (`components/scene-renderers/pbl/`), and built-in classroom editor (`NEXT_PUBLIC_MAIC_EDITOR_ENABLED=true`, `NEXT_PUBLIC_ENABLE_PPTX_IMPORT=true`).
- Used on both desktop/laptop projectors in classrooms and mobile viewports (`390x844`).

## Capabilities and Constraints

- 6-role multi-agent classroom orchestration (Lead Teacher, AI Teaching Assistant, and 4 AI Student Peers) powered by Gemini (`gemini-3.5-flash` primary, `gemini-3.5-flash-lite` fallback) and PostgreSQL persistence.
- Live chalkboard/whiteboard drawing engine, Deep Interactive HTML/JS/3D simulations, AI quizzes, inline slide editor, and exports to `.pptx`, offline `.html`, and `.zip`.
- Static single-brand configuration (`lib/brand/brand-config.ts`, `DEFAULT_BRAND`) requiring `productName`, `shortName`, `logoSrc`, `markSrc`, and `themeColor`.

## Brand Commitments

- **Brand Name**: `KalaiScope` *(coined blend of Tamil கலை / kalai — art, science, and disciplined craft — and English Scope, echoing kaleidoscope and oscilloscope)*
- **Brand Lockup**: Subtle Tamil accent badge `கலை · KalaiScope`
- **Primary Tagline**: `Where Technical Storytelling Meets Live AI Classrooms`
- **Default Lead Faculty**: `Mr.Rajkumar KK` — Technical Storyteller and Assistant Professor in ECE at SNS Institutions (Coimbatore, Tamil Nadu); Pursuing PhD in Artificial Intelligence (Anna University), M.Eng (CIT), AICTE QIP-PG IIT Jammu, AWS, Microsoft Azure AI, Hugging Face, and IBM Design Thinking credentials.

## Evidence on Hand

- Live customized teacher defaults (`lib/constants/agent-defaults.ts`, `lib/orchestration/registry/built-in.ts`, `lib/server/generation/steps/agent-profiles.ts`) and avatar assets (`public/avatars/teacher.png`, `assist.png`, `note-taker.png`, `thinker.png`).
- Existing OpenMAIC UI architecture (`app/classic-home.tsx`, `app/home-mobile.css`, `components/access-code-modal.tsx`, `app/layout.tsx`, `lib/i18n/locales/en-US.json`).
- No fabricated metrics, testimonials, or unverified commercial claims are permitted.

## Product Principles

1. Technical intuition precedes jargon: interactive simulations and whiteboard storytelling make abstract math and systems concrete.
2. Live classroom energy beats passive reading: multiple voices questioning, sketching, and debating keep learners active.
3. Heritage meets modern engineering craft: clear `கலை · KalaiScope` identity with high readability across desktop and mobile.
4. Portable outputs stay first-class: every generated lesson can be inspected, edited in-browser, and exported cleanly.
