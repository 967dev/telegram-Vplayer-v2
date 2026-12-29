import * as db from './db.js';
import * as ui from './ui.js';

const colorThief = typeof ColorThief !== 'undefined' ? new ColorThief() : null;
let backgroundBlobUrl;

const builtInBacks = [
    'back/monochrome.jpg',
    'back/1.png',
    'back/11.jpg',
    'back/12.jpg',
    'back/13.jpg',
    'back/14.jpg',
    'back/36.jpg',
    'back/37.jpg',
    'back/9.jpg',
    'back/44.gif',
    'back/45.gif',
    'back/48.gif',
    'back/49.gif',
];

const particleThemes = [
    { name: 'Accent', type: 'dynamic' },
    { name: 'Ocean', particle_color: '#89D4CF', line_color: '#7A6CCF' },
    { name: 'Sunset', particle_color: '#FFB88C', line_color: '#DE6262' },
    { name: 'Forest', particle_color: '#56AB2F', line_color: '#A8E063' },
    { name: 'Synthwave', particle_color: '#F472B6', line_color: '#5EEAD4' },
    { name: 'Fire', particle_color: '#ff4800', line_color: '#ff8c00' },
    { name: 'White', particle_color: '#ffffff', line_color: '#ff0000' }
];

function rgbStringToHex(rgbString) {
    if (!rgbString) return '#ffffff';
    const rgb = rgbString.match(/\d+/g).map(Number);
    return "#" + ((1 << 24) + (rgb[0] << 16) + (rgb[1] << 8) + rgb[2]).toString(16).slice(1);
}

function deactivateParticlesBackground() {
    const particlesContainer = document.getElementById('particles-js');
    if (window.pJSDom && window.pJSDom.length > 0) {
        window.pJSDom[0].pJS.fn.vendors.destroypJS();
        window.pJSDom = [];
    }
    particlesContainer.style.display = 'none';
    particlesContainer.classList.remove('light-theme');
    ui.imageBg.style.display = 'block';
    ui.videoBg.style.display = 'none';
    ui.videoBg.pause();
    ui.videoBg.removeAttribute('src');
    if (backgroundBlobUrl) {
        URL.revokeObjectURL(backgroundBlobUrl);
        backgroundBlobUrl = null;
    }
}

function activateParticlesDark() {
    deactivateParticlesBackground();
    const particlesContainer = document.getElementById('particles-js');
    particlesContainer.style.display = 'block';
    ui.imageBg.style.display = 'none';

    const randomTheme = particleThemes[Math.floor(Math.random() * particleThemes.length)];
    let particleColor, lineColor;
    if (randomTheme.type === 'dynamic') {
        const primaryRgb = getComputedStyle(document.documentElement).getPropertyValue('--primary-color-rgb');
        particleColor = rgbStringToHex(primaryRgb);
        lineColor = particleColor;
    } else {
        particleColor = randomTheme.particle_color;
        lineColor = randomTheme.line_color;
    }

    particlesJS('particles-js', {
        particles: {
            number: { value: 120, density: { enable: true, value_area: 800 } },
            color: { value: particleColor },
            shape: { type: "circle" },
            opacity: { value: 0.9, random: false },
            size: { value: 4, random: true },
            line_linked: { enable: true, distance: 150, color: lineColor, opacity: 0.8, width: 1 },
            move: { enable: true, speed: 2, direction: "none", random: false, straight: false, out_mode: "out" }
        },
        interactivity: {
            detect_on: "canvas",
            events: { onhover: { enable: true, mode: "grab" }, onclick: { enable: true, mode: "push" } },
            modes: { grab: { distance: 140, line_opacity: 1 }, push: { particles_nb: 4 } }
        },
        retina_detect: true
    });
    originalColours = [particleColor, lineColor];
    updateParticleColours();
    localStorage.setItem('967-ios:' + 'background_image', 'particles_dark');
    document.body.classList.add('no-blur');
    ui.bgModal.classList.add('hidden');
}

function activateParticlesLight() {
    deactivateParticlesBackground();
    const particlesContainer = document.getElementById('particles-js');
    particlesContainer.classList.add('light-theme');
    particlesContainer.style.display = 'block';
    ui.imageBg.style.display = 'none';

    const particleColor = '#333333';
    const lineColor = '#666666';

    particlesJS('particles-js', {
        particles: {
            number: { value: 80, density: { enable: true, value_area: 800 } },
            color: { value: particleColor },
            shape: { type: "circle" },
            opacity: { value: 0.8, random: false },
            size: { value: 3, random: true },
            line_linked: { enable: true, distance: 150, color: lineColor, opacity: 0.7, width: 1 },
            move: { enable: true, speed: 2, direction: "none", random: false, straight: false, out_mode: "out" }
        },
        interactivity: {
            detect_on: "canvas",
            events: { onhover: { enable: true, mode: "grab" }, onclick: { enable: true, mode: "push" } },
            modes: { grab: { distance: 140, line_opacity: 1 }, push: { particles_nb: 4 } }
        },
        retina_detect: true
    });
    originalColours = [particleColor, lineColor];
    updateParticleColours();
    localStorage.setItem('967-ios:' + 'background_image', 'particles_light');
    document.body.classList.add('no-blur');
    ui.bgModal.classList.add('hidden');
}

