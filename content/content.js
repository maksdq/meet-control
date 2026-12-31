let settings = {};
let meetState = 'UNKNOWN';
let intentionallyMuted = false;
let autoJoinInterval = null;
let preJoinAutomationsDone = false;
let inMeetingAutomationsDone = false;
let postJoinFeaturesTriggered = false;
let meetingTimerInterval = null;
let pendingCopyOnFocus = false;

async function init() {
  settings = await Settings.get();

  Settings.onChange((newSettings) => {
    const prevPiP = settings.pictureInPicture;
    settings = { ...settings, ...newSettings };

    if (typeof applyVisualSettings === 'function') applyVisualSettings();

    if (settings.hideAddOthers) dismissAddOthersDialog();
    applyMeetingNameBlur();

    if (settings.meetingTimer && meetState === 'IN_MEETING') {
      ensureMeetingTimer();
    } else if (!settings.meetingTimer) {
      removeMeetingTimer();
    }

    if (settings.autoPinChat && meetState === 'IN_MEETING') {
      pinChatOnce();
    }

    if (settings.autoMinimizeVideo && meetState === 'IN_MEETING') {
      minimizeSelfVideo();
    }

    if (settings.recordTranscript && meetState === 'IN_MEETING') {
      startTranscriptObserver();
    }

    if (settings.autoUnmute && meetState === 'IN_MEETING') {
      startAntiMuteObserver();
    }

    if ('pictureInPicture' in newSettings && newSettings.pictureInPicture !== prevPiP) {
      if (settings.pictureInPicture) {
        updateVideoPipButtons();
      } else {
        removeAllPipButtons();
        if (document.pictureInPictureElement) {
          document.exitPictureInPicture().catch(() => {});
        }
      }
    }

    if (settings.takeAttendance && meetState === 'IN_MEETING') {
      recordAttendanceSnapshot();
    }
  });

  if (typeof applyVisualSettings === 'function') applyVisualSettings();
  if (settings.hideAddOthers) dismissAddOthersDialog();

  startAddOthersObserver();

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[role="button"], button');
    if (!btn) return;
    const micBtn = DOM.findMediaButton('mic');
    if (micBtn && (btn === micBtn || micBtn.contains(btn))) {
      intentionallyMuted = !DOM.isMediaMuted(micBtn);
    }
  }, true);

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      const micBtn = DOM.findMediaButton('mic');
      if (micBtn) intentionallyMuted = !DOM.isMediaMuted(micBtn);
    }
  });

  window.addEventListener('focus', () => {
    if (pendingCopyOnFocus && settings.autoCopyUrl) {
      pendingCopyOnFocus = false;
      copyMeetingUrl();
    }
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return;

    if (message.type === 'MUTE_ALL') {
      triggerMuteAll().then((result) => sendResponse(result));
      return true;
    }
  });

  startAggressiveObserver();
}

function syncVisualClasses() {
  const bar = DOM.findBottomBar();
  if (bar) {
    bar.classList.toggle('meet-control-transparent-bar', !!settings.transparentBar);
    bar.classList.toggle('meet-control-auto-hide-bar', !!settings.toggleBottomBar);
  }

  if (settings.hideMutePopup) {
    hideMuteWarningPopups();
  } else {
    document.querySelectorAll('.meet-control-hidden-mute-popup').forEach((el) => {
      el.classList.remove('meet-control-hidden-mute-popup');
    });
  }

  if (settings.mirrorVideos) {
    markCameraVideosForMirroring();
  } else {
    document.querySelectorAll('.meet-control-mirror-video').forEach((el) => {
      el.classList.remove('meet-control-mirror-video');
    });
  }

  if (settings.speakerHighlight) {
    updateSpeakerHighlight();
  } else {
    document.querySelectorAll('.meet-control-active-speaker').forEach((el) => {
      el.classList.remove('meet-control-active-speaker');
    });
  }
}

