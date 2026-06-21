// NurseAI — Medicine Reminder Service Worker
// Runs in background even when browser tab is closed

const CACHE_NAME = 'nurseai-sw-v1';

self.addEventListener('install', e => {
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(clients.claim());
});

// ── Listen for messages from the main app ──────────────────────────────────
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SCHEDULE_REMINDERS') {
    scheduleReminders(e.data.medicines, e.data.token, e.data.apiUrl);
  }
  if (e.data && e.data.type === 'CLEAR_REMINDERS') {
    clearAllReminders();
  }
});

// Store active timers
const activeTimers = {};

function clearAllReminders() {
  Object.values(activeTimers).forEach(t => clearTimeout(t));
  Object.keys(activeTimers).forEach(k => delete activeTimers[k]);
}

function scheduleReminders(medicines, token, apiUrl) {
  clearAllReminders();

  if (!medicines || medicines.length === 0) return;

  medicines.forEach(med => {
    if (!med.is_active || !med.time) return;

    const [hours, minutes] = med.time.split(':').map(Number);
    const now = new Date();
    const target = new Date();
    target.setHours(hours, minutes, 0, 0);

    // If time already passed today, schedule for tomorrow
    if (target <= now) {
      target.setDate(target.getDate() + 1);
    }

    const delay = target.getTime() - now.getTime();

    activeTimers[med.id] = setTimeout(() => {
      fireReminder(med);
      // Re-schedule for next day
      activeTimers[med.id] = setInterval(() => {
        fireReminder(med);
      }, 24 * 60 * 60 * 1000);
    }, delay);
  });
}

function fireReminder(med) {
  const title = `💊 Time to take ${med.name}`;
  const body = `${med.dose || 'Take your dose'} — ${med.when_to_take || 'As prescribed'}`;

  self.registration.showNotification(title, {
    body: body,
    icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">💊</text></svg>',
    badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🩺</text></svg>',
    tag: 'medicine-' + med.id,
    requireInteraction: true,
    vibrate: [200, 100, 200],
    data: { medicineId: med.id, medicineName: med.name }
  });

  // Send message to open tabs to play voice
  self.clients.matchAll({ type: 'window' }).then(clientList => {
    clientList.forEach(client => {
      client.postMessage({
        type: 'PLAY_VOICE_REMINDER',
        medicine: med
      });
    });
  });
}

// Handle notification click
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window' }).then(clientList => {
      if (clientList.length > 0) {
        clientList[0].focus();
        clientList[0].postMessage({
          type: 'MEDICINE_NOTIFICATION_CLICKED',
          medicineId: e.notification.data.medicineId
        });
      } else {
        clients.openWindow('/index.html');
      }
    })
  );
});