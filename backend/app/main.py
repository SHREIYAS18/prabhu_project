import uuid
from datetime import date
from fastapi import FastAPI, Depends, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .models import User, Scheme, Application
from .schemas import RegisterRequest, LoginRequest, ApplyRequest
from .auth import hash_password, verify_password, create_access_token
from .sync_service import sync_schemes_from_portals, EXAM_PREP_RESOURCES

Base.metadata.create_all(bind=engine)

app = FastAPI(title="SchemeSetu AI Portal API v3", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def ensure_admin_user(db: Session):
    admin = db.query(User).filter(User.otr_id == "Prabhu").first()
    if not admin:
        admin = User(
            otr_id="Prabhu",
            full_name="Prabhu (Admin)",
            email="prabhu.admin@schemesetu.gov.in",
            mobile="9000000000",
            password_hash=hash_password("Prabhu@2026"),
            role="admin",
            state="Tamil Nadu",
            district="Chennai",
            occupation="Administrator",
        )
        db.add(admin)
        db.commit()

@app.on_event("startup")
def startup_tasks():
    db = next(get_db())
    try:
        ensure_admin_user(db)
        sync_schemes_from_portals(db)
    finally:
        db.close()

@app.post("/api/auth/register")
def register_user(payload: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    otr_id = f"OTR-{uuid.uuid4().hex[:8].upper()}"
    user = User(
        otr_id=otr_id,
        full_name=payload.full_name,
        father_or_spouse_name=payload.father_or_spouse_name,
        date_of_birth=payload.date_of_birth,
        age=payload.age,
        gender=payload.gender,
        email=payload.email,
        mobile=payload.mobile,
        password_hash=hash_password(payload.password),
        role="user",
        state=payload.state,
        district=payload.district,
        residence_type=payload.residence_type,
        address=payload.address,
        pincode=payload.pincode,
        community_category=payload.community_category,
        annual_income=payload.annual_income,
        occupation=payload.occupation,
        education_qualification=payload.education_qualification,
        disability=payload.disability,
        aadhaar_last4=payload.aadhaar_last4,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.id), "role": user.role, "otr_id": user.otr_id})
    return {"token": token, "user": serialize_user(user)}

