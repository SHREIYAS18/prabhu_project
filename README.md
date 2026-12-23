# SchemeSetu AI Portal v3 (Two Major Services · 4 Unified Modules)

## Architecture
One unified application with separate dashboard sections:

1. **Welfare Schemes** (Discover & Filter Active/Closed Central, TN, and Other-State schemes)
2. **Applications & Tracking** (In-site pre-filled submission form modal + Completed tab with reference IDs)
3. **Government Exams** (Discover TNPSC, RRB, SSC, UPSC, Banking exams with eligibility, dates & in-site exam application)
4. **Exam Preparation** (Interactive syllabus checklist, study topics, and quick MCQ mock-test practice)

## Admin Account (Pre-Seeded)
- Username / OTR ID: `Prabhu`
- Password: `Prabhu@2026`
- Captcha: `TN7R9B`

## Run Locally (Without Docker)
### 1. Backend (FastAPI + SQLite/PostgreSQL)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.
