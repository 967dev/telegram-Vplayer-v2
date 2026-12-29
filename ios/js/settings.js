import { initLayout } from './layout.js';
import { updateParticleColours } from './backgrounds.js';
import { initThemes } from './themes.js';
import { startClock } from './clock.js';
import * as ui from './ui.js';
import { audioPlayer, cycleVisualizer } from './player.js';

const byId = id => document.getElementById(id);
const defaults = {
    Ambient: 'KeyF', 'Play / pause': 'Space', Next: 'ArrowRight',
    Previous: 'ArrowLeft', Mute: 'KeyM', Equalizer: 'KeyE'
};
const storageKey = '967.desktop.v1';

function shortcut(event) {
    return [event.ctrlKey && 'Ctrl', event.altKey && 'Alt', event.shiftKey && 'Shift',
        event.metaKey && 'Meta', event.code].filter(Boolean).join('+');
}

export function initSettings({ openBgModalAndLoadImages, togglePlayPause, playNext, playPrev }) {
    const panel = byId('settings');
    ui.changeBgBtn.onclick = () => panel.showModal();
    byId('chooseBg').onclick = () => {
        panel.close();
        openBgModalAndLoadImages();
    };
    cycleVisualizer(ui.toggleEqBtn, localStorage.getItem('967-ios:' + 'visualizer_mode') || 'wave');
    byId('spectrum').onchange = e => cycleVisualizer(ui.toggleEqBtn, e.target.value);

    const mobile = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
        || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
        || ['ios', 'android', 'android_x'].includes(window.Telegram?.WebApp?.platform);
    const fit = byId('wallpaperFit');
    function applyFit(mode) {
        fit.value = mode;
        if (mode === 'motion') delete document.body.dataset.fit;
        else document.body.dataset.fit = mode;
        ui.imageBg.style.removeProperty('transform');
        ui.videoBg.style.removeProperty('transform');
    }
    const savedFit = localStorage.getItem('967-ios:' + 'wallpaper_fit');
    applyFit(['fit', 'fill', 'motion'].includes(savedFit) ? savedFit : mobile ? 'motion' : 'fit');
    fit.onchange = () => {
        applyFit(fit.value);
        localStorage.setItem('967-ios:' + 'wallpaper_fit', fit.value);
    };
    initThemes();
    const desktop = !mobile || Boolean(window.electronAPI);
    const nav = byId('settingsNav');
    nav.hidden = false;
    for (const tab of nav.children) {
        if (!desktop && ['desktopOptions', 'shortcuts'].includes(tab.getAttribute('aria-controls'))) {
            tab.hidden = true;
            continue;
        }
        tab.onclick = () => {
            for (const item of nav.children) {
                const active = item === tab;
                item.setAttribute('aria-pressed', String(active));
                byId(item.getAttribute('aria-controls')).hidden = !active;
            }
            panel.querySelector('.pages').scrollTop = 0;
            if (desktop) preview();
        };
    }
    if (!desktop) return initLayout();

    let saved;
    try { saved = JSON.parse(localStorage.getItem('967-ios:' + storageKey)); } catch { saved = null; }
    const prefs = { enabled: true, clock: true, track: true, delay: '3',
        format: 'time', face: 'dots', size: '1', hour12: false, seconds: false,
        opacity: 100, accent: false, ...saved };
    prefs.keys = { ...defaults, ...saved?.keys };
    const save = () => localStorage.setItem('967-ios:' + storageKey, JSON.stringify(prefs));
    const options = byId('clockOptions');
    let stopPreview;
    function preview() {
        stopPreview?.();
        options.hidden = !prefs.clock;
        byId('clockPreview').style.display = prefs.clock ? '' : 'none';
        for (const id of ['face', 'hour12']) {
            byId(id).parentElement.style.display = prefs.format === 'analog' ? 'none' : '';
        }
        if (prefs.clock && panel.open && !byId('desktopOptions').hidden) {
            stopPreview = startClock(byId('clockPreview'), prefs);
        }
    }

    panel.addEventListener('close', preview);
    ui.changeBgBtn.addEventListener('click', preview);
    for (const id of ['enabled', 'clock', 'track', 'delay', 'format', 'face', 'size',
        'hour12', 'seconds', 'opacity', 'accent']) {
        const input = byId(id);
        const field = input.type === 'checkbox' ? 'checked' : 'value';
        input[field] = prefs[id];
        input.oninput = () => {
            prefs[id] = input[field];
            preview();
            save();
        };
    }

    const toggleAmbient = setupAmbient(prefs);
    initLayout(toggleAmbient);
    const actions = {
        Ambient: toggleAmbient, 'Play / pause': togglePlayPause,
        Next: playNext, Previous: playPrev,
        Mute: () => { audioPlayer.muted = !audioPlayer.muted; },
        Equalizer: () => byId('openEq').click()
    };
    const buttons = new Map();
    let recording;
    function render(message = 'Select a key to edit · Delete to disable · Esc to cancel') {
        byId('keyHelp').textContent = message;
        for (const [name, button] of buttons) {
            button.classList.toggle('recording', recording === name);
            button.textContent = recording === name ? 'Press any key…'
                : prefs.keys[name]?.replace(/(Key|Digit)(?=.$)/, '') || 'Off';
        }
    }
    function cancel() {
        recording = null;
        render();
    }
    for (const name of Object.keys(defaults)) {
        const row = document.createElement('div');
        const button = document.createElement('button');
        button.setAttribute('aria-label', name);
        button.onclick = () => {
            recording = name;
            render();
        };
        button.onblur = cancel;
        buttons.set(name, button);
        row.append(name, button);
        byId('bindings').append(row);
    }
    render();
    byId('resetKeys').onclick = () => {
        prefs.keys = { ...defaults };
        save();
        cancel();
    };
    panel.addEventListener('close', cancel);
    window.addEventListener('blur', cancel);
    let keyboardNavigation = false;
    window.addEventListener('pointerdown', () => { keyboardNavigation = false; });
    window.addEventListener('keydown', e => {
        if (e.code === 'Tab') keyboardNavigation = true;
        if (document.body.classList.contains('arranging')) return;
        if (e.isComposing || e.defaultPrevented || !document.hasFocus()) return;
        if (recording && panel.open) {
            if (e.code === 'Tab') return cancel();
            e.preventDefault();
            if (e.code === 'Escape') return cancel();
            if (e.repeat || !e.code || /^(Control|Shift|Alt|Meta)/.test(e.code)) return;
            const key = ['Backspace', 'Delete'].includes(e.code) ? '' : shortcut(e);
            const conflict = Object.keys(defaults).find(name => name !== recording && prefs.keys[name] === key);
            if (key && conflict) return render('Already used by ' + conflict);
            prefs.keys[recording] = key;
            save();
            return cancel();
        }
        if (document.querySelector('dialog[open]') || !ui.bgModal.classList.contains('hidden')) return;
        if (e.target.isContentEditable || e.target.closest('input, textarea, select')) return;
        if (e.code === 'Escape' && !byId('ambient').hidden) return toggleAmbient();
        if (e.target.closest('button') && ['Space','Enter'].includes(e.code) && keyboardNavigation) return;
        const name = Object.keys(defaults).find(n => prefs.keys[n] === shortcut(e));
        if (!name || (name === 'Ambient' && !prefs.enabled)) return;
        e.preventDefault();
        if (!e.repeat) actions[name]();
    });
}

