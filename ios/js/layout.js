const $ = s => document.querySelector(s);
const body = document.body;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const key = mode => '967.layout.' + mode;
const groups = {
    player: { Player:'#player', Track:'#currentTrackArt', Radio:'#radioContainer', Spectrum:'#visualizerCanvas' },
    ambient: { Clock:'#ambientTime .clockFace', Date:'#ambientTime .clockDate',
        Title:'#ambientInfo strong', Artist:'#ambientInfo p', Spectrum:'#visualizerCanvas' }
};
const saved = {};
let edit, drag, frame;
const mode = () => body.classList.contains('immersive') ? 'ambient' : 'player';
const stage = document.createElement('div');
stage.id = 'layoutStage';
stage.hidden = true;
stage.innerHTML = `
<div id="layoutHandles"></div>
<div id="layoutBar">
 <div><select aria-label="Element"></select><input aria-label="Size" type="range" min="45" max="160" step="5">
 <button data-act="hide"></button><button data-act="lock"></button></div>
 <div><button data-act="dock" title="Move toolbar">↕</button><button data-act="reset">Reset</button>
 <button data-act="preview">Preview</button><button data-act="cancel">Cancel</button><button data-act="save">Save</button></div>
 <output role="status"></output>
</div>`;
const get = s => stage.querySelector(s);
const select = get('select'), size = get('input');
const action = a => get('[data-act="'+a+'"]');
const handles = get('#layoutHandles');
const box = (x,y,w,h) => ({x,y,w,h});
function redraw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
}
function render() {
    const m = mode(), config = edit?.draft || saved[m] || {};
    const W = innerWidth, H = innerHeight;
    const visible = [];
    body.classList.toggle('freeLayout', m==='player' && Object.values(config).some(v=>v.x!=null || v.scale));
    for (const [name, selector] of Object.entries(groups[m])) {
        let el = $(selector);
        if (!el) continue;
        if (name === 'Track') el = el.parentElement;
        const item = config[name] || {};
        const hidden = !!item.hidden;
        const handle = get('[data-part="'+name+'"]');
        if (handle) handle.hidden = true;
        el.style.translate = '';
        el.style.scale = '';
        el.style.visibility = hidden ? 'hidden' : '';
        if (name === 'Player') el.classList.toggle('placed', item.x != null || config.Track?.x != null || !!item.scale);
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        visible.push(name);
        if (hidden) continue;
        let b = box(r.x+r.width/2, r.y+r.height/2, r.width, r.height);
        if (name === 'Radio') b = box(b.x,r.y+Math.min(360, Math.max(70, (H - 75) * .5)),r.width*.85,Math.min(300,H*.4));
        if (name === 'Spectrum') {
            const bottom = $('#player').classList.contains('collapsed') ? 70 : 160;
            b = box(b.x,b.y+(m==='ambient'?0:(140-bottom)/2),Math.min(r.width*.8,460),64);
        }
        let scale = item.scale || 1;
        if (item.x != null || item.scale) scale = Math.min(scale,W/b.w,H/b.h);
        if (scale !== 1) el.style.scale = scale;
        b.y += (b.y-r.y-r.height/2)*(scale-1);
        const w = b.w*scale, h = b.h*scale;
        let x = b.x, y = b.y;
        if (item.x != null || item.scale) {
            x = clamp((item.x ?? b.x/W)*W,w/2,W-w/2);
            y = clamp((item.y ?? b.y/H)*H,h/2,H-h/2);
            const parentScale = name==='Track' ? parseFloat(getComputedStyle($('#player')).scale) || 1 : 1;
            el.style.translate = (x-b.x)/parentScale+'px '+(y-b.y)/parentScale+'px';
        }
        if (!handle) continue;
        handle.hidden = false;
        handle.classList.toggle('chosen',name===edit.selected);
        handle.classList.toggle('locked',!!item.locked);
        Object.assign(handle.style,{left:x+'px',top:y+'px',width:w+'px',height:Math.max(32,h)+'px'});
    }
    if (!edit) return;
    if (!visible.includes(edit.selected)) edit.selected = visible[0];
    if (select.length !== visible.length || visible.some((n,i)=>select.options[i]?.value!==n))
        select.replaceChildren(...visible.map(n=>new Option(n,n)));
    select.value = edit.selected;
    const item = config[edit.selected] || {};
    size.value = (item.scale || 1)*100;
    size.disabled = action('hide').disabled = !!item.locked;
    action('hide').textContent = item.hidden ? 'Show' : 'Hide';
    action('lock').textContent = item.locked ? 'Unlock' : 'Lock';
}
function current() { return edit.draft[edit.selected] ||= {}; }
select.onchange = () => { edit.selected = select.value; render(); };
size.oninput = () => { current().scale = size.value/100; redraw(); };
action('hide').onclick = () => { current().hidden = !current().hidden; render(); };
action('lock').onclick = () => { current().locked = !current().locked; render(); };
action('reset').onclick = () => { edit.draft = {}; render(); };
action('dock').onclick = () => stage.classList.toggle('below');
action('preview').onclick = () => {
    const on = stage.classList.toggle('previewing');
    action('preview').textContent = on ? 'Edit' : 'Preview';
};
handles.onpointerdown = e => {
    const part = e.target.dataset.part;
    if (!part || drag || e.button !== 0) return;
    const rect = e.target.getBoundingClientRect();
    edit.selected = part;
    render();
    if (current().locked) return;
    handles.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,dx:rect.x+rect.width/2-e.clientX,dy:rect.y+rect.height/2-e.clientY};
};
handles.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    const snap = (v,max) => Math.abs(v-max/2)<9 ? .5 : clamp(Math.round(v/4)*4/max,0,1);
    const x = snap(e.clientX+drag.dx,innerWidth), y = snap(e.clientY+drag.dy,innerHeight);
    Object.assign(current(),{x,y});
    stage.classList.toggle('guideX',x===.5);
    stage.classList.toggle('guideY',y===.5);
    redraw();
};
handles.onlostpointercapture = () => {
    drag = null;
    stage.classList.remove('guideX','guideY');
};
function begin(m,toggle) {
    const player = $('#player');
    document.querySelectorAll('body > :is(#app,#ambient)').forEach(el=>el.inert = true);
    edit = {m,toggle,draft:structuredClone(saved[m]),selected:m==='ambient'?'Clock':'Player',
        collapsed:player.classList.contains('collapsed')};
    $('#settings').close();
    body.classList.add('arranging');
    if (m==='ambient') toggle(true);
    else player.classList.remove('collapsed');
    stage.hidden = false;
    stage.className = $('#audioPlayer').paused ? '' : 'playing';
    get('output').textContent = '';
    action('preview').textContent = 'Preview';
    for (const name of Object.keys(groups[m])) {
        const part = document.createElement('div');
        part.dataset.part = name;
        handles.append(part);
    }
    render();
    select.focus({preventScroll:true});
}
function finish(save) {
    const {m,draft,toggle,collapsed} = edit;
    if (save) {
        try { localStorage.setItem('967-ios:' + key(m), JSON.stringify(draft)); }
        catch { get('output').textContent = 'Storage unavailable'; return; }
        saved[m] = draft;
    }
    drag = edit = null;
    document.querySelectorAll('body > :is(#app,#ambient)').forEach(el=>el.inert = false);
    stage.hidden = true;
    handles.replaceChildren();
    if (m==='ambient') toggle(true);
    else $('#player').classList.toggle('collapsed',collapsed && !(save && (draft.Player || draft.Track)));
    body.classList.remove('arranging');
    render();
    $('#settings').showModal();
}
action('save').onclick = () => finish(true);
action('cancel').onclick = () => finish(false);
export function initLayout(toggle) {
    body.append(stage);
    const audio = $('#audioPlayer');
    const sync = () => stage.classList.toggle('playing', !audio.paused);
    audio.addEventListener('play',sync);
    audio.addEventListener('pause',sync);
    for (const m of toggle ? ['player','ambient'] : ['player']) {
        let value;
        try { value = JSON.parse(localStorage.getItem('967-ios:' + key(m))); } catch {}
        saved[m] = value && typeof value==='object' ? value : {};
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'arrangeButton';
        button.textContent = '✥  Edit layout';
        button.onclick = () => begin(m,toggle);
        $(m==='player'?'#appearance .themeToggle':'#desktopOptions .themeToggle').before(button);
    }
    window.addEventListener('keydown',e=>{
        if (!edit) return;
        if (e.key==='Escape') { e.preventDefault(); finish(false); }
    });
    if (saved.player.Player?.x != null || saved.player.Track?.x != null) $('#player').classList.remove('collapsed');
    window.addEventListener('resize',redraw);
    new MutationObserver(render).observe($('#ambient'),{subtree:true,childList:true});
    const observer = new ResizeObserver(redraw);
    for (const s of ['#player','#ambientTime','#ambientInfo']) observer.observe($(s));
    redraw();
}
