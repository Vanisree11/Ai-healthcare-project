"""
scheduler.py — Checks medicine times every minute and fires voice reminders
"""

from apscheduler.schedulers.background import BackgroundScheduler
from datetime import datetime
from database import SessionLocal
import  models
import  voice


def check_and_remind():
    now = datetime.now()
    current_time = now.strftime("%H:%M")

    print(f"[Scheduler] Checking reminders at {current_time}...")

    db = SessionLocal()
    try:
        medicines = db.query(models.Medicine).filter(
            models.Medicine.time == current_time,
            models.Medicine.is_active == True,
            models.Medicine.taken_today == False,
        ).all()

        if not medicines:
            print(f"[Scheduler] No reminders at {current_time}")
        
        for med in medicines:
            user = db.query(models.User).filter(models.User.id == med.user_id).first()
            patient_name = user.name if user else "Patient"
            print(f"[Scheduler] REMINDER TRIGGERED → {patient_name}: {med.name} at {current_time}")
            voice.speak_reminder(
                patient_name=patient_name,
                medicine_name=med.name,
                when=med.when_to_take or "as prescribed",
                dose=med.dose or "",
            )

        # Reset taken_today at midnight
        if current_time == "00:00":
            db.query(models.Medicine).update({"taken_today": False})
            db.commit()
            print("[Scheduler] Daily medicine status reset for all patients.")

    except Exception as e:
        print(f"[Scheduler] Error: {e}")
    finally:
        db.close()


def start_scheduler():
    scheduler = BackgroundScheduler()
    scheduler.add_job(
        check_and_remind,
        trigger="interval",
        minutes=1,
        id="medicine_reminder",
        replace_existing=True,
    )
    scheduler.start()
    print("✅ Voice reminder scheduler started — checking every minute.")