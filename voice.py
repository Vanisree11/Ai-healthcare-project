"""
voice.py — Voice reminders using pyttsx3 (works offline on Windows)
"""

import os
import threading
import time


def speak_text(message: str):
    """Speak text aloud on computer speakers."""
    def _run():
        print(f"[Voice] Speaking: {message[:60]}...")

        # METHOD 1 — pyttsx3 (best for Windows, works offline)
        try:
            import pyttsx3
            engine = pyttsx3.init()
            engine.setProperty('rate', 140)
            engine.setProperty('volume', 1.0)
            # Use female voice if available
            voices = engine.getProperty('voices')
            for v in voices:
                if any(x in v.name.lower() for x in ['female', 'zira', 'hazel', 'susan']):
                    engine.setProperty('voice', v.id)
                    break
            engine.say(message)
            engine.runAndWait()
            engine.stop()
            print("[Voice] pyttsx3 spoke successfully")
            return
        except Exception as e:
            print(f"[Voice] pyttsx3 failed: {e}")

        # METHOD 2 — gTTS + PowerShell (Windows fallback)
        try:
            from gtts import gTTS
            filepath = os.path.join(os.getcwd(), "reminder.mp3")
            tts = gTTS(text=message, lang='en', slow=False)
            tts.save(filepath)
            if os.name == "nt":
                ps = (
                    'powershell -Command "'
                    'Add-Type -AssemblyName presentationCore;'
                    '$mp = New-Object system.windows.media.mediaplayer;'
                    f'$mp.open(\\"{filepath}\\");'
                    '$mp.Play();'
                    'Start-Sleep -s 12;'
                    '$mp.Stop()"'
                )
                os.system(ps)
            else:
                os.system(f"afplay '{filepath}' 2>/dev/null || mpg123 -q '{filepath}' 2>/dev/null")
            print("[Voice] gTTS spoke successfully")
        except Exception as e:
            print(f"[Voice] gTTS also failed: {e}")

    t = threading.Thread(target=_run, daemon=True)
    t.start()


def speak_reminder(patient_name: str, medicine_name: str, when: str = "after food", dose: str = ""):
    dose_part = f", {dose}" if dose else ""
    message = (
        f"Hello {patient_name}! "
        f"This is your Nurse AI medicine reminder. "
        f"It is time to take your medicine — {medicine_name}{dose_part}, {when}. "
        f"Please take your medicine now. "
        f"Do not forget. Taking medicine on time is very important for your health. "
        f"Stay healthy and take care!"
    )
    print(f"[Voice] Reminder → {patient_name}: {medicine_name}")
    speak_text(message)


def speak_vitals_alert(patient_name: str, vital_name: str, value: str, unit: str, status: str):
    message = (
        f"Health alert for {patient_name}. "
        f"Your {vital_name} reading of {value} {unit} is {status}. "
        f"Please consult your doctor as soon as possible."
    )
    speak_text(message)


def test_reminder(patient_name: str, medicine_name: str):
    def _delayed():
        time.sleep(3)
        msg = (
            f"Medicine reminder saved! "
            f"I will remind {patient_name} to take {medicine_name} every day at the scheduled time. "
            f"Stay healthy!"
        )
        speak_text(msg)
    threading.Thread(target=_delayed, daemon=True).start()