import codecs

with codecs.open('content/content.js', 'r', 'utf-8') as f:
    content = f.read()

insertion = '''
                // Auto Copy URL
                if (settings.autoCopyUrl && !window._hasCopiedUrl) {
                    window._hasCopiedUrl = true;
                    try {
                        const cleanUrl = window.location.href.split('?')[0];
                        navigator.clipboard.writeText(cleanUrl).then(() => {
                            console.log("[Meet Control] URL copied to clipboard: " + cleanUrl);
                        }).catch(e => console.log("Clipboard write failed", e));
                    } catch(e) {}
                }

                // Meeting Timer
                if (settings.meetingTimer && !window._meetingTimerCreated) {
                    window._meetingTimerCreated = true;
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
                    setInterval(() => {
                        seconds++;
                        const h = Math.floor(seconds / 3600);
                        const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
                        const s = (seconds % 60).toString().padStart(2, '0');
                        timeText.innerText = h > 0 ? \\:\:\\ : \\:\\;
                    }, 1000);
                }
'''

target = '''            }
        }
        
        if (settings.autoRejoin && meetState !== 'IN_MEETING') {'''

if target in content:
    content = content.replace(target, insertion + "\n" + target)
    with codecs.open('content/content.js', 'w', 'utf-8') as f:
        f.write(content)
    print("Success")
else:
    print("Target not found")