function triggerAutoJoin() {
  if (autoJoinInterval) return;
  console.log('[Meet Control] Starting Auto-Join sequence...');

  let joinAttempts = 0;
  autoJoinInterval = setInterval(() => {
    if (meetState === 'IN_MEETING') {
      clearInterval(autoJoinInterval);
      autoJoinInterval = null;
      return;
    }

    joinAttempts++;
    if (joinAttempts > 60) {
      clearInterval(autoJoinInterval);
      autoJoinInterval = null;
      return;
    }

    const joinBtn = DOM.findJoinButton();
    if (joinBtn) {
      const text = (joinBtn.innerText || '').toLowerCase();
      if (text.includes('cancel') || text.includes('скасувати') || text.includes('відмінити') || text.includes('отменить')) {
        return;
      }

      const isDisabled = joinBtn.disabled || joinBtn.getAttribute('aria-disabled') === 'true';
      if (!isDisabled) {
        console.log('[Meet Control] Clicking JOIN button');
        joinBtn.click();
      }
    }
  }, 500);
}

function runPostJoinFeatures() {
  if (postJoinFeaturesTriggered) return;
  postJoinFeaturesTriggered = true;

  if (settings.autoUnmute) startAntiMuteObserver();
  if (settings.recordTranscript) startTranscriptObserver();
  if (settings.autoMinimizeVideo) minimizeSelfVideo();
  if (settings.autoPinChat) pinChatOnce();
  if (settings.autoCopyUrl) copyMeetingUrl();
  if (settings.meetingTimer) ensureMeetingTimer();
  if (settings.pictureInPicture) updateVideoPipButtons();
}

function minimizeSelfVideo() {
  let minAttempts = 0;
  const minimizeInterval = setInterval(() => {
    minAttempts++;
    if (minAttempts > 15 || !settings.autoMinimizeVideo) {
      clearInterval(minimizeInterval);
      return;
    }
    const buttons = Array.from(document.querySelectorAll('button, div[role="button"], span[role="button"], i[role="button"]'));
    for (const btn of buttons) {
      const combined = ((btn.getAttribute('aria-label') || '') + (btn.getAttribute('data-tooltip') || '')).toLowerCase();
      if (combined.includes('minimize') || combined.includes('мініміз') || combined.includes('згорнути') || combined.includes('свернуть')) {
        if (!combined.includes('чат') && !combined.includes('chat') && !combined.includes('panel')) {
          btn.click();
          clearInterval(minimizeInterval);
          return;
        }
      }
    }
  }, 1000);
}

function pinChatOnce() {
  setTimeout(() => {
    if (!settings.autoPinChat) return;
    const chatBtn = DOM.findChatButton();
    if (chatBtn && chatBtn.getAttribute('aria-pressed') !== 'true') {
      chatBtn.click();
    }
  }, 1500);
}

function copyMeetingUrl() {
  if (window._hasCopiedUrl) return;
  const cleanUrl = window.location.href.split('?')[0];
  if (!navigator.clipboard || !navigator.clipboard.writeText) return;

  if (!document.hasFocus()) {
    pendingCopyOnFocus = true;
    return;
  }

  navigator.clipboard.writeText(cleanUrl).then(() => {
    window._hasCopiedUrl = true;
    pendingCopyOnFocus = false;
  }).catch(() => {
    pendingCopyOnFocus = true;
  });
}

