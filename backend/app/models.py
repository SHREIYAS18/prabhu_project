from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, JSON, Text
from sqlalchemy.orm import relationship
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    otr_id = Column(String(40), unique=True, index=True, nullable=False)
    full_name = Column(String(120), nullable=False)
    father_or_spouse_name = Column(String(120), nullable=True)
    date_of_birth = Column(String(20), nullable=True)
    age = Column(Integer, default=21)
    gender = Column(String(20), default="Other")
    email = Column(String(120), unique=True, index=True, nullable=False)
    mobile = Column(String(20), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), default="user")  # user | admin

    state = Column(String(60), default="Tamil Nadu")
    district = Column(String(60), default="Chennai")
    residence_type = Column(String(20), default="Urban")
    address = Column(Text, nullable=True)
    pincode = Column(String(12), nullable=True)

    community_category = Column(String(30), default="General")
    annual_income = Column(Integer, default=200000)
    occupation = Column(String(60), default="Student")
    education_qualification = Column(String(80), default="Undergraduate")
    disability = Column(Boolean, default=False)
    aadhaar_last4 = Column(String(4), nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    applications = relationship("Application", back_populates="user")

class Scheme(Base):
    __tablename__ = "schemes"

    id = Column(Integer, primary_key=True, index=True)
    external_id = Column(String(80), unique=True, index=True, nullable=False)
    title = Column(String(240), nullable=False)
    source_portal = Column(String(120), nullable=False)
    portal_url = Column(String(300), nullable=False)
    item_type = Column(String(20), default="scheme")  # scheme | exam
    level = Column(String(30), default="Central")  # Central | State | Recruitment
    state = Column(String(60), default="All India")
    field_category = Column(String(80), index=True, nullable=False)
    benefit_summary = Column(Text, nullable=False)
    last_date = Column(String(20), nullable=True)  # YYYY-MM-DD
    eligibility_rules = Column(JSON, default=dict)
    required_documents = Column(JSON, default=list)
    last_synced_at = Column(DateTime, default=datetime.utcnow)

    applications = relationship("Application", back_populates="scheme")

class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    reference_no = Column(String(40), unique=True, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    scheme_id = Column(Integer, ForeignKey("schemes.id"), nullable=False)
    field_category = Column(String(80), index=True, nullable=False)
    form_data = Column(JSON, default=dict)
    status = Column(String(30), default="Submitted")
    submitted_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="applications")
    scheme = relationship("Scheme", back_populates="applications")
