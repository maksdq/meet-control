function t(key, fallback) {
  if (typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getMessage) {
    const msg = chrome.i18n.getMessage(key);
    if (msg) return msg;
  }
  return fallback || key;
}

function applyTranslations() {
  const uiLang = (typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getUILanguage)
    ? chrome.i18n.getUILanguage()
    : 'en';
  document.documentElement.lang = uiLang;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const msg = t(key, el.textContent);
    if (msg) el.textContent = msg;
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  applyTranslations();

  const settings = await Settings.get();

  const checkboxes = document.querySelectorAll('input[type="checkbox"]');
  checkboxes.forEach(cb => {
    if (settings[cb.id] !== undefined) {
      cb.checked = settings[cb.id];
    }

    cb.addEventListener('change', (e) => {
      const updates = { [e.target.id]: e.target.checked };

      if (e.target.checked && e.target.id === 'autoAdmit') {
        const denyCb = document.getElementById('autoDeny');
        if (denyCb) denyCb.checked = false;
        updates.autoDeny = false;
      } else if (e.target.checked && e.target.id === 'autoDeny') {
        const admitCb = document.getElementById('autoAdmit');
        if (admitCb) admitCb.checked = false;
        updates.autoAdmit = false;
      }

      Settings.set(updates);
    });
  });

  // Normalize if both were previously saved as enabled
  if (settings.autoAdmit && settings.autoDeny) {
    const denyCb = document.getElementById('autoDeny');
    if (denyCb) denyCb.checked = false;
    Settings.set({ autoDeny: false });
  }

  document.getElementById('btnExport').addEventListener('click', () => {
    Settings.export();
  });

  const fileImport = document.getElementById('fileImport');
  document.getElementById('btnImport').addEventListener('click', () => {
    fileImport.click();
  });

  fileImport.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const success = await Settings.import(e.target.result);
      if (success) {
        alert(t('alertImportSuccess', 'Settings imported successfully!'));
        window.location.reload();
      } else {
        alert(t('alertImportFail', 'Failed to import settings. Invalid format.'));
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('btnAttendance').addEventListener('click', () => {
    chrome.storage.local.get(['savedAttendance'], (result) => {
      const entries = result.savedAttendance ? Object.values(result.savedAttendance) : [];
      if (entries.length > 0) {
        const header = 'Name,First Seen,Last Seen';
        const rows = entries.map(e => `"${(e.name || '').replace(/"/g, '""')}",${e.firstSeen || ''},${e.lastSeen || ''}`);
        const csv = [header, ...rows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);

        chrome.downloads.download({
          url: url,
          filename: `meet_attendance_${new Date().toISOString().split('T')[0]}.csv`,
          saveAs: true
        });
      } else {
        alert(t('alertNoAttendance', 'No attendance data found. Enable "Take Attendance" during a meeting.'));
      }
    });
  });

  document.getElementById('btnMuteAll').addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab || !tab.url || !tab.url.includes('meet.google.com/')) {
        alert(t('alertOpenMeetTab', 'Open an active Google Meet tab first.'));
        return;
      }

      chrome.tabs.sendMessage(tab.id, { type: 'MUTE_ALL' }, (response) => {
        if (chrome.runtime.lastError) {
          alert(t('alertCannotReachMeet', 'Could not reach the Google Meet page. Try refreshing the meeting tab.'));
          return;
        }
        if (response && !response.ok) {
          alert(response.message || t('alertMuteAllFail', 'Could not mute all participants.'));
        }
      });
    });
  });

  document.getElementById('btnTranscript').addEventListener('click', () => {
    chrome.storage.local.get(['savedTranscript'], (result) => {
      if (result.savedTranscript && result.savedTranscript.length > 0) {
        const text = result.savedTranscript.join('\n');
        const blob = new Blob([text], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);

        chrome.downloads.download({
          url: url,
          filename: `meet_transcript_${new Date().toISOString().split('T')[0]}.txt`,
          saveAs: true
        });
      } else {
        alert(t('alertNoTranscript', 'No transcript found. Make sure "Record Transcript" is on and captions are active in a meeting.'));
      }
    });
  });
});