function ensureMeetingTimer() {
  if (document.getElementById('meet-control-timer')) return;

  const timerEl = document.createElement('div');
  timerEl.id = 'meet-control-timer';
  timerEl.style.cssText = 'position: fixed; top: 12px; left: 50%; transform: translateX(-50%); background: rgba(32,33,36,0.9); color: white; padding: 6px 16px; border-radius: 20px; font-family: "Google Sans", Roboto, sans-serif; font-size: 14px; font-weight: 500; z-index: 9999; pointer-events: none; box-shadow: 0 1px 3px rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); display: flex; align-items: center; gap: 8px;';

  const dot = document.createElement('div');
  dot.style.cssText = 'width: 8px; height: 8px; background: #ea4335; border-radius: 50%; animation: mc-pulse 2s infinite;';
  timerEl.appendChild(dot);

  const timeText = document.createElement('span');
  timeText.innerText = '00:00';
  timerEl.appendChild(timeText);

  if (!document.getElementById('mc-pulse-style')) {
    const style = document.createElement('style');
    style.id = 'mc-pulse-style';
    style.textContent = '@keyframes mc-pulse { 0% { opacity: 1; } 50% { opacity: 0.3; } 100% { opacity: 1; } }';
    document.head.appendChild(style);
  }

  document.body.appendChild(timerEl);

  let seconds = 0;
  if (meetingTimerInterval) clearInterval(meetingTimerInterval);
  meetingTimerInterval = setInterval(() => {
    seconds++;
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    timeText.innerText = h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  }, 1000);
}

function removeMeetingTimer() {
  if (meetingTimerInterval) {
    clearInterval(meetingTimerInterval);
    meetingTimerInterval = null;
  }
  const timerEl = document.getElementById('meet-control-timer');
  if (timerEl) timerEl.remove();
}

