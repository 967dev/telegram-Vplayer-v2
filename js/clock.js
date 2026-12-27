// Each row encodes five lamps, most significant bit first.
const digits = [
    [14,17,17,17,17,17,14], [4,12,4,4,4,4,14], [14,17,1,2,4,8,31],
    [30,1,1,14,1,1,30], [2,6,10,18,31,2,2], [31,16,16,30,1,1,30],
    [14,16,16,30,17,17,14], [31,1,2,4,8,8,8], [14,17,17,14,17,17,14],
    [14,17,17,15,1,1,14]
];
const segments = ['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
const strokes = { a:'M1 .5H4', b:'M4.5 1V3', c:'M4.5 4V6', d:'M1 6.5H4',
    e:'M.5 4V6', f:'M.5 1V3', g:'M1 3.5H4' };
const calendar = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long', year:'numeric'});
const weekday = new Intl.DateTimeFormat('ru-RU', {weekday:'long'});
const pad = n => String(n).padStart(2, '0');

function digital(text, style) {
    const weight = {minimal:200, bold:800, classic:400}[style];
    if (weight) return `<span style="font-weight:${weight}">${text}</span>`;
    let x = 0, content = '';
    for (const char of text) {
        if (char === ':') {
            content += `<g class="clockAccent"><circle cx="${x+.5}" cy="2" r=".55"/><circle cx="${x+.5}" cy="5" r=".55"/></g>`;
            x += 2.5;
            continue;
        }
        if (style === 'digital') {
            const path = [...segments[char]].map(s => strokes[s]).join('');
            content += `<path transform="translate(${x})" d="${path}" fill="none" stroke="currentColor" stroke-width=".76"/>`;
        } else {
            digits[char].forEach((row, y) => {
                for (let i = 0; i < 5; i++) {
                    if (!(row & (16 >> i))) continue;
                    content += style === 'pixel'
                        ? `<rect x="${x+i}" y="${y}" width=".94" height=".94"/>`
                        : `<circle cx="${x+i+.5}" cy="${y+.5}" r=".41"/>`;
                }
            });
        }
        x += 6.5;
    }
    return `<svg viewBox="0 0 ${x-1.5} 7" fill="currentColor">${content}</svg>`;
}

const ticks = Array.from({length:60}, (_, i) => {
    const major = i % 5 === 0;
    return `<path transform="rotate(${i*6})" d="M0 -91v${major ? 10 : 4}"
        stroke="currentColor" opacity="${major ? 1 : .52}" stroke-width="${major ? 2.5 : 1}"/>`;
}).join('');

function analog(h, m, s, seconds) {
    return `<svg viewBox="-101 -101 202 202" stroke-linecap="round">
        <circle r="99" fill="#080914" fill-opacity=".72" stroke="#fff5"/>
        ${ticks}
        <g fill="currentColor" font-size="16" font-weight="600" text-anchor="middle" letter-spacing="0">
            <text y="-58">12</text><text x="65" y="6">3</text>
            <text y="70">6</text><text x="-65" y="6">9</text>
        </g>
        <g stroke="currentColor">
            <path transform="rotate(${30*h+m/2})" d="M0 5V-46" stroke-width="6"/>
            <path transform="rotate(${6*m+s/10})" d="M0 8V-76" stroke-width="3"/>
        </g>
        <g class="clockAccent">
            ${seconds ? `<path transform="rotate(${6*s})" d="M0 16V-85" stroke="currentColor" stroke-width="1.5"/>` : ''}
            <circle r="4"/><circle cy="-96" r="2"/>
        </g>
    </svg>`;
}

export function startClock(node, prefs) {
    let timer;
    function draw() {
        const now = new Date();
        const h = now.getHours(), m = now.getMinutes(), s = now.getSeconds();
        const dial = prefs.format === 'analog';
        const text = pad(prefs.hour12 ? h % 12 || 12 : h) + ':' + pad(m) + (prefs.seconds ? ':' + pad(s) : '');
        const suffix = prefs.hour12 && !dial ? (h < 12 ? 'AM' : 'PM') : '';
        const date = prefs.format === 'date' ? weekday.format(now) + ' · ' + calendar.format(now) : '';
        node.classList.toggle('dial', dial);
        node.classList.toggle('longTime', prefs.seconds);
        node.style.setProperty('--scale', prefs.size);
        node.style.opacity = prefs.opacity / 100;
        node.style.color = prefs.accent ? 'var(--clockTint)' : 'white';
        node.dateTime = now.toISOString();
        node.setAttribute('aria-label', [text, suffix, date].join(' ').trim());
        node.innerHTML = `<span class="clockFace">${dial ? analog(h,m,s,prefs.seconds) : digital(text,prefs.face)}
            ${suffix ? `<small>${suffix}</small>` : ''}</span>${date ? `<span class="clockDate">${date}</span>` : ''}`;
        const interval = prefs.seconds ? 1000 : 60000;
        timer = setTimeout(draw, interval - Date.now() % interval);
    }
    draw();
    return () => clearTimeout(timer);
}