function openBgModalAndLoadImages() {
    ui.displayBackgrounds(builtInBacks, selectBackground, activateParticlesDark, activateParticlesLight);
    ui.bgModal.classList.remove('hidden');
}

function updateAccentColor(imageDataUrl) {
    const tempImg = new Image();
    tempImg.crossOrigin = "Anonymous";
    tempImg.src = imageDataUrl;
    tempImg.onload = () => {
        try {
            const palette = colorThief.getPalette(tempImg, 3);
            let bestColor = palette[0], maxVibrancy = 0;
            palette.forEach(color => {
                const [r, g, b] = color;
                const avg = (r + g + b) / 3;
                const saturation = Math.sqrt(Math.pow(r - avg, 2) + Math.pow(g - avg, 2) + Math.pow(b - avg, 2));
                const vibrancy = saturation + Math.max(r, g, b);
                if (vibrancy > maxVibrancy && saturation > 30) {
                    maxVibrancy = vibrancy;
                    bestColor = color;
                }
            });
            const primaryRgb = bestColor.join(', ');
            const secondaryRgb = (palette[1] || bestColor).join(', ');
            document.documentElement.style.setProperty('--primary-color-rgb', primaryRgb);
            document.documentElement.style.setProperty('--secondary-color-rgb', secondaryRgb);
        } catch (e) {
            console.error("ColorThief error:", e);
            document.documentElement.style.setProperty('--primary-color-rgb', '139, 92, 246');
            document.documentElement.style.setProperty('--secondary-color-rgb', '219, 39, 119');
        }
    };
    tempImg.onerror = () => {
        document.documentElement.style.setProperty('--primary-color-rgb', '139, 92, 246');
        document.documentElement.style.setProperty('--secondary-color-rgb', '219, 39, 119');
    }
}

function selectBackground(url, type = 'image', fileToSave = null) {
    deactivateParticlesBackground();

    if (url.startsWith('blob:')) backgroundBlobUrl = url;
    if (fileToSave) {
        localStorage.setItem('967-ios:' + 'background_image', 'custom_db');
        db.saveBackgroundToDB(fileToSave, type);
    } else if (url && !url.startsWith('blob:')) {
        // Store the built-in path or local Workshop URL, never a temporary blob URL.
        localStorage.setItem('967-ios:' + 'background_image', url);
    }

    localStorage.setItem('967-ios:' + 'background_type', type);
    document.body.classList.remove('no-blur');

    if (type === 'video') {
        ui.imageBg.style.display = 'none';
        ui.videoBg.style.display = 'block';
        ui.videoBg.src = url;
        ui.videoBg.play().catch(e => console.warn("Video play failed:", e));
    } else {
        ui.videoBg.style.display = 'none';
        ui.videoBg.pause();
        ui.imageBg.style.display = 'block';
        ui.imageBg.style.backgroundImage = `url('${url}')`;
        updateAccentColor(url);
    }
    ui.bgModal.classList.add('hidden');
}

function loadSavedBackground() {
    const savedBg = localStorage.getItem('967-ios:' + 'background_image');
    const savedType = localStorage.getItem('967-ios:' + 'background_type') || 'image';

    if (savedBg === 'particles_dark') {
        activateParticlesDark();
    } else if (savedBg === 'particles_light') {
        activateParticlesLight();
    } else if (savedBg === 'custom_db') {
        db.getBackgroundFromDB((res) => {
            if (res && res.file) {
                const url = URL.createObjectURL(res.file);
                selectBackground(url, res.type);
            } else {
                // Fallback if DB is empty
                const randomBg = builtInBacks[Math.floor(Math.random() * builtInBacks.length)];
                selectBackground(randomBg, 'image');
            }
        });
    } else if (savedBg?.startsWith('file:')) {
        const id = selection;
        const restore = url => {
            if (id === selection && localStorage.getItem('967-ios:' + 'background_image') === savedBg) {
                selectBackground(url, url === savedBg ? savedType : 'image');
            }
        };
        probeWallpaper(savedBg, savedType).then(() => restore(savedBg), () => restore(builtInBacks[0]));
    } else if (savedBg) {
        selectBackground(savedBg, savedType);
    } else {
        const randomBg = builtInBacks[Math.floor(Math.random() * builtInBacks.length)];
        selectBackground(randomBg, 'image');
    }
}

function handleBgUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const url = URL.createObjectURL(file);
    selectBackground(url, isVideo ? 'video' : 'image', file);
}

export { loadSavedBackground, handleBgUpload, openBgModalAndLoadImages };