function startAggressiveObserver() {
  setInterval(() => {
    const url = window.location.href;
    if (!url.includes('meet.google.com/')) return;

    const bodyTextLower = (document.body.innerText || '').toLowerCase();
    const isEndedScreen =
      bodyTextLower.includes('ви завершили зустріч') ||
      bodyTextLower.includes('ви вийшли із зустрічі') ||
      bodyTextLower.includes('повернутися на головний екран') ||
      bodyTextLower.includes('you left the meeting') ||
      bodyTextLower.includes('you ended the meeting') ||
      bodyTextLower.includes('return to home screen') ||
      bodyTextLower.includes('вы вышли из встречи') ||
      bodyTextLower.includes('вы завершили встречу') ||
      bodyTextLower.includes('вернуться на главный экран');

    const buttons = Array.from(document.querySelectorAll('button, div[role="button"]'));
    let inMeeting = false;

    if (!isEndedScreen) {
      for (const btn of buttons) {
        if (btn.offsetParent === null) continue;
        const rect = btn.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        const combined = ((btn.getAttribute('aria-label') || '') + (btn.getAttribute('data-tooltip') || '')).toLowerCase();
        if (combined.includes('leave') || combined.includes('кинути') || combined.includes('завершити') || combined.includes('выйти') || combined.includes('покинути')) {
          inMeeting = true;
          break;
        }
      }
    }

    const micBtn = DOM.findMediaButton('mic');
    let newState = 'UNKNOWN';
    if (inMeeting) {
      newState = 'IN_MEETING';
    } else if (!isEndedScreen && micBtn && micBtn.offsetParent !== null) {
      newState = 'PRE_JOIN';
    }

    if (newState !== meetState) {
      console.log(`[Meet Control] State changed: ${meetState} -> ${newState}`);
      meetState = newState;

      if (newState === 'IN_MEETING') {
        if (settings.autoMute) intentionallyMuted = true;
        sessionStorage.removeItem('meet_control_is_rejoining');
        if (DOM.resetCaptionAttempts) DOM.resetCaptionAttempts();
      } else {
        removeMeetingTimer();
        if (newState === 'UNKNOWN') {
          preJoinAutomationsDone = false;
          inMeetingAutomationsDone = false;
          postJoinFeaturesTriggered = false;
          window._inMeetingTimerStarted = false;
          window._hasCopiedUrl = false;
          if (DOM.resetCaptionAttempts) DOM.resetCaptionAttempts();
        }
      }
    }

    if (meetState !== 'IN_MEETING' && document.getElementById('meet-control-timer')) {
      removeMeetingTimer();
    }

    if (meetState === 'PRE_JOIN' && !preJoinAutomationsDone) {
      let micDone = !settings.autoMute;
      let camDone = !settings.autoVideoOff;

      if (settings.autoMute && micBtn) {
        if (!DOM.isMediaMuted(micBtn)) micBtn.click();
        else micDone = true;
      }

      if (settings.autoVideoOff) {
        const camBtn = DOM.findMediaButton('cam');
        if (camBtn) {
          if (!DOM.isMediaMuted(camBtn)) camBtn.click();
          else camDone = true;
        }
      }

      if (micDone && camDone) {
        preJoinAutomationsDone = true;
        const isRejoining = sessionStorage.getItem('meet_control_is_rejoining') === 'true';
        if (settings.autoJoin || (settings.autoRejoin && isRejoining)) triggerAutoJoin();
      }

      setTimeout(() => {
        if (!preJoinAutomationsDone) {
          preJoinAutomationsDone = true;
          const isRejoining = sessionStorage.getItem('meet_control_is_rejoining') === 'true';
          if (settings.autoJoin || (settings.autoRejoin && isRejoining)) triggerAutoJoin();
        }
      }, 2000);
    }

    if (meetState === 'IN_MEETING' && !inMeetingAutomationsDone) {
      let micDone = !settings.autoMute;
      let camDone = !settings.autoVideoOff;
      let capDone = !settings.autoCaptions;

      if (settings.autoMute && micBtn) {
        if (!DOM.isMediaMuted(micBtn)) {
          console.log('[Meet Control] Auto-muting microphone in meeting...');
          micBtn.click();
          intentionallyMuted = true;
        } else {
          micDone = true;
        }
      }

      if (settings.autoVideoOff) {
        const camBtn = DOM.findMediaButton('cam');
        if (camBtn) {
          if (!DOM.isMediaMuted(camBtn)) {
            console.log('[Meet Control] Auto-turning off camera in meeting...');
            camBtn.click();
          } else {
            camDone = true;
          }
        }
      }

      if (settings.autoCaptions) {
        capDone = DOM.turnOnCaptions();
      }

      if (!window._inMeetingTimerStarted) {
        window._inMeetingTimerStarted = true;
        setTimeout(() => {
          if (!inMeetingAutomationsDone && meetState === 'IN_MEETING') {
            inMeetingAutomationsDone = true;
            runPostJoinFeatures();
          }
        }, 4000);
      }

      if (micDone && camDone && capDone) {
        inMeetingAutomationsDone = true;
        runPostJoinFeatures();
      }
    }

    if (settings.autoRejoin && meetState !== 'IN_MEETING') {
      const bodyText = (document.body.innerText || '').toLowerCase();
      const isKicked = bodyText.includes('removed you') ||
                       bodyText.includes('been removed') ||
                       bodyText.includes('вилучив') ||
                       bodyText.includes('вилучили') ||
                       bodyText.includes('удалил') ||
                       bodyText.includes('удален') ||
                       bodyText.includes('відхилив') ||
                       bodyText.includes('denied') ||
                       bodyText.includes('отклонил');

      if (isKicked && !window._isRejoining) {
        window._isRejoining = true;
        sessionStorage.setItem('meet_control_is_rejoining', 'true');
        const meetingUrl = window.location.origin + window.location.pathname;
        setTimeout(() => {
          window.location.href = meetingUrl;
        }, 1000);
      }
    }

    if (meetState === 'IN_MEETING') {
      if (settings.autoAdmit) {
        const admitBtn = DOM.findAdmitDenyButton('admit');
        if (admitBtn) {
          console.log('[Meet Control] Auto-admitting participant...');
          admitBtn.click();
        }
      } else if (settings.autoDeny) {
        const denyBtn = DOM.findAdmitDenyButton('deny');
        if (denyBtn) {
          console.log('[Meet Control] Auto-denying participant...');
          denyBtn.click();
        }
      }

      if (settings.takeAttendance) {
        recordAttendanceSnapshot();
      }
    }

    syncVisualClasses();
    updateVideoPipButtons();
    dismissAddOthersDialog();
    applyMeetingNameBlur();
  }, 500);
}

