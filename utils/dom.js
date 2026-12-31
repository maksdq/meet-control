const DOM = {
  findMediaButton(type) {
      const muteButtons = Array.from(document.querySelectorAll('button[data-is-muted], div[role="button"][data-is-muted]'))
          .filter(btn => btn.offsetParent !== null && btn.getAttribute('role') !== 'switch');
      if (muteButtons.length >= 2) {
          return type === 'mic' ? muteButtons[0] : muteButtons[1];
      }
      
      const buttons = Array.from(document.querySelectorAll('button, div[role="button"]'));
      const shortcut = type === 'mic' ? 'ctrl + d' : 'ctrl + e';
      const macShortcut = type === 'mic' ? '⌘ + d' : '⌘ + e';
      const shortcutNoSpace = type === 'mic' ? 'ctrl+d' : 'ctrl+e';

      // First pass: strict shortcut match
      for (const btn of buttons) {
          if (btn.getAttribute('role') === 'switch' || btn.hasAttribute('aria-checked')) continue;
          const combined = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('data-tooltip') || '') + ' ' + (btn.getAttribute('aria-keyshortcuts') || '')).toLowerCase();
          if (combined.includes('options') || combined.includes('налаштування') || combined.includes('настройки') || combined.includes('більше') || combined.includes('more')) {
              continue;
          }
          if (combined.includes(shortcut) || combined.includes(macShortcut) || combined.includes(shortcutNoSpace)) {
              return btn;
          }
      }

      // Second pass: safe label match (exclude host controls, side panels, dialogs, switches)
      const excludeWords = [
          'options', 'налаштування', 'настройки', 'більше', 'more',
          'дозволити', 'allow', 'учасник', 'participant', 'пристро', 'device',
          'всіх', 'всем', 'everyone', 'all', 'test', 'перевірити', 'проверить'
      ];
      const toggleVerbs = ['turn on', 'turn off', 'mute', 'unmute', 'увімкнути', 'вимкнути', 'включить', 'выключить'];

      for (const btn of buttons) {
          if (btn.offsetParent === null) continue;
          if (btn.getAttribute('role') === 'switch' || btn.hasAttribute('aria-checked')) continue;
          if (btn.closest('[role="dialog"], [role="complementary"], [role="menu"], [role="listbox"]')) continue;

          const combined = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('data-tooltip') || '')).toLowerCase();
          if (!combined.trim()) continue;
          if (excludeWords.some(w => combined.includes(w))) continue;
          if (!toggleVerbs.some(v => combined.includes(v))) continue;

          if (type === 'mic' && (combined.includes('мікрофон') || combined.includes('микрофон') || combined.includes('microphone'))) {
              return btn;
          }

          if (type === 'cam' && (combined.includes('камер') || combined.includes('camera') || combined.includes('відео') || combined.includes('видео'))) {
              return btn;
          }
      }
      return null;
  },

  isMediaMuted(btn) {
    if (!btn) return false;
    if (btn.hasAttribute('data-is-muted')) {
      return btn.getAttribute('data-is-muted') === 'true';
    }
    const combined = ((btn.getAttribute('aria-label') || '') + (btn.getAttribute('data-tooltip') || '')).toLowerCase();
    if (combined.includes('turn off') || combined.includes('вимкнути') || combined.includes('выключить')) {
      return false;
    }
    if (combined.includes('turn on') || combined.includes('увімкнути') || combined.includes('включить')) {
      return true;
    }
    return false;
  },

  captionAttempts: 0,
  _captionClickPending: false,

  resetCaptionAttempts() {
    this.captionAttempts = 0;
    this._captionClickPending = false;
  },

  findCaptionsButton() {
    const buttons = Array.from(document.querySelectorAll('button, div[role="button"]'));
    for (const btn of buttons) {
        const combined = ((btn.getAttribute('aria-label') || '') + (btn.getAttribute('data-tooltip') || '') + (btn.getAttribute('aria-keyshortcuts') || '')).toLowerCase();
        
        // Exclude settings, more options, chat
        if (combined.includes('settings') || combined.includes('налаштування') || combined.includes('настройки') || 
            combined.includes('more') || combined.includes('більше') || combined.includes('еще') ||
            combined.includes('chat') || combined.includes('чат')) {
            continue;
        }

        // Exclude popup menu options
        if (combined.includes('в реальному часі') || combined.includes('в реальном времени') || 
            combined.includes('перекладати') || combined.includes('translate speech')) {
            continue;
        }

        if (combined.includes('caption') || 
            combined.includes('субтитр') || 
            combined.includes('subtítulo') ||
            combined.includes('sous-titre') ||
            combined.includes('untertitel') ||
            (combined.includes(' c') && !combined.includes('ctrl') && !combined.includes('cmd')) ||
            btn.getAttribute('aria-keyshortcuts') === 'c' ||
            btn.getAttribute('aria-keyshortcuts') === 'Shift+C') {
            return btn;
        }
    }
    return null;
  },

  findLiveCaptionsOption() {
    const candidates = Array.from(document.querySelectorAll('button, div[role="button"], div[role="menuitem"], div[role="menuitemcheckbox"], span[role="button"], div[role="option"]'));
    for (const el of candidates) {
        const text = (el.innerText || el.textContent || '').toLowerCase().trim();
        const label = ((el.getAttribute('aria-label') || '') + (el.getAttribute('data-tooltip') || '')).toLowerCase();
        const combined = (text + ' ' + label).trim();

        if (!combined) continue;

        // Exclude translation and settings
        if (combined.includes('перекладати') || combined.includes('переклад') || 
            combined.includes('translate') || combined.includes('перевод') ||
            combined.includes('traduc') || combined.includes('übersetz')) {
            continue;
        }
        if (combined.includes('settings') || combined.includes('налаштування') || combined.includes('настройки')) {
            continue;
        }

        // Check for live captions phrasing in Ukrainian, English, Russian, etc.
        if (combined.includes('субтитри в реальному часі') || 
            combined.includes('live captions') || 
            combined.includes('субтитры в реальном времени') ||
            combined.includes('живі субтитри') ||
            combined.includes('живые субтитры') ||
            combined.includes('turn on captions') ||
            combined.includes('увімкнути субтитри') ||
            combined.includes('включить субтитры') ||
            combined.includes('subtítulos en tiempo real') ||
            combined.includes('sous-titres en direct') ||
            combined.includes('live-untertitel') ||
            combined.includes('napisy na żywo')) {
            return el.closest('button, [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="option"]') || el;
        }
    }
    return null;
  },

  isOptionActive(el) {
    if (!el) return false;
    
    // Check standard ARIA states
    if (el.getAttribute('aria-checked') === 'true' || 
        el.getAttribute('aria-pressed') === 'true' || 
        el.getAttribute('aria-selected') === 'true') {
      return true;
    }

    // Check inner text for checkmark symbols
    const text = el.innerText || el.textContent || '';
    if (text.includes('✓') || text.includes('✔')) {
      return true;
    }

    // Check child icons or elements for check / done
    const iconEls = el.querySelectorAll('i, svg, span, div');
    for (const icon of iconEls) {
      const itext = (icon.innerText || icon.textContent || '').trim().toLowerCase();
      if (itext === 'check' || itext === 'done' || itext === 'check_circle') {
        return true;
      }
      const label = (icon.getAttribute('aria-label') || '').toLowerCase();
      if (label.includes('check') || label.includes('done')) {
        return true;
      }
      const className = (icon.className || '').toString().toLowerCase();
      if (className.includes('selected') || className.includes('checked') || className.includes('active')) {
        return true;
      }
    }

    // Check element's own class list
    const elClass = (el.className || '').toString().toLowerCase();
    if (elClass.includes('selected') || elClass.includes('active') || elClass.includes('checked')) {
      return true;
    }

    return false;
  },

  isCaptionsActive(button) {
    const capBtn = button || this.findCaptionsButton();
    if (capBtn) {
      if (capBtn.getAttribute('aria-pressed') === 'true' || capBtn.getAttribute('aria-checked') === 'true') {
        return true;
      }
      const combined = ((capBtn.getAttribute('aria-label') || '') + (capBtn.getAttribute('data-tooltip') || '')).toLowerCase();
      if (combined.includes('turn off') || combined.includes('вимкнути') || combined.includes('выключить') || combined.includes('відключити')) {
        return true;
      }
    }

    const liveOption = this.findLiveCaptionsOption();
    if (liveOption && this.isOptionActive(liveOption)) {
      return true;
    }

    const captionContainer = document.querySelector('[role="region"][aria-label*="caption" i], [role="region"][aria-label*="субтитр" i], div[jsname="r4nke"]');
    if (captionContainer && captionContainer.offsetHeight > 0) {
      return true;
    }

    return false;
  },

  turnOnCaptions() {
    // 1. Check if captions are already active
    if (this.isCaptionsActive()) {
      console.log("[Meet Control] Captions already active");
      this.captionAttempts = 0;
      return true;
    }

    this.captionAttempts = (this.captionAttempts || 0) + 1;
    if (this.captionAttempts > 15) {
      console.log("[Meet Control] Reached max attempts for captions (15), continuing...");
      this.captionAttempts = 0;
      return true;
    }

    console.log(`[Meet Control] Auto-enabling captions (attempt ${this.captionAttempts})...`);

    // 2. Is the "Live captions" option already visible/open in DOM?
    const liveOption = this.findLiveCaptionsOption();
    if (liveOption) {
      if (this.isOptionActive(liveOption)) {
        this.captionAttempts = 0;
        return true;
      }
      console.log("[Meet Control] Clicking Live Captions option in menu");
      liveOption.click();
      
      const capBtn = this.findCaptionsButton();
      if (capBtn) {
        setTimeout(() => {
          capBtn.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
          capBtn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
        }, 300);
      }
      return false;
    }

    // 3. Interact with the main button on the bottom toolbar
    const capBtn = this.findCaptionsButton();
    if (capBtn) {
      if (this._captionClickPending) {
        return false;
      }

      const combined = ((capBtn.getAttribute('aria-label') || '') + (capBtn.getAttribute('data-tooltip') || '')).toLowerCase();
      const isOldToggle = combined.includes('turn on') || combined.includes('увімкнути') || combined.includes('включить');

      console.log("[Meet Control] Triggering main captions button (" + (isOldToggle ? "Old UI toggle" : "New UI menu") + ")...");

      this._captionClickPending = true;
      // Hover and click to ensure menu opens in new UI or toggles in old UI
      capBtn.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
      capBtn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      capBtn.click();

      // Poll for menu option up to ~1s instead of a single fixed timeout
      let polls = 0;
      const pollInterval = setInterval(() => {
        polls++;
        if (this.isCaptionsActive()) {
          clearInterval(pollInterval);
          this._captionClickPending = false;
          capBtn.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
          capBtn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
          return;
        }
        const option = this.findLiveCaptionsOption();
        if (option) {
          clearInterval(pollInterval);
          if (!this.isOptionActive(option)) {
            console.log("[Meet Control] Found Live Captions option after menu opened, clicking...");
            option.click();
          }
          setTimeout(() => {
            this._captionClickPending = false;
            capBtn.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
            capBtn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
          }, 250);
          return;
        }
        if (polls >= 8) {
          clearInterval(pollInterval);
          this._captionClickPending = false;
          capBtn.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
          capBtn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
        }
      }, 125);

      return false;
    }

    return false;
  },

  findBottomBar() {
    const toolbar = document.querySelector('[role="toolbar"]');
    if (toolbar && toolbar.getBoundingClientRect().bottom > window.innerHeight * 0.6) {
      return toolbar;
    }

    const buttons = Array.from(document.querySelectorAll('button, div[role="button"]'));
    for (const btn of buttons) {
      const combined = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('data-tooltip') || '')).toLowerCase();
      if (combined.includes('leave') || combined.includes('кинути') || combined.includes('завершити') || combined.includes('выйти') || combined.includes('покинути')) {
        let el = btn.parentElement;
        while (el && el !== document.body) {
          const rect = el.getBoundingClientRect();
          if (rect.width >= window.innerWidth * 0.5 && rect.height >= 40 && rect.height <= 140 && rect.bottom >= window.innerHeight - 10) {
            return el;
          }
          el = el.parentElement;
        }
      }
    }
    return null;
  },

  findChatButton() {
    const buttons = Array.from(document.querySelectorAll('button, div[role="button"]'));
    for (const btn of buttons) {
      const combined = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('data-tooltip') || '')).toLowerCase();
      if (combined.includes('minimize') || combined.includes('мініміз') || combined.includes('згорнути') || combined.includes('свернуть')) {
        continue;
      }
      if (combined.includes('chat with everyone') || combined.includes('чат з усіма') || combined.includes('чат со всеми') ||
          combined.includes('in-call messages') || combined.includes('повідомлення') || combined.includes('сообщения') ||
          /\b(chat|чат)\b/.test(combined)) {
        return btn;
      }
    }
    return null;
  },

  findParticipantsButton() {
    const buttons = Array.from(document.querySelectorAll('button, div[role="button"]'));
    for (const btn of buttons) {
      const combined = ((btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('data-tooltip') || '')).toLowerCase();
      if (combined.includes('show everyone') || combined.includes('people') || combined.includes('participants') ||
          combined.includes('показати всіх') || combined.includes('учасники') || combined.includes('люди') ||
          combined.includes('показать всех') || combined.includes('участники')) {
        return btn;
      }
    }
    return null;
  },

  findAdmitDenyButton(mode) {
    const admitPhrases = [
      'admit', 'admit all', 'admit entry',
      'допустити', 'допустити всіх', 'прийняти', 'прийняти всіх',
      'допустить', 'допустить всех', 'принять', 'принять всех'
    ];
    const denyPhrases = [
      'deny', 'deny all', 'deny entry',
      'відхилити', 'відхилити всіх', 'відмовити', 'відмовити всім',
      'отклонить', 'отклонить всех', 'отказать', 'отказать всем'
    ];
    const phrases = mode === 'deny' ? denyPhrases : admitPhrases;
    const forbidden = [
      'мікрофон', 'микрофон', 'microphone',
      'камер', 'camera', 'відео', 'видео', 'video',
      'чат', 'chat', 'екран', 'экран', 'screen',
      'реакц', 'reaction', 'пристро', 'device'
    ];

    const buttons = Array.from(document.querySelectorAll('button, div[role="button"]'));
    for (const btn of buttons) {
      if (btn.offsetParent === null) continue;
      if (btn.getAttribute('role') === 'switch' || btn.hasAttribute('aria-checked')) continue;

      const text = (btn.innerText || btn.textContent || '').toLowerCase().trim();
      const label = (btn.getAttribute('aria-label') || '').toLowerCase().trim();

      // Real Admit/Deny buttons always have short visible text
      if (!text || text.length > 25) continue;
      if (forbidden.some(w => label.includes(w) || text.includes(w))) continue;

      if (phrases.includes(text)) {
        return btn;
      }
    }
    return null;
  },

  findMuteAllButton() {
    const phrases = ['mute all', 'вимкнути звук для всіх', 'вимкнути мікрофон для всіх', 'вимкнути всіх', 'отключить звук для всех', 'отключить всех'];
    const buttons = Array.from(document.querySelectorAll('button, div[role="button"]'));
    for (const btn of buttons) {
      if (btn.offsetParent === null) continue;
      const combined = ((btn.innerText || '') + ' ' + (btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('data-tooltip') || '')).toLowerCase().trim();
      if (phrases.some(p => combined.includes(p))) {
        return btn;
      }
    }
    return null;
  },

  findJoinButton() {
    const joinBtnTexts = [
      'join now', 'ask to join', 'join meeting', 'rejoin',
      'приєднатися зараз', 'приєднатися', 'надіслати запит', 'повторно приєднатися',
      'присоединиться', 'запросить участие'
    ];
    const buttons = Array.from(document.querySelectorAll('button, div[role="button"], a[role="button"]'));
    
    for (const btn of buttons) {
        if (btn.offsetParent === null) continue;
        const text = (btn.innerText || '').toLowerCase().trim();
        if (text.length > 0 && text.length < 50) {
            if (joinBtnTexts.some(t => text === t || text.includes(t))) {
                return btn;
            }
        }
    }
    return null;
  }
};