// Electron reads Workshop files in place. Never load a project's scripts or HTML.
function probeWallpaper(url, type) {
    return new Promise((resolve, reject) => {
        const video = type === 'video';
        const probe = document.createElement(video ? 'video' : 'img');
        const timer = setTimeout(() => finish(false), 12000);
        function finish(ok) {
            clearTimeout(timer);
            probe.onerror = probe.onload = probe.onloadeddata = null;
            probe.removeAttribute('src');
            if (video) probe.load();
            if (ok) resolve();
            else reject(new Error('Unsupported or missing wallpaper'));
        }
        probe.onerror = () => finish(false);
        if (video) {
            probe.muted = true;
            probe.onloadeddata = () => finish(probe.videoWidth > 0);
        } else probe.onload = () => finish(true);
        probe.src = url;
    });
}

const choose = document.getElementById('weChoose');
const library = document.getElementById('weLibrary');
const status = document.getElementById('weStatus');
const list = document.getElementById('weItems');
let selection = 0;

function showWallpaper(item) {
    const button = document.createElement('button');
    const isMovie = item.type === 'video' && !item.preview;
    const preview = document.createElement(isMovie ? 'video' : 'img');
    if (isMovie) {
        preview.muted = true;
        preview.preload = 'none';
        button.onmouseenter = () => { if (!preview.readyState) preview.load(); };
    } else {
        preview.loading = 'lazy';
        preview.alt = '';
    }
    preview.src = item.preview || item.url;
    const title = document.createElement('span');
    title.textContent = item.title;
    const kind = document.createElement('small');
    kind.textContent = item.type === 'video' ? '▶ Live video' : 'Image';
    button.append(preview, title, kind);
    button.onclick = async () => {
        const id = ++selection;
        status.textContent = 'Checking wallpaper…';
        try {
            await probeWallpaper(item.url, item.type);
            if (selection !== id || !library.open) return;
            selectBackground(item.url, item.type);
            library.close();
        } catch {
            if (selection === id) {
                status.textContent = 'Cannot open this file. Check its location or video codec.';
                status.scrollIntoView({ block: 'nearest' });
            }
        }
    };
    list.append(button);
}

async function browseWallpapers() {
    selection++;
    let result;
    try {
        result = await window.electronAPI.chooseWallpapers();
    } catch {
        result = { items: [], error: 'Cannot read this folder. Check access permissions.' };
    }
    if (!result) return;
    if (!library.open) library.showModal();
    list.replaceChildren();
    status.textContent = result.error || (result.items.length
        ? `${result.items.length} available · ${result.skipped} skipped`
        : 'No compatible wallpapers. Choose folder 431960 or a video or image project.');
    if (result.skipped) status.textContent += ' Scenes (.pkg), web and application wallpapers require Wallpaper Engine.';
    result.items.forEach(showWallpaper);
    library.scrollTop = 0;
}

if (window.electronAPI?.chooseWallpapers) {
    choose.hidden = false;
    choose.onclick = browseWallpapers;
    document.getElementById('weBrowse').onclick = browseWallpapers;
    library.onclose = () => {
        selection++;
        list.replaceChildren();
    };
}

export function initAmbientImage() {
    const layer = document.getElementById('ambientImage');
    const input = document.getElementById('wideFile');
    const remove = document.getElementById('wideReset');
    document.getElementById('wideChoose').onclick = () => input.click();
    const label = document.getElementById('wideName');
    const show = (file, url) => {
        if (layer.src) URL.revokeObjectURL(layer.src);
        if (file) layer.src = url;
        else layer.removeAttribute('src');
        label.textContent = file?.name || 'Same as player';
        remove.hidden = !file;
    };
    async function change(file, restore = false) {
        const url = file && URL.createObjectURL(file);
        input.disabled = remove.disabled = true;
        try {
            if (file) await probeWallpaper(url, 'image');
            if (!restore) await db.ambientImage(file);
            show(file, url);
        } catch {
            if (url) URL.revokeObjectURL(url);
            label.textContent = 'Could not load wallpaper';
        } finally {
            input.disabled = remove.disabled = false;
            input.value = '';
        }
    }
    input.onchange = () => { if (input.files[0]) change(input.files[0]); };
    remove.onclick = () => change(null);
    db.ambientImage().then(file => change(file, true)).catch(() => {
        label.textContent = 'Storage unavailable';
    });
}

// Recolour the live canvas without restarting the animation or changing positions.
let originalColours;
export function updateParticleColours() {
    const particles = window.pJSDom?.[0]?.pJS.particles;
    if (!particles || !originalColours) return;
    const body = document.body;
    const mode = body.classList.contains('immersive') ? 'ambient' : 'normal';
    const style = getComputedStyle(body);
    const [dots, lines] = body.classList.contains(mode + '-custom')
        ? ['dots', 'links'].map(key => rgbStringToHex(style.getPropertyValue('--' + mode + '-' + key)))
        : originalColours;
    const channels = hex => {
        const [r,g,b] = hex.slice(1).match(/../g).map(pair => parseInt(pair,16));
        return {r,g,b};
    };
    particles.color.value = dots;
    const colour = channels(dots);
    for (const point of particles.array) point.color.rgb = colour;
    particles.line_linked.color = lines;
    particles.line_linked.color_rgb_line = channels(lines);
}
