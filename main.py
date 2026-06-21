"""
NurseAI Backend — FastAPI + SQLite + Voice Reminders
Run with: uvicorn main:app --reload --port 8000
"""

from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List

from database import Base, engine, get_db
import models, schemas, auth, voice
from scheduler import start_scheduler
from disease_detection import router as detect_router

Base.metadata.create_all(bind=engine)

app = FastAPI(title="NurseAI API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(detect_router)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")

@app.on_event("startup")
async def startup():
    start_scheduler()
    print("NurseAI backend started. Voice reminder scheduler is running.")

@app.post("/auth/register", tags=["Auth"])
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == user.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered. Please sign in.")
    hashed = auth.hash_password(user.password)
    db_user = models.User(
        name=user.name,
        email=user.email,
        hashed_password=hashed,
        age=user.age,
        gender=user.gender,
        blood_group=user.blood_group,
        conditions=user.conditions,
        allergies=user.allergies,
        emergency_contact=user.emergency_contact,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return {"id": db_user.id, "name": db_user.name, "email": db_user.email, "message": "Account created successfully"}

@app.post("/auth/login", tags=["Auth"])
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == form.username).first()
    if not user or not auth.verify_password(form.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    token = auth.create_token({"sub": str(user.id)})
    return {"access_token": token, "token_type": "bearer"}

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    payload = auth.decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = db.query(models.User).filter(models.User.id == int(payload["sub"])).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

@app.get("/profile", tags=["Profile"])
def get_profile(current_user=Depends(get_current_user)):
    return {"id": current_user.id, "name": current_user.name, "email": current_user.email,
            "age": current_user.age, "gender": current_user.gender, "blood_group": current_user.blood_group,
            "conditions": current_user.conditions, "allergies": current_user.allergies,
            "emergency_contact": current_user.emergency_contact, "created_at": current_user.created_at}

@app.put("/profile", tags=["Profile"])
def update_profile(update: schemas.UserUpdate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    user = db.query(models.User).filter(models.User.id == current_user.id).first()
    for field, value in update.dict(exclude_unset=True).items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return {"id": user.id, "name": user.name, "email": user.email, "age": user.age,
            "gender": user.gender, "blood_group": user.blood_group, "conditions": user.conditions,
            "allergies": user.allergies, "emergency_contact": user.emergency_contact, "created_at": user.created_at}

@app.get("/medicines", tags=["Medicines"])
def get_medicines(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    meds = db.query(models.Medicine).filter(models.Medicine.user_id == current_user.id).all()
    return [{"id": m.id, "name": m.name, "dose": m.dose, "time": m.time, "when_to_take": m.when_to_take,
             "frequency": m.frequency, "notes": m.notes, "color": m.color, "is_active": m.is_active,
             "taken_today": m.taken_today, "last_taken": m.last_taken, "created_at": m.created_at} for m in meds]

@app.post("/medicines", tags=["Medicines"])
def add_medicine(med: schemas.MedicineCreate, background_tasks: BackgroundTasks,
                 db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    db_med = models.Medicine(user_id=current_user.id, name=med.name, dose=med.dose, time=med.time,
                             when_to_take=med.when_to_take, frequency=med.frequency, notes=med.notes,
                             color=med.color, is_active=True)
    db.add(db_med)
    db.commit()
    db.refresh(db_med)
    background_tasks.add_task(voice.test_reminder, current_user.name, med.name)
    return {"id": db_med.id, "name": db_med.name, "dose": db_med.dose, "time": db_med.time,
            "when_to_take": db_med.when_to_take, "frequency": db_med.frequency, "notes": db_med.notes,
            "color": db_med.color, "is_active": db_med.is_active, "taken_today": db_med.taken_today,
            "last_taken": db_med.last_taken, "created_at": db_med.created_at}

@app.patch("/medicines/{med_id}/taken", tags=["Medicines"])
def mark_taken(med_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    med = db.query(models.Medicine).filter(models.Medicine.id == med_id, models.Medicine.user_id == current_user.id).first()
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")
    med.taken_today = not med.taken_today
    med.last_taken = datetime.utcnow() if med.taken_today else None
    db.commit()
    db.refresh(med)
    return {"id": med.id, "name": med.name, "dose": med.dose, "time": med.time, "when_to_take": med.when_to_take,
            "frequency": med.frequency, "notes": med.notes, "color": med.color, "is_active": med.is_active,
            "taken_today": med.taken_today, "last_taken": med.last_taken, "created_at": med.created_at}

@app.delete("/medicines/{med_id}", tags=["Medicines"])
def delete_medicine(med_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    med = db.query(models.Medicine).filter(models.Medicine.id == med_id, models.Medicine.user_id == current_user.id).first()
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")
    db.delete(med)
    db.commit()
    return {"message": "Deleted"}

@app.post("/medicines/{med_id}/voice-remind", tags=["Medicines"])
def trigger_voice_reminder(med_id: int, background_tasks: BackgroundTasks,
                            db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    med = db.query(models.Medicine).filter(models.Medicine.id == med_id, models.Medicine.user_id == current_user.id).first()
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")
    background_tasks.add_task(voice.speak_reminder, current_user.name, med.name, med.when_to_take, med.dose)
    return {"message": f"Voice reminder triggered for {med.name}"}

@app.get("/vitals", tags=["Vitals"])
def get_vitals(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    vitals = db.query(models.Vital).filter(models.Vital.user_id == current_user.id).order_by(models.Vital.logged_at.desc()).limit(50).all()
    return [{"id": v.id, "type": v.type, "label": v.label, "value": v.value, "unit": v.unit,
             "status": v.status, "logged_at": v.logged_at} for v in vitals]

@app.post("/vitals", tags=["Vitals"])
def log_vital(vital: schemas.VitalCreate, background_tasks: BackgroundTasks,
              db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    db_vital = models.Vital(user_id=current_user.id, type=vital.type, label=vital.label,
                            value=vital.value, unit=vital.unit, status=vital.status)
    db.add(db_vital)
    db.commit()
    db.refresh(db_vital)
    if "High" in vital.status or "Low" in vital.status or "Critical" in vital.status:
        msg = f"Alert! Your {vital.label} reading of {vital.value} {vital.unit} is {vital.status}. Please consult your doctor."
        background_tasks.add_task(voice.speak_text, msg)
    return {"id": db_vital.id, "type": db_vital.type, "label": db_vital.label, "value": db_vital.value,
            "unit": db_vital.unit, "status": db_vital.status, "logged_at": db_vital.logged_at}

@app.delete("/vitals/{vital_id}", tags=["Vitals"])
def delete_vital(vital_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    v = db.query(models.Vital).filter(models.Vital.id == vital_id, models.Vital.user_id == current_user.id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Vital not found")
    db.delete(v)
    db.commit()
    return {"message": "Deleted"}

@app.get("/journals", tags=["Journal"])
def get_journals(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    entries = db.query(models.Journal).filter(models.Journal.user_id == current_user.id).order_by(models.Journal.created_at.desc()).all()
    return [{"id": e.id, "text": e.text, "mood": e.mood, "created_at": e.created_at} for e in entries]

@app.post("/journals", tags=["Journal"])
def create_journal(entry: schemas.JournalCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    db_entry = models.Journal(user_id=current_user.id, text=entry.text, mood=entry.mood)
    db.add(db_entry)
    db.commit()
    db.refresh(db_entry)
    return {"id": db_entry.id, "text": db_entry.text, "mood": db_entry.mood, "created_at": db_entry.created_at}

@app.delete("/journals/{entry_id}", tags=["Journal"])
def delete_journal(entry_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    e = db.query(models.Journal).filter(models.Journal.id == entry_id, models.Journal.user_id == current_user.id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Entry not found")
    db.delete(e)
    db.commit()
    return {"message": "Deleted"}

@app.get("/moods", tags=["Mood"])
def get_moods(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    moods = db.query(models.Mood).filter(models.Mood.user_id == current_user.id).order_by(models.Mood.logged_at.desc()).limit(30).all()
    return [{"id": m.id, "mood": m.mood, "emoji": m.emoji, "logged_at": m.logged_at} for m in moods]

@app.post("/moods", tags=["Mood"])
def log_mood(mood: schemas.MoodCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    db_mood = models.Mood(user_id=current_user.id, mood=mood.mood, emoji=mood.emoji)
    db.add(db_mood)
    db.commit()
    db.refresh(db_mood)
    return {"id": db_mood.id, "mood": db_mood.mood, "emoji": db_mood.emoji, "logged_at": db_mood.logged_at}

@app.post("/voice/speak", tags=["Voice"])
def speak(payload: schemas.VoicePayload, background_tasks: BackgroundTasks, current_user=Depends(get_current_user)):
    background_tasks.add_task(voice.speak_text, payload.message)
    return {"message": "Speaking..."}

@app.get("/", tags=["Health"])
def root():
    return {"status": "NurseAI backend is running", "version": "1.0.0"}