function setupAmbient(prefs) {
    const layer = byId('ambient');
    const info = byId('ambientInfo');
    const time = byId('ambientTime');
    let hideTimer, stopClock, ownsFullscreen = false;
    function wake() {
        if (layer.hidden) return;
        layer.classList.remove('quiet');
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => layer.classList.add('quiet'), Number(prefs.delay) * 1000);
    }
    function updateTrack() {
        info.hidden = !prefs.track || (!audioPlayer.src && !document.body.classList.contains('arranging'));
        info.querySelector('strong').textContent = ui.currentTrackTitle.textContent;
        info.querySelector('p').textContent = ui.currentTrackArtist.textContent;
    }
    const observer = new MutationObserver(updateTrack);
    function exit() {
        layer.hidden = true;
        document.body.classList.remove('immersive');
        updateParticleColours();
        clearTimeout(hideTimer);
        stopClock?.();
        observer.disconnect();
        if (ownsFullscreen && document.fullscreenElement) document.exitFullscreen().catch(() => {});
        ownsFullscreen = false;
        window.dispatchEvent(new Event('resize'));
    }
    document.addEventListener('fullscreenchange', () => {
        if (ownsFullscreen && !document.fullscreenElement) exit();
    });
    layer.onpointermove = layer.onpointerdown = wake;
    byId('leave').onclick = exit;
    byId('clean').onclick = () => {
        const clean = layer.classList.toggle('clean');
        byId('clean').textContent = clean ? 'Ambient' : 'Clean';
        wake();
    };
    return function toggle(editing = false) {
        if (!layer.hidden) return exit();
        document.activeElement?.blur();
        layer.hidden = false;
        layer.classList.remove('clean');
        byId('clean').textContent = 'Clean';
        document.body.classList.add('immersive');
        updateParticleColours();
        time.hidden = !prefs.clock;
        if (prefs.clock) {
            stopClock = startClock(time, prefs);
        }
        for (const node of [ui.currentTrackTitle, ui.currentTrackArtist]) {
            observer.observe(node, { childList: true, subtree: true, characterData: true });
        }
        observer.observe(audioPlayer, { attributes: true, attributeFilter: ['src'] });
        updateTrack();
        wake();
        window.dispatchEvent(new Event('resize'));
        if (!editing && document.fullscreenEnabled && !document.fullscreenElement) {
            ownsFullscreen = true;
            document.documentElement.requestFullscreen().catch(() => { ownsFullscreen = false; });
        }
    };
}
