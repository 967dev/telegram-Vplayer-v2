import { updateParticleColours } from './backgrounds.js';
const common = {
    dots: ['Particle dots', '#72cdd4'], links: ['Particle lines', '#43858f'],
    accent: ['Accent', '#7ce5ea'], wave: ['Spectrum', '#60cbd6'],
    text: ['Text', '#f4f8ff'], muted: ['Secondary text', '#b6bfce'],
    panel: ['Panels', '#11151d'], backdrop: ['Background', '#090c12']
};
const groups = {
    appearance: {...common, buttons: ['Button text', '#09151b'], favorite: ['Favorites', '#ff658e']},
    desktopOptions: {...common, clock: ['Clock', '#a4eaf3'], date: ['Date', '#d2f3ff']}
};
const rgb = hex => hex.slice(1).match(/../g).map(c => parseInt(c,16)).join(', ');

export function initThemes() {
    for (const [section, fields] of Object.entries(groups)) {
        const ambient = section === 'desktopOptions';
        const host = document.getElementById(section);
        const key = ambient ? '967.theme.ambient' : '967.theme.default';
        let saved;
        try { saved = JSON.parse(localStorage.getItem('967-ios:' + key)); } catch { saved = null; }
        const toggle = document.createElement('label');
        toggle.innerHTML = 'Colour theme <span>Default <input type="checkbox" role="switch"> Custom</span>';
        toggle.className = 'themeToggle';
        const enabled = toggle.querySelector('input');
        enabled.checked = saved?.custom === true;
        host.insertBefore(toggle, host.querySelector('label'));
        const editor = document.createElement('aside');
        editor.className = 'palette';
        editor.innerHTML = '<strong>' + (ambient ? 'Ambient' : 'Player') + ' colours</strong>';
        const inputs = {};
        for (const [id, [label, fallback]] of Object.entries(fields)) {
            const row = document.createElement('label');
            const input = document.createElement('input');
            input.type = 'color';
            input.value = /^#[0-9a-f]{6}$/i.test(saved?.[id]) ? saved[id] : fallback;
            inputs[id] = input;
            row.append(label, input);
            editor.append(row);
        }
        const reset = document.createElement('button');
        reset.textContent = 'Reset colours';
        editor.append(reset);
        host.append(editor);
        function apply(save) {
            editor.hidden = !enabled.checked;
            const data = { custom: enabled.checked };
            const prefix = ambient ? 'ambient' : 'normal';
            document.body.classList.toggle(prefix + '-custom', enabled.checked);
            for (const [id, input] of Object.entries(inputs)) {
                data[id] = input.value;
                document.body.style.setProperty('--' + prefix + '-' + id, rgb(input.value));
            }
            updateParticleColours();
            if (save) {
                try { localStorage.setItem('967-ios:' + key, JSON.stringify(data)); }
                catch { reset.textContent = 'Storage unavailable'; }
            }
        }
        enabled.onchange = editor.oninput = () => apply(true);
        reset.onclick = () => {
            for (const [id, input] of Object.entries(inputs)) input.value = fields[id][1];
            apply(true);
        };
        apply(false);
    }
}
