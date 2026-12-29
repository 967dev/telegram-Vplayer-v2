const key = '967.stations.v1';
const byId = id => document.getElementById(id);

function parseStation(name, address, catalog) {
    name = name.trim();
    if (!name || name.length > 42) throw Error('Enter a station name (1–42 characters).');
    let url;
    try { url = new URL(address.trim()); } catch { throw Error('Enter a valid stream URL.'); }
    if (url.protocol !== 'https:' || url.username || url.password) {
        throw Error('Use an HTTPS stream without a login or password.');
    }
    url.hash = '';
    if (catalog.some(s => s.streamUrl === url.href || s.name.toLowerCase() === name.toLowerCase())) {
        throw Error('This URL or station name is already in your library.');
    }
    return {name, streamUrl: url.href, genre: 'Custom radio', noMetadata: true, custom: true};
}

// Use the same CORS mode as the Web Audio source. Never pass user URLs to Electron IPC.
export function checkStream(url, signal) {
    return new Promise((resolve, reject) => {
        const audio = new Audio();
        audio.crossOrigin = 'anonymous';
        audio.muted = true;
        const timer = setTimeout(() => finish('No audio after 15 seconds. Check the URL or connection.'), 15000);
        const cancel = () => finish('Check cancelled.');
        function finish(message) {
            clearTimeout(timer);
            signal.removeEventListener('abort', cancel);
            audio.onerror = audio.onplaying = null;
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
            if (message) reject(Error(message));
            else resolve();
        }
        signal.addEventListener('abort', cancel, {once:true});
        audio.onplaying = () => finish();
        audio.onerror = () => finish('Cannot play this stream. Check the format, connection and CORS.');
        audio.src = url;
        audio.play().catch(e => {
            if (audio.onplaying) finish(e.name === 'NotAllowedError' ? 'Playback blocked. Tap Check again.' : 'Cannot play this stream. Use a direct audio URL.');
        });
    });
}

export function initCustomStations(catalog, refresh, removeStation) {
    const form = byId('stationForm');
    const status = byId('stationStatus');
    const list = byId('customList');
    const name = byId('stationName');
    const url = byId('stationUrl');
    const submit = byId('stationSubmit');
    let pending;
    const custom = () => catalog.filter(s => s.custom);
    const save = items => localStorage.setItem('967-ios:' + key, JSON.stringify(items.map(({name, streamUrl}) => ({name, streamUrl}))));
    try {
        const entries = JSON.parse(localStorage.getItem('967-ios:' + key) || '[]');
        for (const item of entries) {
            try { catalog.push(parseStation(item.name, item.streamUrl, catalog)); }
            catch { /* Skip invalid saved entries. */ }
        }
    } catch { status.textContent = 'Could not load saved stations.'; }

    function draw() {
        list.replaceChildren();
        for (const item of custom()) {
            const row = document.createElement('div');
            const title = document.createElement('span');
            title.textContent = item.name;
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Remove';
            button.onclick = () => {
                if (!confirm('Remove ' + item.name + '?')) return;
                try { save(custom().filter(s => s !== item)); }
                catch { status.textContent = 'Storage unavailable.'; return; }
                removeStation(catalog.indexOf(item));
                draw();
                status.textContent = 'Station removed.';
            };
            row.append(title, button);
            list.append(row);
        }
    }
    draw();
    byId('settings').addEventListener('close', () => pending?.abort());
    byId('stopCheck').onclick = () => pending?.abort();
    form.onsubmit = async event => {
        event.preventDefault();
        if (pending) return;
        try {
            const item = parseStation(name.value, url.value, catalog);
            pending = new AbortController();
            submit.disabled = name.disabled = url.disabled = true;
            byId('stopCheck').hidden = false;
            status.textContent = 'Checking audio…';
            await checkStream(item.streamUrl, pending.signal);
            try { save([...custom(), item]); }
            catch { throw Error('Cannot save to local storage.'); }
            catalog.push(item);
            refresh();
            draw();
            form.reset();
            status.textContent = item.name + ' added to Radio.';
        } catch (error) {
            status.textContent = error.message;
        } finally {
            pending = null;
            submit.disabled = name.disabled = url.disabled = false;
            byId('stopCheck').hidden = true;
        }
    };
}
