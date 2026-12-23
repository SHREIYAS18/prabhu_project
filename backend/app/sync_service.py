from datetime import datetime
from sqlalchemy.orm import Session
from .models import Scheme

OFFICIAL_PORTAL_CATALOG = [
    # ==================== WELFARE SCHEMES (ACTIVE) ====================
    {
        "external_id": "myscheme-pm-kisan",
        "title": "PM-KISAN Samman Nidhi",
        "source_portal": "myScheme / Central",
        "portal_url": "https://pmkisan.gov.in/",
        "item_type": "scheme",
        "level": "Central",
        "state": "All India",
        "field_category": "Agriculture",
        "benefit_summary": "₹6,000/year direct income support in three installments.",
        "last_date": "2027-03-31",
        "eligibility_rules": {"occupations": ["Farmer"], "max_income": 300000, "min_age": 18},
        "required_documents": ["Aadhaar Card", "Land Ownership Record", "Bank Passbook"],
    },
    {
        "external_id": "tn-pudhumai-pen",
        "title": "Moovalur Ramamirtham Ammaiyar Higher Education Assurance (Pudhumai Penn)",
        "source_portal": "Tamil Nadu Portal",
        "portal_url": "https://www.pudhumaipenn.tn.gov.in/",
        "item_type": "scheme",
        "level": "State",
        "state": "Tamil Nadu",
        "field_category": "Education",
        "benefit_summary": "₹1,000/month direct transfer for eligible college women.",
        "last_date": "2027-02-28",
        "eligibility_rules": {"genders": ["Female"], "states": ["Tamil Nadu"], "min_age": 17, "max_age": 28},
        "required_documents": ["Aadhaar Card", "School TC", "College Bonafide"],
    },
    {
        "external_id": "pmjay-health",
        "title": "Ayushman Bharat PM-JAY",
        "source_portal": "myScheme / NHA",
        "portal_url": "https://pmjay.gov.in/",
        "item_type": "scheme",
        "level": "Central",
        "state": "All India",
        "field_category": "Healthcare",
        "benefit_summary": "Health coverage up to ₹5 lakh per family per year.",
        "last_date": "2027-12-31",
        "eligibility_rules": {"max_income": 250000},
        "required_documents": ["Aadhaar / Ration Card", "Income Certificate"],
    },
    {
        "external_id": "ka-gruha-lakshmi",
        "title": "Karnataka Gruha Lakshmi Scheme",
        "source_portal": "Karnataka Seva Sindhu",
        "portal_url": "https://sevasindhu.karnataka.gov.in/",
        "item_type": "scheme",
        "level": "State",
        "state": "Karnataka",
        "field_category": "Women & Welfare",
        "benefit_summary": "₹2,000/month financial assistance to women heads of households.",
        "last_date": "2027-06-30",
        "eligibility_rules": {"genders": ["Female"], "states": ["Karnataka"]},
        "required_documents": ["Aadhaar Card", "Ration Card", "Bank Account Details"],
    },
    {
        "external_id": "kl-life-mission",
        "title": "Kerala LIFE Mission Housing Scheme",
        "source_portal": "Kerala Gov Portal",
        "portal_url": "https://lifemission.kerala.gov.in/",
        "item_type": "scheme",
        "level": "State",
        "state": "Kerala",
        "field_category": "Housing",
        "benefit_summary": "Safe housing support for homeless families in Kerala.",
        "last_date": "2027-04-30",
        "eligibility_rules": {"states": ["Kerala"], "max_income": 300000},
        "required_documents": ["Ration Card", "Income Certificate", "Land/No-House Certificate"],
    },
    # ==================== WELFARE SCHEMES (CLOSED) ====================
    {
        "external_id": "nsp-post-matric-2025",
        "title": "National Post-Matric Scholarship (Cycle 2025–26)",
        "source_portal": "National Scholarship Portal",
        "portal_url": "https://scholarships.gov.in/",
        "item_type": "scheme",
        "level": "Central",
        "state": "All India",
        "field_category": "Education",
        "benefit_summary": "Tuition fee reimbursement and maintenance allowance.",
        "last_date": "2026-10-31",
        "eligibility_rules": {"occupations": ["Student"], "max_income": 250000},
        "required_documents": ["Community Certificate", "Income Certificate", "Fee Receipt"],
    },
    {
        "external_id": "tn-magalir-urimai-phase1",
        "title": "Kalaignar Magalir Urimai Thogai (Special Drive Phase 1)",
        "source_portal": "Tamil Nadu Portal",
        "portal_url": "https://kmut.tn.gov.in/",
        "item_type": "scheme",
        "level": "State",
        "state": "Tamil Nadu",
        "field_category": "Women & Welfare",
        "benefit_summary": "₹1,000/month entitlement for eligible women family heads.",
        "last_date": "2026-09-15",
        "eligibility_rules": {"genders": ["Female"], "states": ["Tamil Nadu"], "max_income": 250000},
        "required_documents": ["Smart Ration Card", "Aadhaar Card", "Bank Passbook"],
    },
    {
        "external_id": "mh-ladki-bahin-2026",
        "title": "Maharashtra Mukhyamantri Majhi Ladki Bahin (Batch 2026)",
        "source_portal": "Maharashtra Gov Portal",
        "portal_url": "https://ladakibahin.maharashtra.gov.in/",
        "item_type": "scheme",
        "level": "State",
        "state": "Maharashtra",
        "field_category": "Women & Welfare",
        "benefit_summary": "₹1,500/month financial support for eligible women.",
        "last_date": "2026-11-15",
        "eligibility_rules": {"genders": ["Female"], "states": ["Maharashtra"], "max_income": 250000},
        "required_documents": ["Aadhaar Card", "Domicile Certificate", "Income Proof"],
    },
    # ==================== GOVERNMENT EXAMS (ACTIVE) ====================
    {
        "external_id": "tnpsc-group-4-2027",
        "title": "TNPSC Group IV Combined Civil Services",
        "source_portal": "TNPSC Portal",
        "portal_url": "https://apply.tnpscexams.in/",
        "item_type": "exam",
        "level": "State",
        "state": "Tamil Nadu",
        "field_category": "Employment & Exams",
        "benefit_summary": "State public service recruitment (VAO, Junior Assistant, Typist) with OTR linkage.",
        "last_date": "2027-01-31",
        "eligibility_rules": {"min_age": 18, "max_age": 40},
        "required_documents": ["OTR ID", "Community Certificate", "SSLC/Degree Certificate"],
    },
    {
        "external_id": "rrb-ntpc-2027",
        "title": "Indian Railways RRB NTPC Recruitment",
        "source_portal": "RRB Portal",
        "portal_url": "https://www.rrbapply.gov.in/",
        "item_type": "exam",
        "level": "Central",
        "state": "All India",
        "field_category": "Employment & Exams",
        "benefit_summary": "Centralized Railway Recruitment Board vacancies (Graduate & Undergraduate posts).",
        "last_date": "2027-02-15",
        "eligibility_rules": {"min_age": 18, "max_age": 36},
        "required_documents": ["Photo ID", "Degree/Matric Certificate", "Category Certificate"],
    },
    {
        "external_id": "ssc-cgl-2027",
        "title": "SSC Combined Graduate Level (CGL) Examination",
        "source_portal": "Staff Selection Commission",
        "portal_url": "https://ssc.gov.in/",
        "item_type": "exam",
        "level": "Central",
        "state": "All India",
        "field_category": "Employment & Exams",
        "benefit_summary": "Group B & C recruitment across Central Government ministries and departments.",
        "last_date": "2027-03-10",
        "eligibility_rules": {"min_age": 18, "max_age": 32},
        "required_documents": ["Aadhaar Card", "Degree Certificate", "Passport Photo"],
    },
    {
        "external_id": "ibps-po-2027",
        "title": "IBPS Probationary Officer (PO) Common Recruitment",
        "source_portal": "IBPS Portal",
        "portal_url": "https://www.ibps.in/",
        "item_type": "exam",
        "level": "Central",
        "state": "All India",
        "field_category": "Employment & Exams",
        "benefit_summary": "Officer-scale recruitment across participating public sector banks.",
        "last_date": "2027-04-20",
        "eligibility_rules": {"min_age": 20, "max_age": 30},
        "required_documents": ["Photo ID", "Graduation Marksheet", "Signature Scan"],
    },
    # ==================== GOVERNMENT EXAMS (CLOSED) ====================
    {
        "external_id": "upsc-cse-2026",
        "title": "UPSC Civil Services Preliminary Exam (Cycle 2026)",
        "source_portal": "UPSC Portal",
        "portal_url": "https://upsc.gov.in/",
        "item_type": "exam",
        "level": "Central",
        "state": "All India",
        "field_category": "Employment & Exams",
        "benefit_summary": "All-India Services recruitment (IAS, IPS, IFS) preliminary examination cycle.",
        "last_date": "2026-06-30",
        "eligibility_rules": {"min_age": 21, "max_age": 32},
        "required_documents": ["OTR Profile", "Degree Certificate", "ID Proof"],
    },
]