function hideMuteWarningPopups() {
  const phrases = [
    'are you speaking',
    'your mic is muted',
    'you\'re muted',
    'ви говорите',
    'мікрофон вимкнено',
    'ви вимкнули мікрофон',
    'вы говорите',
    'микрофон выключен'
  ];

  const candidates = document.querySelectorAll('[role="alert"], [role="status"], [aria-live="assertive"], div');
  for (const el of candidates) {
    if (el.classList.contains('meet-control-hidden-mute-popup')) continue;
    if (el.children.length > 6) continue;
    const text = (el.innerText || '').toLowerCase().trim();
    if (!text || text.length > 140) continue;
    if (phrases.some((p) => text.includes(p))) {
      const container = el.closest('[role="alert"], [role="status"], [role="dialog"]') || el;
      container.classList.add('meet-control-hidden-mute-popup');
    }
  }
}

function markCameraVideosForMirroring() {
  const videos = document.querySelectorAll('video');
  for (const video of videos) {
    const container = video.closest('[data-participant-id], [data-self-name], [role="region"]');
    const label = (
      (video.getAttribute('aria-label') || '') + ' ' +
      (container ? (container.getAttribute('aria-label') || '') : '')
    ).toLowerCase();
    const isPresentation =
      label.includes('presentation') ||
      label.includes('screen') ||
      label.includes('презентац') ||
      label.includes('екран') ||
      label.includes('экран');
    video.classList.toggle('meet-control-mirror-video', !isPresentation);
  }
}

function updateSpeakerHighlight() {
  document.querySelectorAll('.meet-control-active-speaker').forEach((el) => {
    el.classList.remove('meet-control-active-speaker');
  });

  const indicators = document.querySelectorAll('[aria-label*="speaking" i], [aria-label*="говорить" i], [aria-label*="говорит" i]');
  for (const ind of indicators) {
    const tile = ind.closest('[data-participant-id], [data-requested-participant-id], [role="listitem"]');
    if (tile && tile.offsetHeight > 40) {
      tile.classList.add('meet-control-active-speaker');
    }
  }
}

const PIP_ICON_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z"/></svg>';
const videoPipButtons = new Map();

function isVideoActiveForPip(video) {
  if (!video || !video.isConnected) return false;
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return false;

  const rect = video.getBoundingClientRect();
  if (rect.width < 80 || rect.height < 60) return false;

  const style = window.getComputedStyle(video);
  if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
    return false;
  }

  if (video.srcObject && typeof video.srcObject.getVideoTracks === 'function') {
    const tracks = video.srcObject.getVideoTracks();
    if (tracks.length === 0) return false;
    const hasLiveTrack = tracks.some((t) => t.readyState === 'live' && t.enabled && !t.muted);
    if (!hasLiveTrack) return false;
  }

  return true;
}

let pipLayerListenersBound = false;

function getOrCreatePipLayer() {
  let layer = document.getElementById('meet-control-pip-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'meet-control-pip-layer';
    document.body.appendChild(layer);
  }
  if (!pipLayerListenersBound) {
    pipLayerListenersBound = true;
    window.addEventListener('resize', () => updateVideoPipButtons(), { passive: true });
    window.addEventListener('scroll', () => updateVideoPipButtons(), { passive: true, capture: true });
  }
  return layer;
}

function removeAllPipButtons() {
  for (const [, btn] of videoPipButtons) {
    if (btn && btn.parentElement) btn.remove();
  }
  videoPipButtons.clear();
  document.querySelectorAll('.meet-control-pip-btn').forEach((el) => el.remove());
  const layer = document.getElementById('meet-control-pip-layer');
  if (layer) layer.remove();
}

async function toggleVideoPip(video) {
  try {
    if (document.pictureInPictureElement === video) {
      await document.exitPictureInPicture();
    } else {
      await video.requestPictureInPicture();
    }
    updateVideoPipButtons();
  } catch (err) {
    console.log('[Meet Control] PiP error:', err.message);
  }
}

