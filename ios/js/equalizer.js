const bands = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const presets = {
    Flat: bands.map(() => 0),
    'Bass Boost': [6, 5, 3, 1, 0, 0, 0, 0, 0, 0],
    Electronic: [4, 3, 1, 0, -2, 0, 1, 3, 4, 2],
    Rock: [3, 3, 2, 0, -1, 1, 3, 3, 2, 1],
    Vocal: [-4, -3, -2, 0, 1, 3, 4, 2, 0, -1]
};
const key = '967.eq.v1';
let custom = [...presets.Flat];
let selected = 'Flat';
try {
    const saved = JSON.parse(localStorage.getItem('967-ios:' + key));
    if (saved?.custom?.length === bands.length && Array.isArray(saved.custom)
        && saved.custom.every(v => Number.isInteger(v) && Math.abs(v) <= 12)) {
        custom = saved.custom;
        if (saved.selected === 'Custom' || Object.hasOwn(presets, saved.selected)) selected = saved.selected;
    }
} catch { /* Use flat settings when storage is unavailable or malformed. */ }

const values = () => selected === 'Custom' ? custom : presets[selected];
let filters = [];
let trim;

export function connectEqualizer(context, source, destination) {
    trim = context.createGain();
    let tail = source.connect(trim);
    filters = bands.map(frequency => {
        const filter = context.createBiquadFilter();
        filter.type = 'peaking';
        filter.frequency.value = Math.min(frequency, context.sampleRate * 0.49);
        filter.Q.value = Math.SQRT2;
        tail = tail.connect(filter);
        return filter;
    });
    tail.connect(destination);
    apply(true);
}

function apply(initial = false) {
    if (!trim) return;
    const gains = values();
    function adjust(param, value) {
        if (initial) param.value = value;
        else param.setTargetAtTime(value, trim.context.currentTime, 0.015);
    }
    // Leave headroom for positive boosts.
    adjust(trim.gain, 10 ** (-Math.max(0, ...gains) / 20));
    filters.forEach((filter, i) => adjust(filter.gain, gains[i]));
}

export function initEqualizer() {
    const dialog = document.querySelector('#eqPanel');
    const select = dialog.querySelector('select');
    for (const name of [...Object.keys(presets), 'Custom']) select.add(new Option(name, name));
    const controls = bands.map((hz, i) => {
        const row = document.createElement('label');
        row.innerHTML = `<output></output>
            <input type="range" min="-12" max="12" aria-orientation="vertical" aria-label="${hz} Hz">
            <span>${hz >= 1000 ? hz / 1000 + 'k' : hz}</span>`;
        dialog.querySelector('#eqBands').append(row);
        const input = row.querySelector('input');
        input.oninput = () => {
            custom = [...values()];
            custom[i] = input.valueAsNumber;
            selected = 'Custom';
            update();
        };
        return { input, output: row.querySelector('output') };
    });
    function update() {
        select.value = selected;
        controls.forEach(({input, output}, i) => {
            const gain = values()[i];
            input.value = gain;
            input.style.setProperty('--level', ((gain + 12) / 24 * 100) + '%');
            input.setAttribute('aria-valuetext', gain + ' dB');
            output.value = (gain > 0 ? '+' : '') + gain;
        });
        apply();
        try { localStorage.setItem('967-ios:' + key, JSON.stringify({selected, custom})); }
        catch { /* Keep session settings. */ }
    }
    select.onchange = () => {
        selected = select.value;
        update();
    };
    document.querySelector('#openEq').onclick = () => dialog.showModal();
    update();
}
