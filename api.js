/* ═══════════════════════════════════════════════════════
   api.js  —  NurseAI  (No backend, fully local storage)
═══════════════════════════════════════════════════════ */

// ─── LOCAL STORAGE HELPERS ───────────────────────────
function lsGet(key, fallback = null) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function lsSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}
function lsDel(key) { localStorage.removeItem(key); }
function nextId(arr) { return arr.length ? Math.max(...arr.map(x => x.id || 0)) + 1 : 1; }

// ─── API (local storage mock) ────────────────────────
const API = {
  // PROFILE
  async getProfile() {
    return lsGet("nurseai_profile", { name: "", age: null, gender: "Female", blood_group: "", conditions: "", allergies: "", emergency_contact: "" });
  },
  async updateProfile(d) {
    lsSet("nurseai_profile", d);
    return d;
  },

  // MEDICINES
  async getMedicines() { return lsGet("nurseai_medicines", []); },
  async addMedicine(d) {
    const meds = lsGet("nurseai_medicines", []);
    const m = { ...d, id: nextId(meds), is_active: true, taken_today: false, last_taken: null, created_at: new Date().toISOString() };
    meds.unshift(m);
    lsSet("nurseai_medicines", meds);
    return m;
  },
  async markTaken(id) {
    const meds = lsGet("nurseai_medicines", []);
    const idx = meds.findIndex(m => m.id === id);
    if (idx === -1) return null;
    meds[idx].taken_today = !meds[idx].taken_today;
    meds[idx].last_taken = meds[idx].taken_today ? new Date().toISOString() : null;
    lsSet("nurseai_medicines", meds);
    return meds[idx];
  },
  async deleteMedicine(id) {
    const meds = lsGet("nurseai_medicines", []).filter(m => m.id !== id);
    lsSet("nurseai_medicines", meds);
    return true;
  },

  // VITALS
  async getVitals() { return lsGet("nurseai_vitals", []); },
  async logVital(d) {
    const vitals = lsGet("nurseai_vitals", []);
    const v = { ...d, id: nextId(vitals), logged_at: new Date().toISOString() };
    vitals.unshift(v);
    lsSet("nurseai_vitals", vitals);
    return v;
  },
  async deleteVital(id) {
    const vitals = lsGet("nurseai_vitals", []).filter(v => v.id !== id);
    lsSet("nurseai_vitals", vitals);
    return true;
  },

  // JOURNALS
  async getJournals() { return lsGet("nurseai_journals", []); },
  async addJournal(text, mood) {
    const journals = lsGet("nurseai_journals", []);
    const e = { id: nextId(journals), text, mood: mood || "", created_at: new Date().toISOString() };
    journals.unshift(e);
    lsSet("nurseai_journals", journals);
    return e;
  },
  async deleteJournal(id) {
    const journals = lsGet("nurseai_journals", []).filter(j => j.id !== id);
    lsSet("nurseai_journals", journals);
    return true;
  },

  // MOODS
  async logMood(mood, emoji) {
    const moods = lsGet("nurseai_moods", []);
    const m = { id: nextId(moods), mood, emoji, logged_at: new Date().toISOString() };
    moods.unshift(m);
    if (moods.length > 30) moods.length = 30;
    lsSet("nurseai_moods", moods);
    return m;
  },
};

