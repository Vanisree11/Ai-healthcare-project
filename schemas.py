"""
schemas.py — Pydantic models for request validation and response shaping
"""

from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


# ── AUTH ─────────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    age: Optional[int] = None
    gender: Optional[str] = "Not specified"
    blood_group: Optional[str] = None
    conditions: Optional[str] = None
    allergies: Optional[str] = None
    emergency_contact: Optional[str] = None

class UserUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    conditions: Optional[str] = None
    allergies: Optional[str] = None
    emergency_contact: Optional[str] = None

class UserOut(BaseModel):
    id: int
    name: str
    email: str
    age: Optional[int]
    gender: Optional[str]
    blood_group: Optional[str]
    conditions: Optional[str]
    allergies: Optional[str]
    emergency_contact: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str


# ── MEDICINE ──────────────────────────────────────────────────────────────────

class MedicineCreate(BaseModel):
    name: str
    dose: Optional[str] = None
    time: str                          # "08:00"
    when_to_take: Optional[str] = "After food"
    frequency: Optional[str] = "Once daily"
    notes: Optional[str] = None
    color: Optional[str] = "mint"

class MedicineUpdate(BaseModel):
    name: Optional[str] = None
    dose: Optional[str] = None
    time: Optional[str] = None
    when_to_take: Optional[str] = None
    frequency: Optional[str] = None
    notes: Optional[str] = None
    color: Optional[str] = None
    is_active: Optional[bool] = None
    taken_today: Optional[bool] = None

class MedicineOut(BaseModel):
    id: int
    name: str
    dose: Optional[str]
    time: str
    when_to_take: Optional[str]
    frequency: Optional[str]
    notes: Optional[str]
    color: Optional[str]
    is_active: bool
    taken_today: bool
    last_taken: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True


# ── VITALS ────────────────────────────────────────────────────────────────────

class VitalCreate(BaseModel):
    type: str       # "bp", "sugar", "temp", "hr", "spo2", "weight"
    label: str      # "Blood Pressure"
    value: str      # "118/76"
    unit: str       # "mmHg"
    status: str     # "Normal ✓"

class VitalOut(BaseModel):
    id: int
    type: str
    label: str
    value: str
    unit: str
    status: str
    logged_at: datetime

    class Config:
        from_attributes = True


# ── JOURNAL ───────────────────────────────────────────────────────────────────

class JournalCreate(BaseModel):
    text: str
    mood: Optional[str] = None

class JournalOut(BaseModel):
    id: int
    text: str
    mood: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


# ── MOOD ──────────────────────────────────────────────────────────────────────

class MoodCreate(BaseModel):
    mood: str
    emoji: Optional[str] = None

class MoodOut(BaseModel):
    id: int
    mood: str
    emoji: Optional[str]
    logged_at: datetime

    class Config:
        from_attributes = True


# ── VOICE ─────────────────────────────────────────────────────────────────────

class VoicePayload(BaseModel):
    message: str