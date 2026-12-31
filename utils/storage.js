const DEFAULT_SETTINGS = {
  autoJoin: true,
  autoMute: true,
  autoVideoOff: true,
  autoCaptions: true,
  recordTranscript: true,
  autoUnmute: true,
  autoRejoin: true,
  
  // New features
  autoMinimizeVideo: false,
  autoCopyUrl: false,
  speakerHighlight: false,
  pictureInPicture: false,
  transparentBar: false,
  toggleBottomBar: false,
  meetingTimer: false,
  hideMutePopup: false,
  autoPinChat: false,
  autoAdmit: false,
  autoDeny: false,
  mirrorVideos: false,
  hideMeetingName: false,
  hideAddOthers: false,
  takeAttendance: false
};

const Settings = {
  async get(keys) {
    return new Promise((resolve) => {
      chrome.storage.local.get(keys || Object.keys(DEFAULT_SETTINGS), (result) => {
        const finalResult = { ...DEFAULT_SETTINGS, ...result };
        resolve(finalResult);
      });
    });
  },

  async set(settings) {
    return new Promise((resolve) => {
      chrome.storage.local.set(settings, () => {
        resolve();
      });
    });
  },

  onChange(callback) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local') {
        const newSettings = {};
        for (let [key, { newValue }] of Object.entries(changes)) {
          newSettings[key] = newValue;
        }
        callback(newSettings, changes);
      }
    });
  },
    
  async export() {
     const settings = await this.get();
     const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
     const url = URL.createObjectURL(blob);
     
     chrome.downloads.download({
         url: url,
         filename: 'meet_control_settings.json',
         saveAs: true
     });
  },
  
  async import(jsonString) {
      try {
          const settings = JSON.parse(jsonString);
          await this.set(settings);
          return true;
      } catch (e) {
          console.error("Failed to parse settings JSON", e);
          return false;
      }
  }
};
