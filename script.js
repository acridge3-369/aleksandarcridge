document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
        const id = anchor.getAttribute('href');
        if (!id || id === '#') return;
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
});

const ORDER = ['bldc', 'pulse', 'goggles', 'car', 'shelter', 'tread'];
const KICKERS = {
    bldc: 'BLDC · 3-phase · 4-pole',
    pulse: 'PPG scope · 5 V · 167 ms',
    goggles: 'OLED hud · wind · RFID',
    car: 'CNN · lane follow',
    shelter: 'TRECC · colour · deploy',
    tread: 'Sprocket · skirt · chain'
};
const LABELS = {
    bldc: 'Interactive brushless DC motor. Drag the rotor to spin it.',
    pulse: 'Heartbeat scope. Drag the trace to scrub, or change the rate and trigger.',
    goggles: 'Firefighting goggle HUD. Drag the lens to look around.',
    car: 'Lane-following car. Drag it off the lane and it steers back.',
    shelter: 'TRECC shelter. Drag to orbit, then change colour or stow it.',
    tread: 'Tank tread and sprocket. Drag the track or change its speed.'
};

let stageMount = null;
let current = 'pulse';

function selectProject(id, focus) {
    if (ORDER.indexOf(id) === -1) return;
    current = id;
    document.querySelectorAll('[data-toolbar]').forEach(function (el) {
        el.hidden = el.dataset.toolbar !== id;
    });
    document.querySelectorAll('[data-panel]').forEach(function (el) {
        el.hidden = el.dataset.panel !== id;
    });
    document.querySelectorAll('[data-pick]').forEach(function (el) {
        const on = el.dataset.pick === id;
        el.setAttribute('aria-selected', on ? 'true' : 'false');
        el.tabIndex = on ? 0 : -1;
        if (on && focus) el.focus();
    });
    const kicker = document.getElementById('stage-kicker');
    if (kicker) kicker.textContent = KICKERS[id];
    const canvas = document.getElementById('stage-canvas');
    if (canvas) canvas.setAttribute('aria-label', LABELS[id]);
    if (stageMount) stageMount.destroy();
    const toolbar = document.querySelector('[data-toolbar="' + id + '"]');
    stageMount = window.Viz.mount(canvas, id, { interactive: true, toolbar: toolbar });
}

const picker = document.querySelector('.picker');
if (picker) {
    picker.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-pick]');
        if (btn) selectProject(btn.dataset.pick);
    });
    picker.addEventListener('keydown', function (e) {
        const i = ORDER.indexOf(current);
        let next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % ORDER.length;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + ORDER.length) % ORDER.length;
        if (e.key === 'Home') next = 0;
        if (e.key === 'End') next = ORDER.length - 1;
        if (next == null) return;
        e.preventDefault();
        selectProject(ORDER[next], true);
    });
}

window.Viz.mount(document.getElementById('hero-canvas'), 'bldc', {
    interactive: true,
    toolbar: document.getElementById('hero-toolbar')
});

document.querySelectorAll('canvas[data-mini]').forEach(function (canvas) {
    window.Viz.mount(canvas, canvas.dataset.mini, { preview: true });
});

selectProject('pulse');
