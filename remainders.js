// NurseAI — Voice Medicine Reminder Engine
// Add to index.html before </body>: <script src="reminder.js"></script>

const ReminderEngine = (() => {
  const API_URL = 'http://127.0.0.1:8000';
  let audioCtx = null;
  let audioUnlocked = false;

  // ── STEP 1: Unlock audio on ANY user interaction ───────────────────────────
  // This is the KEY fix — browsers require a tap/click before audio plays
  function unlockAudio() {
    if (audioUnlocked) return;

    // Unlock Web Audio API
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    // Unlock SpeechSynthesis with a silent utterance
    if (window.speechSynthesis) {
      const silent = new SpeechSynthesisUtterance('');
      silent.volume = 0;
      window.speechSynthesis.speak(silent);
      window.speechSynthesis.cancel();
    }

    audioUnlocked = true;
    console.log('✅ Audio unlocked');
  }

  // Attach to every possible user interaction
  ['click','touchstart','touchend','keydown','mousedown','pointerdown'].forEach(evt => {
    document.addEventListener(evt, unlockAudio, { passive: true });
  });

  // ── STEP 2: Play beep alarm sound ─────────────────────────────────────────
  function playAlarmBeep() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      // Play 3 beeps
      [0, 0.4, 0.8].forEach(delay => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.8, audioCtx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + 0.3);
        osc.start(audioCtx.currentTime + delay);
        osc.stop(audioCtx.currentTime + delay + 0.3);
      });
    } catch(e) {
      console.warn('Beep failed:', e);
    }
  }

  // ── STEP 3: Speak voice message ────────────────────────────────────────────
  function speakReminder(med) {
    if (!window.speechSynthesis) {
      alert(`💊 MEDICINE REMINDER!\nTime to take: ${med.name}\nDose: ${med.dose || 'As prescribed'}`);
      return;
    }

    window.speechSynthesis.cancel();

    const name = typeof med === 'string' ? med : med.name;
    const dose = typeof med === 'object' ? (med.dose || '') : '';
    const when = typeof med === 'object' ? (med.when_to_take || '') : '';

    const message = `Attention please! Medicine reminder from NurseAI. It is time to take ${name}. ${dose ? 'Your dose is ' + dose + '.' : ''} ${when ? when + '.' : ''} Please take your medicine now. Do not skip it. This is important for your health.`;

    function speak(text) {
      return new Promise(resolve => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang   = 'en-US';
        u.rate   = 0.75;   // slow and clear for elderly
        u.pitch  = 1.0;
        u.volume = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const best = voices.find(v => v.name === 'Google UK English Female')
          || voices.find(v => v.name === 'Google US English')
          || voices.find(v => v.name.includes('Samantha'))
          || voices.find(v => v.name.includes('Karen'))
          || voices.find(v => v.lang === 'en-US' && !v.name.includes('Male'))
          || voices[0];
        if (best) u.voice = best;

        u.onend = resolve;
        u.onerror = resolve;
        window.speechSynthesis.speak(u);
      });
    }

    // Speak immediately, then repeat after 10 seconds
    async function doSpeak() {
      await speak(message);
      await new Promise(r => setTimeout(r, 10000));
      await speak(message); // repeat once more
    }

    // If voices not loaded yet, wait for them
    if (window.speechSynthesis.getVoices().length === 0) {
      window.speechSynthesis.addEventListener('voiceschanged', () => doSpeak(), { once: true });
    } else {
      doSpeak();
    }
  }

  // ── STEP 4: Show large elderly-friendly banner ────────────────────────────
  function showBanner(med) {
    const old = document.getElementById('nurseai-banner');
    if (old) old.remove();

    if (!document.getElementById('nurseai-style')) {
      const s = document.createElement('style');
      s.id = 'nurseai-style';
      s.textContent = `
        @keyframes nai-in { from{opacity:0;transform:translate(-50%,-40px)} to{opacity:1;transform:translate(-50%,0)} }
        @keyframes nai-ring { 0%,100%{transform:rotate(-10deg)} 50%{transform:rotate(10deg)} }
        #nurseai-banner { animation: nai-in 0.5s ease; }
        .nai-bell { display:inline-block; animation: nai-ring 0.5s ease infinite; }
      `;
      document.head.appendChild(s);
    }

    const b = document.createElement('div');
    b.id = 'nurseai-banner';
    b.style.cssText = `
      position:fixed; top:20px; left:50%; transform:translateX(-50%);
      z-index:999999; width:min(500px,calc(100vw - 24px));
      background:linear-gradient(135deg,#0d6e4f,#1faa74);
      border-radius:22px; padding:22px 24px;
      box-shadow:0 16px 60px rgba(0,0,0,0.35);
      font-family:system-ui,-apple-system,sans-serif; color:#fff;
    `;

    b.innerHTML = `
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px">
        <span class="nai-bell" style="font-size:48px">🔔</span>
        <div>
          <div style="font-size:22px;font-weight:900;letter-spacing:-0.3px">Medicine Reminder!</div>
          <div style="font-size:17px;opacity:0.9;margin-top:3px">NurseAI Health Companion</div>
        </div>
      </div>

      <div style="background:rgba(255,255,255,0.15);border-radius:14px;padding:14px 16px;margin-bottom:18px">
        <div style="font-size:20px;font-weight:800;margin-bottom:6px">💊 ${med.name}</div>
        <div style="font-size:16px;line-height:1.8;opacity:0.95">
          📋 Dose: <strong>${med.dose || 'As prescribed'}</strong><br>
          🕐 When: <strong>${med.when_to_take || 'As directed'}</strong>
        </div>
      </div>

      <button id="nai-speak-btn"
        style="width:100%;padding:16px;background:#fff;color:#0d6e4f;border:none;
               border-radius:14px;font-size:18px;font-weight:900;cursor:pointer;
               margin-bottom:10px;letter-spacing:0.2px"
        onclick="(function(){
          ReminderEngine.speakReminder(${JSON.stringify(med).replace(/</g,'\\u003c')});
          ReminderEngine.playAlarmBeep();
          document.getElementById('nai-speak-btn').textContent='🔊 Playing...';
        })()">
        🔊 TAP TO HEAR REMINDER
      </button>

      <div style="display:flex;gap:10px">
        <button
          style="flex:1;padding:14px;background:rgba(255,255,255,0.25);color:#fff;
                 border:2px solid rgba(255,255,255,0.6);border-radius:12px;
                 font-size:16px;font-weight:700;cursor:pointer"
          onclick="ReminderEngine.markTaken(${med.id}, document.getElementById('nurseai-banner'))">
          ✅ I Took It
        </button>
        <button
          style="flex:1;padding:14px;background:rgba(0,0,0,0.2);color:#fff;
                 border:none;border-radius:12px;font-size:16px;font-weight:600;cursor:pointer"
          onclick="document.getElementById('nurseai-banner').remove()">
          ✖ Dismiss
        </button>
      </div>
    `;

    document.body.appendChild(b);
  }

  // ── STEP 5: Trigger full reminder ─────────────────────────────────────────
  function triggerVoiceReminder(med) {
    // 1. Beep alarm
    playAlarmBeep();

    // 2. Show banner
    showBanner(med);

    // 3. Browser notification
    if (Notification.permission === 'granted') {
      const n = new Notification('💊 Medicine Reminder — NurseAI', {
        body: `Time to take ${med.name}\n${med.dose || ''} ${med.when_to_take || ''}`,
        requireInteraction: true,
        tag: 'med-' + med.id
      });
      n.onclick = () => {
        window.focus();
        playAlarmBeep();
        speakReminder(med);
      };
    }

    // 4. Speak — works if user already interacted with page
    speakReminder(med);
  }

  // ── INIT ───────────────────────────────────────────────────────────────────
  async function init() {
    if (!('Notification' in window)) return;

    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      console.warn('Notifications denied');
    }

    if ('serviceWorker' in navigator) {
      try {
        await navigator.serviceWorker.register('/reminder-sw.js');
        navigator.serviceWorker.addEventListener('message', e => {
          if (e.data.type === 'PLAY_VOICE_REMINDER') triggerVoiceReminder(e.data.medicine);
        });
      } catch(e) {}
    }

    await loadAndSchedule();
    setInterval(loadAndSchedule, 60 * 60 * 1000);
    console.log('✅ NurseAI Reminder Engine ready');
  }

  // ── LOAD & SCHEDULE ────────────────────────────────────────────────────────
  async function loadAndSchedule() {
    const token = localStorage.getItem('nurseai_token');
    if (!token) return;

    try {
      const res = await fetch(API_URL + '/medicines/', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!res.ok) return;
      const meds = await res.json();
      scheduleTabReminders(meds);
    } catch(e) {}
  }

  const timers = {};

  function scheduleTabReminders(meds) {
    Object.values(timers).forEach(t => { clearTimeout(t); clearInterval(t); });
    Object.keys(timers).forEach(k => delete timers[k]);

    meds.forEach(med => {
      if (!med.is_active || !med.time) return;
      const [h, m] = med.time.split(':').map(Number);
      const now = new Date(), target = new Date();
      target.setHours(h, m, 0, 0);
      if (target <= now) target.setDate(target.getDate() + 1);

      timers[med.id] = setTimeout(() => {
        triggerVoiceReminder(med);
        timers[med.id + '_r'] = setInterval(() => triggerVoiceReminder(med), 86400000);
      }, target - now);
    });
  }

  // ── MARK TAKEN ─────────────────────────────────────────────────────────────
  async function markTaken(id, banner) {
    const token = localStorage.getItem('nurseai_token');
    if (token) {
      try {
        await fetch(API_URL + `/medicines/${id}/taken`, {
          method: 'POST', headers: { Authorization: 'Bearer ' + token }
        });
      } catch(e) {}
    }
    if (banner) banner.remove();
    window.speechSynthesis && window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance('Well done! Medicine taken. Stay healthy!');
    u.rate = 0.85; u.lang = 'en-US';
    window.speechSynthesis && window.speechSynthesis.speak(u);
  }

  return { init, triggerVoiceReminder, speakReminder, markTaken, playAlarmBeep };
})();

document.addEventListener('DOMContentLoaded', () => setTimeout(() => ReminderEngine.init(), 1000));