function updateVideoPipButtons() {
  if (!document.pictureInPictureEnabled || !settings.pictureInPicture || meetState !== 'IN_MEETING') {
    if (videoPipButtons.size > 0 || document.getElementById('meet-control-pip-layer')) {
      removeAllPipButtons();
    }
    return;
  }

  const layer = getOrCreatePipLayer();
  const activeVideos = new Set();
  const videos = document.querySelectorAll('video');

  for (const video of videos) {
    if (!isVideoActiveForPip(video)) continue;

    const rect = video.getBoundingClientRect();
    // Skip videos completely outside the viewport
    if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) {
      continue;
    }

    activeVideos.add(video);

    let btn = videoPipButtons.get(video);
    if (!btn || !btn.isConnected || btn.parentElement !== layer) {
      if (btn && btn.parentElement) btn.remove();

      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'meet-control-pip-btn';
      const pipLabel = (chrome.i18n && chrome.i18n.getMessage('pipButtonTitle')) || 'Picture in Picture';
      btn.title = pipLabel;
      btn.setAttribute('aria-label', pipLabel);
      btn.innerHTML = PIP_ICON_SVG;

      const stopEvent = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      };
      btn.addEventListener('pointerdown', stopEvent);
      btn.addEventListener('mousedown', stopEvent);
      btn.addEventListener('click', (e) => {
        stopEvent(e);
        toggleVideoPip(video);
      });

      layer.appendChild(btn);
      videoPipButtons.set(video, btn);
    }

    const left = Math.max(4, Math.min(window.innerWidth - 36, Math.round(rect.left + 10)));
    const top = Math.max(4, Math.min(window.innerHeight - 36, Math.round(rect.top + 10)));
    btn.style.left = `${left}px`;
    btn.style.top = `${top}px`;
    btn.classList.toggle('meet-control-pip-active', document.pictureInPictureElement === video);
  }

  // Clean up buttons for videos that turned off or left the DOM
  for (const [video, btn] of Array.from(videoPipButtons.entries())) {
    if (!activeVideos.has(video)) {
      if (btn && btn.parentElement) btn.remove();
      videoPipButtons.delete(video);
    }
  }
}

let attendanceLastWrite = 0;
function recordAttendanceSnapshot() {
  const now = Date.now();
  if (now - attendanceLastWrite < 5000) return;

  const participantNodes = document.querySelectorAll('[data-participant-id]');
  if (participantNodes.length === 0) return;

  const foundNames = new Set();
  for (const node of participantNodes) {
    const nameEl = node.querySelector('[data-self-name], span[translate="no"], span[dir="auto"]') || node;
    const raw = (nameEl.innerText || nameEl.textContent || '').trim().split('\n')[0].trim();
    if (raw && raw.length > 1 && raw.length < 80) {
      foundNames.add(raw);
    }
  }

  if (foundNames.size === 0) return;
  attendanceLastWrite = now;

  chrome.storage.local.get(['savedAttendance'], (result) => {
    const attendance = result.savedAttendance || {};
    const timestamp = new Date().toISOString();
    let changed = false;

    for (const name of foundNames) {
      if (!attendance[name]) {
        attendance[name] = { name, firstSeen: timestamp, lastSeen: timestamp };
        changed = true;
      } else {
        attendance[name].lastSeen = timestamp;
        changed = true;
      }
    }

    if (changed) {
      chrome.storage.local.set({ savedAttendance: attendance });
    }
  });
}

async function triggerMuteAll() {
  let muteAllBtn = DOM.findMuteAllButton();
  if (!muteAllBtn) {
    const peopleBtn = DOM.findParticipantsButton();
    if (peopleBtn && peopleBtn.getAttribute('aria-pressed') !== 'true') {
      peopleBtn.click();
      await new Promise((r) => setTimeout(r, 600));
    }
    muteAllBtn = DOM.findMuteAllButton();
  }

  if (!muteAllBtn) {
    const msg = (chrome.i18n && chrome.i18n.getMessage('alertMuteAllNotFound')) ||
      'Mute All button not found. Make sure you are a host and the meeting is active.';
    return { ok: false, message: msg };
  }

  muteAllBtn.click();
  await new Promise((r) => setTimeout(r, 300));

  // Confirm inside the confirmation dialog if Google Meet asks
  const dialogs = document.querySelectorAll('[role="dialog"]');
  for (const dialog of dialogs) {
    const confirmBtn = Array.from(dialog.querySelectorAll('button')).find((b) => {
      const t = (b.innerText || '').toLowerCase();
      return t.includes('mute') || t.includes('вимкнути') || t.includes('отключить');
    });
    if (confirmBtn) {
      confirmBtn.click();
      break;
    }
  }

  return { ok: true };
}

