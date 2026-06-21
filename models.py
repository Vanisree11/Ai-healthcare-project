"""
models.py — SQLAlchemy ORM models (database tables)
"""

from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, Float, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base


class User(Base):
    __tablename__ = "users"

    id                = Column(Integer, primary_key=True, index=True)
    name              = Column(String(100), nullable=False)
    email             = Column(String(150), unique=True, index=True, nullable=False)
    hashed_password   = Column(String(200), nullable=False)
    age               = Column(Integer, nullable=True)
    gender            = Column(String(30), default="Not specified")
    blood_group       = Column(String(10), nullable=True)
    conditions        = Column(Text, nullable=True)         # e.g. "Diabetes, Hypertension"
    allergies         = Column(Text, nullable=True)         # e.g. "Penicillin"
    emergency_contact = Column(String(200), nullable=True)
    created_at        = Column(DateTime, default=datetime.utcnow)

    medicines = relationship("Medicine", back_populates="user", cascade="all, delete")
    vitals    = relationship("Vital",    back_populates="user", cascade="all, delete")
    journals  = relationship("Journal",  back_populates="user", cascade="all, delete")
    moods     = relationship("Mood",     back_populates="user", cascade="all, delete")


class Medicine(Base):
    __tablename__ = "medicines"

    id           = Column(Integer, primary_key=True, index=True)
    user_id      = Column(Integer, ForeignKey("users.id"), nullable=False)
    name         = Column(String(200), nullable=False)      # e.g. "Metformin 500mg"
    dose         = Column(String(100), nullable=True)       # e.g. "1 tablet"
    time         = Column(String(10), nullable=False)       # e.g. "08:00"
    when_to_take = Column(String(50), default="After food") # e.g. "After food"
    frequency    = Column(String(50), default="Once daily")
    notes        = Column(Text, nullable=True)
    color        = Column(String(20), default="mint")
    is_active    = Column(Boolean, default=True)
    taken_today  = Column(Boolean, default=False)
    last_taken   = Column(DateTime, nullable=True)
    created_at   = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="medicines")


class Vital(Base):
    __tablename__ = "vitals"

    id        = Column(Integer, primary_key=True, index=True)
    user_id   = Column(Integer, ForeignKey("users.id"), nullable=False)
    type      = Column(String(30), nullable=False)    # bp, sugar, temp, hr, spo2, weight
    label     = Column(String(60), nullable=False)    # "Blood Pressure"
    value     = Column(String(30), nullable=False)    # "118/76" or "98.4"
    unit      = Column(String(20), nullable=False)    # "mmHg", "°F", etc.
    status    = Column(String(50), default="")        # "Normal ✓", "High", etc.
    logged_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="vitals")


class Journal(Base):
    __tablename__ = "journals"

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id"), nullable=False)
    text       = Column(Text, nullable=False)
    mood       = Column(String(30), nullable=True)    # optional mood tag
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="journals")


class Mood(Base):
    __tablename__ = "moods"

    id        = Column(Integer, primary_key=True, index=True)
    user_id   = Column(Integer, ForeignKey("users.id"), nullable=False)
    mood      = Column(String(30), nullable=False)   # "Happy", "Anxious", etc.
    emoji     = Column(String(10), nullable=True)
    logged_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="moods")