@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    user = (
        db.query(User)
        .filter((User.otr_id == ident) | (User.email == ident) | (User.full_name == ident))
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid Username/OTR ID/Email or Password")

    token = create_access_token({"sub": str(user.id), "role": user.role, "otr_id": user.otr_id})
    return {"token": token, "user": serialize_user(user)}

def serialize_user(user: User):
    return {
        "id": user.id,
        "otr_id": user.otr_id,
        "full_name": user.full_name,
        "email": user.email,
        "mobile": user.mobile,
        "role": user.role,
        "state": user.state,
        "district": user.district,
        "community_category": user.community_category,
        "annual_income": user.annual_income,
        "occupation": user.occupation,
        "education_qualification": user.education_qualification,
        "aadhaar_last4": user.aadhaar_last4,
    }

@app.get("/api/schemes")
def list_schemes(
    status: str = "active",  # active | closed | all
    item_type: str = "all",  # scheme | exam | all
    field: str | None = None,
    state: str | None = None,
    db: Session = Depends(get_db),
):
    today_iso = date.today().isoformat()
    q = db.query(Scheme)
    if item_type and item_type != "all":
        q = q.filter(Scheme.item_type == item_type)
    if field and field != "All":
        q = q.filter(Scheme.field_category == field)
    if state and state != "All":
        q = q.filter(Scheme.state == state)

    rows = q.order_by(Scheme.id.asc()).all()
    results = []
    for s in rows:
        is_active = True if not s.last_date else s.last_date >= today_iso
        if status == "active" and not is_active:
            continue
        if status == "closed" and is_active:
            continue
        results.append({
            "id": s.id,
            "external_id": s.external_id,
            "title": s.title,
            "source_portal": s.source_portal,
            "item_type": s.item_type,
            "level": s.level,
            "state": s.state,
            "field_category": s.field_category,
            "benefit_summary": s.benefit_summary,
            "last_date": s.last_date,
            "is_active": is_active,
            "eligibility_rules": s.eligibility_rules,
            "required_documents": s.required_documents,
        })
    return results

@app.get("/api/exam-prep")
def get_exam_prep():
    return EXAM_PREP_RESOURCES

@app.post("/api/schemes/sync")
def sync_schemes(db: Session = Depends(get_db)):
    return {"status": "ok", **sync_schemes_from_portals(db)}

@app.post("/api/applications")
def submit_application(
    payload: ApplyRequest,
    x_user_id: int = Header(...),
    db: Session = Depends(get_db),
):
    scheme = db.query(Scheme).filter(Scheme.id == payload.scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Item not found")
    today_iso = date.today().isoformat()
    if scheme.last_date and scheme.last_date < today_iso:
        raise HTTPException(status_code=400, detail="Application deadline has ended.")
    user = db.query(User).filter(User.id == x_user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    existing = (
        db.query(Application)
        .filter(Application.user_id == user.id, Application.scheme_id == scheme.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail=f"Already submitted (Ref: {existing.reference_no})")

    ref_no = f"APP-{uuid.uuid4().hex[:8].upper()}"
    app_row = Application(
        reference_no=ref_no,
        user_id=user.id,
        scheme_id=scheme.id,
        field_category=scheme.field_category,
        form_data=payload.form_data,
        status="Submitted",
    )
    db.add(app_row)
    db.commit()
    db.refresh(app_row)
    return {
        "reference_no": app_row.reference_no,
        "status": app_row.status,
        "field_category": app_row.field_category,
        "scheme_title": scheme.title,
    }

@app.get("/api/applications/me")
def my_applications(x_user_id: int = Header(...), db: Session = Depends(get_db)):
    rows = (
        db.query(Application, Scheme)
        .join(Scheme, Application.scheme_id == Scheme.id)
        .filter(Application.user_id == x_user_id)
        .order_by(Application.submitted_at.desc())
        .all()
    )
    return [
        {
            "reference_no": a.reference_no,
            "scheme_id": s.id,
            "scheme_title": s.title,
            "item_type": s.item_type,
            "level": s.level,
            "state": s.state,
            "field_category": a.field_category,
            "status": a.status,
            "form_data": a.form_data or {},
            "submitted_at": a.submitted_at.isoformat(),
        }
        for a, s in rows
    ]

@app.get("/api/admin/analytics")
def admin_analytics(db: Session = Depends(get_db)):
    total_users = db.query(func.count(User.id)).scalar() or 0
    total_applications = db.query(func.count(Application.id)).scalar() or 0
    total_schemes = db.query(func.count(Scheme.id)).filter(Scheme.item_type == "scheme").scalar() or 0
    total_exams = db.query(func.count(Scheme.id)).filter(Scheme.item_type == "exam").scalar() or 0

    rows = (
        db.query(Application.field_category, func.count(Application.id))
        .group_by(Application.field_category)
        .all()
    )
    by_field = [{"field_category": field, "count": count} for field, count in rows]

    recent_apps = (
        db.query(Application, User, Scheme)
        .join(User, Application.user_id == User.id)
        .join(Scheme, Application.scheme_id == Scheme.id)
        .order_by(Application.submitted_at.desc())
        .limit(100)
        .all()
    )

    return {
        "total_users": total_users,
        "total_applications": total_applications,
        "total_schemes": total_schemes,
        "total_exams": total_exams,
        "by_field": by_field,
        "applications": [
            {
                "reference_no": a.reference_no,
                "applicant_name": u.full_name,
                "otr_id": u.otr_id,
                "scheme_title": s.title,
                "item_type": s.item_type,
                "field_category": a.field_category,
                "status": a.status,
                "submitted_at": a.submitted_at.isoformat(),
            }
            for a, u, s in recent_apps
        ],
    }
