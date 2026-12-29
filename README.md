<p align="center">
  <img src="./public/kalaiscope-logo-horizontal.svg" alt="கலை · KalaiScope" width="380" />
</p>

# KalaiScope (`கலை · KalaiScope`)

**Where Technical Storytelling Meets Live AI Classrooms**

Live Cloud App: **https://kalaiscope-h7a3.onrender.com**

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/rajkksns/kalaiscope)

---

## Overview

**KalaiScope** (*from Tamil கலை / kalai — art, science, and disciplined craft — fused with Scope, echoing kaleidoscope and oscilloscope*) turns any topic prompt, PDF, Word document, or `.pptx` slide deck into a synchronized multi-agent interactive classroom led by default faculty **Mr.Rajkumar KK** (*Technical Storyteller and Assistant Professor in ECE, SNS Institutions*).

### Key Capabilities
- **6-Role Multi-Agent Classroom:** Synchronized Lead Teacher (**Mr.Rajkumar KK**), Teaching Assistant, and distinct AI Student Peers asking intuitive questions and debating concepts in real time.
- **Interactive Simulations & Whiteboard Stage:** Animated spotlight slides, live chalkboard/whiteboard drawings, HTML/JS engineering simulators, and AI-graded quizzes.
- **In-Browser Classroom Editor (`EDIT` Mode):** Enabled by default (`NEXT_PUBLIC_MAIC_EDITOR_ENABLED=true`) to inspect and customize generated slides, scripts, and scenes directly.
- **Portable Exports & `.pptx` Import:** One-click export to **PowerPoint (`.pptx`)**, **standalone offline HTML**, or `.zip`, plus direct `.pptx` import (`NEXT_PUBLIC_ENABLE_PPTX_IMPORT=true`).
- **Gemini + PostgreSQL Persistence:** Powered by Google Gemini (`gemini-3.5-flash` primary, `gemini-3.5-flash-lite` fallback) and PostgreSQL (`DATABASE_URL`) with access-code protection (`ACCESS_CODE`).

---

## Local Development

```bash
pnpm install
cp .env.example .env.local
# Configure DATABASE_URL and GOOGLE_API_KEY in .env.local or openmaic.yml
pnpm dev
```

For full container builds from source, see [`Dockerfile.source`](./Dockerfile.source) or [`Dockerfile.builder`](./Dockerfile.builder).

---

## Cloud Deployment (Render 512 MB Free Tier + Supabase PostgreSQL)

This repository includes a one-click [`render.yaml`](./render.yaml) Blueprint and lightweight [`Dockerfile`](./Dockerfile) that fetches the precompiled Alpine Next.js standalone release bundle (`kalaiscope-standalone-alpine.tar.gz`) so Render's 512 MB Free Tier deploys cleanly in ~30–60 seconds without compilation OOM:

1. Click **Deploy to Render** above (`https://render.com/deploy?repo=https://github.com/rajkksns/kalaiscope`).
2. Supply the three runtime environment secrets:
   - `ACCESS_CODE` — shared classroom passcode
   - `GOOGLE_API_KEY` — Google AI Studio / Gemini API key (interpolated cleanly via [`openmaic.render.yml`](./openmaic.render.yml))
   - `DATABASE_URL` — PostgreSQL connection string (e.g., Supabase session pooler)
3. Click **Apply** to deploy `kalaiscope`.

To rebuild the precompiled `v1.6.3` standalone tarball from updated source, trigger the manual **Build Precompiled KalaiScope Standalone Bundle** workflow (`.github/workflows/build-release.yml`).

### Runtime & Deployment Summary

| Component | Configuration |
| :--- | :--- |
| Live Cloud Endpoint | `https://kalaiscope-h7a3.onrender.com` |
| Container Target | Alpine Next.js standalone (`kalaiscope-standalone-alpine.tar.gz`) |
| LLM & Persistence | Google Gemini (`gemini-3.5-flash` / `gemini-3.5-flash-lite`) + PostgreSQL (`DATABASE_URL`) |

---

## Attribution & License

Built upon the open-source foundation of [THU-MAIC/OpenMAIC](https://github.com/THU-MAIC/OpenMAIC) under the **MIT License** (see [`LICENSE`](./LICENSE)).
