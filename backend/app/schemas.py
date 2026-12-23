from pydantic import BaseModel, EmailStr
from typing import Optional, Dict, Any

class RegisterRequest(BaseModel):
    full_name: str
    father_or_spouse_name: Optional[str] = None
    date_of_birth: Optional[str] = None
    age: int = 21
    gender: str = "Other"
    email: EmailStr
    mobile: str
    password: str
    state: str = "Tamil Nadu"
    district: str = "Chennai"
    residence_type: str = "Urban"
    address: Optional[str] = None
    pincode: Optional[str] = None
    community_category: str = "General"
    annual_income: int = 200000
    occupation: str = "Student"
    education_qualification: str = "Undergraduate"
    disability: bool = False
    aadhaar_last4: Optional[str] = None

class LoginRequest(BaseModel):
    identifier: str  # Username / OTR ID / Email
    password: str

class ApplyRequest(BaseModel):
    scheme_id: int
    form_data: Dict[str, Any] = {}