EXAM_PREP_RESOURCES = {
    "syllabus": [
        {
            "id": "tnpsc-gs",
            "exam": "TNPSC Group IV",
            "subject": "General Studies & Tamil Eligibility",
            "topics": ["Indian Polity & Constitution", "Tamil Nadu History & Culture", "General Science", "Current Affairs"],
        },
        {
            "id": "rrb-math",
            "exam": "RRB NTPC",
            "subject": "Mathematics & Reasoning",
            "topics": ["Number System & Percentages", "Time, Speed & Distance", "Coding-Decoding", "Syllogism & Puzzles"],
        },
        {
            "id": "ssc-eng",
            "exam": "SSC CGL / IBPS PO",
            "subject": "English & Quantitative Aptitude",
            "topics": ["Reading Comprehension", "Error Spotting", "Data Interpretation", "Profit, Loss & Interest"],
        },
    ],
    "mock_questions": [
        {
            "id": "q1",
            "exam": "TNPSC / Polity",
            "question": "Which article of the Indian Constitution guarantees the Right to Equality?",
            "options": ["Article 14", "Article 19", "Article 21", "Article 32"],
            "answer": "Article 14",
        },
        {
            "id": "q2",
            "exam": "RRB / Aptitude",
            "question": "A train travels 180 km in 3 hours. What is its average speed?",
            "options": ["45 km/h", "50 km/h", "60 km/h", "75 km/h"],
            "answer": "60 km/h",
        },
        {
            "id": "q3",
            "exam": "SSC / General Knowledge",
            "question": "Which body conducts the Civil Services Examination in India?",
            "options": ["SSC", "UPSC", "IBPS", "RRB"],
            "answer": "UPSC",
        },
        {
            "id": "q4",
            "exam": "Banking / Economy",
            "question": "Who is the banker to the Government of India?",
            "options": ["SBI", "SEBI", "RBI", "NABARD"],
            "answer": "RBI",
        },
    ],
}

def sync_schemes_from_portals(db: Session) -> dict:
    created = 0
    updated = 0
    now = datetime.utcnow()

    for item in OFFICIAL_PORTAL_CATALOG:
        existing = db.query(Scheme).filter(Scheme.external_id == item["external_id"]).first()
        if existing:
            for k, v in item.items():
                setattr(existing, k, v)
            existing.last_synced_at = now
            updated += 1
        else:
            db.add(Scheme(**item, last_synced_at=now))
            created += 1

    db.commit()
    return {"created": created, "updated": updated, "synced_at": now.isoformat()}
