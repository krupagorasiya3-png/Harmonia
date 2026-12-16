# PROJECT HARMONIA
### *Your AI Companion for Every Phase of Womanhood*

Harmonia is an AI-powered women's wellness, menstrual cycle, PCOD/PCOS support, and emotional intelligence platform built with **React + TypeScript + Tailwind CSS + Framer Motion + Recharts** on the frontend and **FastAPI + SQLAlchemy + Scikit-learn + ReportLab** on the backend.

---

## Architecture

- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, Lucide React, Framer Motion, Recharts.
- **Backend (`backend/`)**: Python FastAPI, Pydantic v2, SQLAlchemy 2.x, PyJWT, NumPy, ReportLab PDF generation, HTTPX async LLM client.
- **Database**: 21+ relational models supporting **PostgreSQL** (`DATABASE_URL=postgresql+psycopg2://...`) and defaulting to local **SQLite** (`backend/harmonia.db`) for zero-configuration prototype startup.
- **AI Companion (`backend/app/services/ai_companion.py`)**:
  - Supports **Google Gemini** (`GEMINI_API_KEY`) or **OpenAI** (`OPENAI_API_KEY`) via backend environment variables (never exposed in frontend code).
  - When no external API key is configured, runs a clearly labeled **Demo Contextual Wellness Assistant** supporting English, Hindi, Hinglish, Gujarati, and Gujlish with medical safety guardrails and crisis escalation support.

---

## Quick Start

### 1. Backend Setup
```bash
cd backend
.venv\Scripts\uvicorn app.main:app --reload --port 8000
```
API docs are available at `http://localhost:8000/docs`.

### 2. Frontend Setup
```bash
cd frontend
npm run dev
```
Open `http://localhost:5173`.

### 3. Environment Variables (Optional)
Copy `.env.example` to `.env` at the repository root to configure:
- `DATABASE_URL` (for PostgreSQL)
- `GEMINI_API_KEY` or `OPENAI_API_KEY` + `LLM_PROVIDER` (to enable live LLM replies instead of the Demo Contextual Assistant)
- `SECRET_KEY` (JWT signing secret)

---

## Demo Accounts
On startup, Harmonia seeds clearly labeled demonstration data:
- **Primary Demo Account:** `ananya.demo@harmonia.health` / `HarmoniaDemo2026!` (or click **Try Demo Account (Ananya)** on the login screen)
- **Partner Demo Account:** `arjun.partner@harmonia.health` / `PartnerDemo2026!` (or click **Demo Partner View (Arjun)** on the login screen)