function dismissAddOthersDialog() {
  if (!settings.hideAddOthers) return;

  const dialogs = Array.from(document.querySelectorAll('[role="dialog"], div[data-dialog], div'));
  for (const dialog of dialogs) {
    const text = (dialog.innerText || '').toLowerCase();
    if (text.length > 0 && text.length < 800 && (
      text.includes('додати інших') || text.includes('add others') || text.includes('добавить других') ||
      text.includes('зустріч готова') || text.includes("your meeting's ready") || text.includes('встреча готова')
    )) {
      const container = dialog.closest('[role="dialog"]') || dialog;

      if (!container.classList.contains('meet-control-hidden-invite')) {
        container.classList.add('meet-control-hidden-invite');
      }
      container.style.setProperty('display', 'none', 'important');
      container.style.setProperty('visibility', 'hidden', 'important');
      container.style.setProperty('opacity', '0', 'important');
      container.style.setProperty('pointer-events', 'none', 'important');

      const buttons = Array.from(container.querySelectorAll('button, div[role="button"]'));
      for (const btn of buttons) {
        const combined = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('data-tooltip') || '') + ' ' + (btn.innerText || '')).toLowerCase();
        const icon = btn.querySelector('i, svg, span');
        const iconText = icon ? (icon.innerText || icon.textContent || '').trim().toLowerCase() : '';

        if (combined.includes('close') || combined.includes('закрити') || combined.includes('закрыть') ||
            combined.includes('cancel') || combined.includes('скасувати') || iconText === 'close' || iconText === 'clear') {
          console.log("[Meet Control] Auto-dismissing 'Add Others' / 'Зустріч готова' dialog");
          btn.click();
          break;
        }
      }
      break;
    }
  }
}

let addOthersObserver = null;
function startAddOthersObserver() {
  if (addOthersObserver) return;
  addOthersObserver = new MutationObserver(() => {
    if (settings.hideAddOthers) {
      dismissAddOthersDialog();
    }
  });
  addOthersObserver.observe(document.body, { childList: true, subtree: true });
}

function applyMeetingNameBlur() {
  if (!settings.hideMeetingName) {
    const blurred = document.querySelectorAll('.meet-control-blurred-code');
    if (blurred.length > 0) {
      blurred.forEach((el) => el.classList.remove('meet-control-blurred-code'));
    }
    return;
  }

  const regex = /\b[a-z]{3}-[a-z]{4}-[a-z]{3}\b/i;

  if (regex.test(document.title)) {
    document.title = document.title.replace(/[a-z]{3}-[a-z]{4}-[a-z]{3}/gi, '***-****-***');
  }

  const inputs = document.querySelectorAll('input, textarea');
  for (const input of inputs) {
    if (regex.test(input.value || '')) {
      if (!input.classList.contains('meet-control-blurred-code')) {
        input.classList.add('meet-control-blurred-code');
      }
    }
  }

  const treeWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
  const nodesToProcess = [];
  let node;
  while ((node = treeWalker.nextNode())) {
    const val = node.nodeValue;
    if (!val || !regex.test(val)) continue;

    const parent = node.parentElement;
    if (!parent) continue;

    const tag = parent.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'NOSCRIPT' || (parent instanceof SVGElement)) {
      continue;
    }

    if (parent.closest('.meet-control-blurred-code')) {
      continue;
    }

    nodesToProcess.push(node);
  }

  for (const textNode of nodesToProcess) {
    const parent = textNode.parentElement;
    if (!parent || parent.closest('.meet-control-blurred-code')) continue;

    const text = textNode.nodeValue;
    if (!regex.test(text)) continue;

    const trimmed = text.trim();
    if (/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(trimmed) && parent.childNodes.length === 1) {
      parent.classList.add('meet-control-blurred-code');
      continue;
    }

    const matchRegex = new RegExp(regex.source, 'gi');
    let m;
    let lastIndex = 0;
    const fragment = document.createDocumentFragment();

    while ((m = matchRegex.exec(text)) !== null) {
      if (m.index > lastIndex) {
        fragment.appendChild(document.createTextNode(text.substring(lastIndex, m.index)));
      }
      const span = document.createElement('span');
      span.className = 'meet-control-blurred-code';
      span.textContent = m[0];
      fragment.appendChild(span);
      lastIndex = m.index + m[0].length;
    }

    if (lastIndex < text.length) {
      fragment.appendChild(document.createTextNode(text.substring(lastIndex)));
    }

    parent.replaceChild(fragment, textNode);
  }
}

