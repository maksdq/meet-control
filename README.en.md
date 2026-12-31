<p align="center">
  <img src="icons/icon128.png" width="96" alt="Google Meet Control icon" />
</p>

<h1 align="center">Google Meet Control</h1>

<p align="center">
  A Chrome extension (Manifest V3) that automates and enhances meeting controls in <strong>Google Meet</strong>.<br />
  The interface automatically adapts to your browser language (<strong>Ukrainian</strong> / <strong>English</strong>).<br />
  <a href="README.md">Українська версія</a>
</p>

## Features

### Basic Automations
- **Auto Join** — automatically clicks the join button when entering a meeting.
- **Auto Mute** — mutes the microphone both on the pre-join screen and when starting an instant meeting from the homepage.
- **Auto Video Off** — automatically turns off the camera on join or instant meeting creation.
- **Auto Captions** — automatically enables live captions (supports the updated "Captions and translation" menu).

### Pro Features
- **Record Transcript** — records live meeting captions, merges streaming sentence updates, and exports them to `.txt`.
- **Anti-Mute** — automatically unmutes your microphone if someone else mutes you.
- **Auto Rejoin** — automatically rejoins the meeting if you are removed.
- **Auto-Minimize Video** — automatically shrinks your self-view video card.
- **Auto Copy Meet URL** — copies the clean meeting link to the clipboard on join.
- **Auto-pin Chat** — automatically opens the chat panel.
- **Meeting Timer** — displays a floating duration timer and removes it automatically when you leave or end the meeting.

### Visuals & UI
- **Transparent Bar** — makes the bottom control bar transparent.
- **Hide Mute Popup** — hides the "Are you speaking?" warning toast.
- **Mirror Videos** — mirrors participant camera feeds (excludes screen shares and presentations).
- **Privacy: Hide Meet Code** — blurs the meeting code on screen (reveals on hover) and masks it in the tab title.
- **Hide 'Add Others'** — hides and auto-dismisses the "Your meeting's ready" invite pop-up.

### Advanced
- **Speaker Highlight** — highlights the active speaking participant with an outline.
- **Picture-in-Picture** — adds a PiP button in the top-left corner of each active video (only when a camera or screen share is enabled).
- **Auto-Hide Bottom Bar** — fades the bottom bar out until hovered.
- **Auto Admit / Auto Deny** — mutually exclusive toggles to automatically admit or deny waiting guests.
- **Take Attendance** — logs visible participants with `First Seen` / `Last Seen` timestamps and exports them to `.csv`.
- **Mute All (Host)** — quick button to mute all participants (for meeting hosts).

### Other Actions
- Export and import settings as `.json`.
- Download transcript (`.txt`) and attendance log (`.csv`).

## Installation (Local)

1. Clone the repository or download the ZIP archive:
   ```bash
   git clone https://github.com/maksdq/meet-control.git
   ```
2. Open `chrome://extensions/` in Google Chrome (or any Chromium-based browser).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the `meet-control` folder.

## Project Structure

```text
meet-control/
├── _locales/
│   ├── en/messages.json   # English localization (default)
│   └── uk/messages.json   # Ukrainian localization
├── content/
│   ├── content.js         # Core automation logic on meet.google.com
│   └── visuals.js         # Dynamic CSS styles for visual options
├── icons/                 # Extension icons (16, 32, 48, 128 px)
├── popup/
│   ├── popup.html         # Settings popup UI
│   ├── popup.css          # Popup styles
│   └── popup.js           # Popup logic, i18n, import/export
├── utils/
│   ├── dom.js             # Google Meet DOM element helpers
│   └── storage.js         # chrome.storage.local wrapper
├── background.js          # Service worker
└── manifest.json          # Manifest V3 configuration
```
