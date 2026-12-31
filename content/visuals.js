function applyVisualSettings() {
    let style = document.getElementById('meet-control-styles');
    if (!style) {
        style = document.createElement('style');
        style.id = 'meet-control-styles';
        document.head.appendChild(style);
    }

    let css = '';

    if (settings.hideMeetingName) {
        css += `
            /* Hide meeting name/code via dynamically added class */
            .meet-control-blurred-code {
                filter: blur(6px) !important;
                opacity: 0.25 !important;
                display: inline-block !important;
                border-radius: 4px !important;
                transition: filter 0.2s ease-in-out, opacity 0.2s ease-in-out !important;
                user-select: none !important;
                cursor: pointer !important;
            }
            .meet-control-blurred-code:hover {
                filter: blur(0px) !important;
                opacity: 1 !important;
            }
        `;
    }

    if (settings.transparentBar) {
        css += `
            .meet-control-transparent-bar {
                background: transparent !important;
                background-color: transparent !important;
                box-shadow: none !important;
                border: none !important;
            }
        `;
    }

    if (settings.toggleBottomBar) {
        css += `
            .meet-control-auto-hide-bar {
                opacity: 0.05 !important;
                transform: translateY(65%) !important;
                transition: opacity 0.25s ease, transform 0.25s ease !important;
            }
            .meet-control-auto-hide-bar:hover,
            .meet-control-auto-hide-bar:focus-within {
                opacity: 1 !important;
                transform: translateY(0) !important;
            }
        `;
    }

    if (settings.hideMutePopup) {
        css += `
            .meet-control-hidden-mute-popup {
                display: none !important;
                opacity: 0 !important;
                visibility: hidden !important;
                pointer-events: none !important;
            }
        `;
    }

    if (settings.mirrorVideos) {
        css += `
            video.meet-control-mirror-video {
                scale: -1 1 !important;
            }
        `;
    }

    if (settings.hideAddOthers) {
        css += `
            /* Hide 'Add Others' / 'Зустріч готова' pop-up */
            .meet-control-hidden-invite {
                display: none !important;
                opacity: 0 !important;
                visibility: hidden !important;
                pointer-events: none !important;
            }
        `;
    }

    if (settings.speakerHighlight) {
        css += `
            .meet-control-active-speaker {
                outline: 3px solid #10b981 !important;
                outline-offset: -3px !important;
                border-radius: 12px !important;
                transition: outline-color 0.2s ease !important;
            }
        `;
    }

    if (settings.pictureInPicture) {
        css += `
            #meet-control-pip-layer {
                position: fixed !important;
                inset: 0 !important;
                pointer-events: none !important;
                z-index: 2147483647 !important;
            }
            .meet-control-pip-btn {
                position: fixed !important;
                width: 32px !important;
                height: 32px !important;
                border-radius: 50% !important;
                border: none !important;
                background: rgba(32, 33, 36, 0.78) !important;
                color: #ffffff !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                cursor: pointer !important;
                pointer-events: auto !important;
                z-index: 2147483647 !important;
                padding: 0 !important;
                opacity: 0.92 !important;
                transition: background 0.15s ease, transform 0.15s ease, opacity 0.15s ease !important;
                box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4) !important;
                backdrop-filter: blur(4px) !important;
            }
            .meet-control-pip-btn:hover {
                background: rgba(32, 33, 36, 0.98) !important;
                transform: scale(1.1) !important;
                opacity: 1 !important;
            }
            .meet-control-pip-btn.meet-control-pip-active {
                background: #10b981 !important;
                color: #ffffff !important;
            }
            .meet-control-pip-btn svg {
                width: 16px !important;
                height: 16px !important;
                fill: currentColor !important;
                pointer-events: none !important;
            }
        `;
    }

    style.textContent = css;

    if (typeof syncVisualClasses === 'function') {
        syncVisualClasses();
    }
}