// ─── INIT BACKEND (no login needed) ─────────────────
async function initBackend() {
  // Load profile
  const profile = await API.getProfile();
  if (profile) {
    S.profile = {
      name:       profile.name,
      age:        profile.age,
      gender:     profile.gender,
      blood:      profile.blood_group,
      conditions: profile.conditions,
      allergies:  profile.allergies,
      emergency:  profile.emergency_contact,
    };
    setHeroGreeting();
    loadProfileForm();
  }

  // Load medicines
  const meds = await API.getMedicines();
  if (meds) {
    S.medicines = meds.map(m => ({ ...m, color: m.color || "mint" }));
    renderMedList();
    renderHomeNextMed();
  }

  // Load vitals
  const vitals = await API.getVitals();
  if (vitals) {
    S.vitals = vitals;
    renderVitalHistory();
  }

  // Load journals
  const journals = await API.getJournals();
  if (journals) {
    S.journals = journals;
    renderJournalHistory();
  }

  refreshStats();

  // ── saveMed ──────────────────────────────────────
  window.saveMed = async function () {
    const name  = document.getElementById("fMedName").value.trim();
    const dose  = document.getElementById("fMedDose").value.trim();
    const time  = document.getElementById("fMedTime").value;
    const when  = document.getElementById("fMedWhen").value;
    const freq  = document.getElementById("fMedFreq").value;
    const color = document.getElementById("fMedColor").value;
    const note  = document.getElementById("fMedNote").value.trim();
    if (!name) { alert("Please enter a medicine name"); return; }
    const result = await API.addMedicine({ name, dose, time, when_to_take: when, frequency: freq, color, notes: note });
    if (result) {
      S.medicines.unshift(result);
      closeMedForm();
      renderMedList();
      renderHomeNextMed();
      refreshStats();
      showToast("💊 " + name + " added!");
    }
  };

  // ── toggleMedTaken ───────────────────────────────
  window.toggleMedTaken = async function (id) {
    const result = await API.markTaken(id);
    if (result) {
      const idx = S.medicines.findIndex(m => m.id === id);
      if (idx > -1) S.medicines[idx] = result;
      renderMedList();
      renderHomeNextMed();
    }
  };

  // ── deleteMed ────────────────────────────────────
  window.deleteMed = async function (id) {
    if (!confirm("Remove this medicine?")) return;
    await API.deleteMedicine(id);
    S.medicines = S.medicines.filter(m => m.id !== id);
    renderMedList();
    renderHomeNextMed();
    refreshStats();
  };

  // ── saveVital ────────────────────────────────────
  window.saveVital = async function () {
    const cfg  = VITAL_CFG[currentVital];
    const vals = cfg.fields.map(f => parseFloat(document.getElementById(f.id)?.value));
    if (vals.some(isNaN)) { alert("Please fill in all fields"); return; }

    let display, status;
    if (currentVital === "bp") {
      display = `${vals[0]}/${vals[1]}`;
      status  = vals[0] > 140 || vals[1] > 90 ? "⬆ High" : vals[0] < 90 || vals[1] < 60 ? "⬇ Low" : "✓ Normal";
    } else if (currentVital === "sugar") {
      display = `${vals[0]}`;
      status  = vals[0] > 126 ? "⬆ High" : vals[0] < 70 ? "⬇ Low" : "✓ Normal";
    } else if (currentVital === "temp") {
      display = `${vals[0]}`;
      status  = vals[0] > 99.5 ? (vals[0] > 103 ? "🔴 High fever" : "⬆ Mild fever") : "✓ Normal";
    } else if (currentVital === "hr") {
      display = `${vals[0]}`;
      status  = vals[0] > 100 ? "⬆ Elevated" : vals[0] < 60 ? "⬇ Low" : "✓ Normal";
    } else if (currentVital === "spo2") {
      display = `${vals[0]}`;
      status  = vals[0] < 90 ? "🚨 Critical" : vals[0] < 95 ? "⬇ Low" : "✓ Normal";
    } else {
      display = `${vals[0]}`;
      status  = "Logged";
    }

    const result = await API.logVital({ type: currentVital, label: cfg.label, value: display, unit: cfg.unit, status });
    if (result) {
      S.vitals.unshift(result);
      const ve = document.getElementById(`vc-${currentVital}`);
      const se = document.getElementById(`vcs-${currentVital}`);
      if (ve) ve.textContent = display;
      if (se) se.textContent = status;
      renderVitalHistory();
      refreshStats();
      closeVitalModal();
      showToast("✓ Vital saved!");
    }
  };

  // ── saveJournal ──────────────────────────────────
  window.saveJournal = async function () {
    const txt = document.getElementById("journalText").value.trim();
    if (!txt) { alert("Write something first"); return; }
    const result = await API.addJournal(txt);
    if (result) {
      S.journals.unshift(result);
      document.getElementById("journalText").value = "";
      renderJournalHistory();
      refreshStats();
      showToast("📝 Journal saved!");
    }
  };

  // ── saveProfile ──────────────────────────────────
  window.saveProfile = async function () {
    const result = await API.updateProfile({
      name:              document.getElementById("pName").value.trim(),
      age:               parseInt(document.getElementById("pAge").value) || null,
      gender:            document.getElementById("pGender").value,
      blood_group:       document.getElementById("pBlood").value,
      conditions:        document.getElementById("pConditions").value.trim(),
      allergies:         document.getElementById("pAllergies").value.trim(),
      emergency_contact: document.getElementById("pEmergency").value.trim(),
    });
    if (result) {
      S.profile = {
        name: result.name, age: result.age, gender: result.gender,
        blood: result.blood_group, conditions: result.conditions,
        allergies: result.allergies, emergency: result.emergency_contact,
      };
      setHeroGreeting();
      loadProfileForm();
      showToast("Profile saved ✓");
    }
  };
}

// ─── AUTO START ──────────────────────────────────────
window.addEventListener("load", () => {
  setTimeout(() => {
    initBackend();
  }, 2800);
});