let antiMuteObserver = null;
function startAntiMuteObserver() {
  if (antiMuteObserver) return;
  antiMuteObserver = setInterval(() => {
    if (settings.autoUnmute && meetState === 'IN_MEETING') {
      const micBtn = DOM.findMediaButton('mic');
      if (micBtn && DOM.isMediaMuted(micBtn) && !intentionallyMuted) {
        micBtn.click();
      }
    }
  }, 1000);
}

let transcriptObserver = null;
let currentTranscript = [];
let transcriptLoaded = false;
let transcriptSaveTimer = null;

function scheduleTranscriptSave() {
  if (transcriptSaveTimer) clearTimeout(transcriptSaveTimer);
  transcriptSaveTimer = setTimeout(() => {
    chrome.storage.local.set({ savedTranscript: currentTranscript });
  }, 400);
}

function appendCaptionLine(rawText) {
  const text = (rawText || '').replace(/\s+/g, ' ').trim();
  if (!text || text.length < 2) return;

  const lastIdx = currentTranscript.length - 1;
  if (lastIdx >= 0) {
    const last = currentTranscript[lastIdx];
    if (last === text) return;
    // Merge incremental streaming update of the same sentence
    if (text.startsWith(last) || (last.length > 10 && text.includes(last.slice(0, Math.min(20, last.length))))) {
      currentTranscript[lastIdx] = text;
      scheduleTranscriptSave();
      return;
    }
    if (last.startsWith(text)) return;
  }

  currentTranscript.push(text);
  scheduleTranscriptSave();
}

function startTranscriptObserver() {
  if (transcriptObserver) return;

  if (!transcriptLoaded) {
    transcriptLoaded = true;
    chrome.storage.local.get(['savedTranscript'], (result) => {
      if (Array.isArray(result.savedTranscript) && currentTranscript.length === 0) {
        currentTranscript = result.savedTranscript;
      }
    });
  }

  transcriptObserver = new MutationObserver((mutations) => {
    if (!settings.recordTranscript) return;

    const captionRegion = document.querySelector('[role="region"][aria-label*="caption" i], [role="region"][aria-label*="субтитр" i]');

    for (const mutation of mutations) {
      const targetEl = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
      if (!targetEl) continue;

      if (captionRegion) {
        if (!captionRegion.contains(targetEl)) continue;
        const text = (targetEl.innerText || targetEl.textContent || '').trim();
        if (text) appendCaptionLine(text);
        continue;
      }

      // Fallback to [aria-live="polite"] only if it is not a system alert/toast
      const liveRegion = targetEl.closest('[aria-live="polite"]');
      if (liveRegion && !liveRegion.closest('[role="alert"], [role="status"], [role="dialog"]')) {
        const text = (liveRegion.innerText || liveRegion.textContent || '').trim();
        if (text && text.length < 500) {
          appendCaptionLine(text);
        }
      }
    }
  });

  transcriptObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
}

init();
