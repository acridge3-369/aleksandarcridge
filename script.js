const deck = document.getElementById('deck');
const cards = deck ? [...deck.querySelectorAll('.deck-card')] : [];
const count = document.getElementById('project-count');
const prev = document.getElementById('project-prev');
const next = document.getElementById('project-next');
let index = 0;
let wheelLock = 0;

function paint() {
    if (count) count.textContent = `${index + 1} / ${cards.length}`;
    if (prev) prev.disabled = index === 0;
    if (next) next.disabled = index === cards.length - 1;
}

function go(nextIndex) {
    if (!cards.length) return;
    index = Math.max(0, Math.min(cards.length - 1, nextIndex));
    deck.scrollTo({ left: cards[index].offsetLeft, behavior: 'smooth' });
    paint();
}

if (deck && cards.length) {
    prev?.addEventListener('click', () => go(index - 1));
    next?.addEventListener('click', () => go(index + 1));

    function depth() {
        const width = deck.clientWidth || 1;
        cards.forEach((card) => {
            const shift = (card.offsetLeft - deck.scrollLeft) / width;
            const amount = Math.min(Math.abs(shift), 1);
            const visual = card.querySelector('.deck-visual');
            const copy = card.querySelector('.deck-copy');
            if (visual) {
                visual.style.transform = `translate3d(${(shift * -72).toFixed(1)}px, 0, 0) rotateY(${(shift * -7).toFixed(2)}deg) scale(${(1 - amount * 0.08).toFixed(3)})`;
            }
            if (copy) {
                copy.style.opacity = (1 - amount * 0.4).toFixed(3);
                copy.style.transform = `translate3d(${(shift * 42).toFixed(1)}px, 0, 0)`;
            }
        });
    }

    deck.addEventListener('scroll', () => {
        const width = cards[0].getBoundingClientRect().width || 1;
        const nearest = Math.round(deck.scrollLeft / width);
        if (nearest !== index && nearest >= 0 && nearest < cards.length) {
            index = nearest;
            paint();
        }
        depth();
    }, { passive: true });

    depth();

    window.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') {
            event.preventDefault();
            go(index + 1);
        }
        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            go(index - 1);
        }
    });

    deck.addEventListener('wheel', (event) => {
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        const now = performance.now();
        if (now < wheelLock) {
            if ((event.deltaY > 0 && index < cards.length - 1) || (event.deltaY < 0 && index > 0)) {
                event.preventDefault();
            }
            return;
        }
        if (event.deltaY > 12 && index < cards.length - 1) {
            event.preventDefault();
            wheelLock = now + 680;
            go(index + 1);
        } else if (event.deltaY < -12 && index > 0) {
            event.preventDefault();
            wheelLock = now + 680;
            go(index - 1);
        }
    }, { passive: false });

    paint();
}

document.querySelectorAll('[data-flip]').forEach((visual) => {
    const cue = visual.querySelector('.visual-cue');
    let start = null;
    visual.addEventListener('pointerdown', (event) => {
        start = { x: event.clientX, y: event.clientY };
    });
    visual.addEventListener('pointerup', (event) => {
        if (!start) return;
        const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
        start = null;
        if (moved > 8) return;
        const open = visual.classList.toggle('is-open');
        if (cue) cue.textContent = open ? 'Visual' : 'Photo';
    });
});

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function mountSketch(canvas) {
    const kind = canvas.dataset.sketch;
    const ctx = canvas.getContext('2d');
    let running = true;

    function size() {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (!width || !height) return null;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { width, height };
    }

    function frame(now) {
        if (!running) return;
        requestAnimationFrame(frame);
        const box = size();
        if (!box) return;
        const t = reducedMotion ? 0 : now / 1000;
        ctx.clearRect(0, 0, box.width, box.height);
        ctx.fillStyle = '#f4f6f8';
        ctx.fillRect(0, 0, box.width, box.height);
        if (kind === 'pulse') drawPulse(ctx, box.width, box.height, t);
        if (kind === 'goggles') drawGoggles(ctx, box.width, box.height, t);
        if (kind === 'car') drawCar(ctx, box.width, box.height, t);
        if (kind === 'tank') drawTank(ctx, box.width, box.height, t);
    }

    requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) running = false;
        else if (!running) {
            running = true;
            requestAnimationFrame(frame);
        }
    });
}

function beat(phase) {
    let y = 0;
    if (phase > 0.12 && phase < 0.2) y = -((phase - 0.12) / 0.08) * 0.85;
    else if (phase >= 0.2 && phase < 0.32) y = -0.85 + ((phase - 0.2) / 0.12) * 1.35;
    else if (phase >= 0.32 && phase < 0.46) y = 0.5 * (1 - (phase - 0.32) / 0.14);
    return y;
}

function drawPulse(ctx, w, h, t) {
    const left = 36;
    const right = w - 36;
    const mid = h * 0.52;
    ctx.strokeStyle = '#e1e7ec';
    ctx.lineWidth = 1;
    for (let y = 28; y < h - 20; y += 28) {
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
    }
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 2.75;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    let dot = null;
    for (let x = left; x <= right; x += 2) {
        const u = (x - left) / (right - left);
        const py = mid + beat((u * 3 + t * 0.45) % 1) * h * 0.26;
        if (x === left) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
        if (Math.abs(u - 0.62) < 0.01) dot = { x, y: py };
    }
    ctx.stroke();
    if (dot) {
        ctx.fillStyle = '#0f766e';
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, 5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.fillStyle = '#5c6b7a';
    ctx.font = '600 13px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('PPG   180 BPM', left, 32);
}

function drawGoggles(ctx, w, h, t) {
    const cx = w * 0.5;
    const cy = h * 0.46;
    const rw = Math.min(w * 0.2, h * 0.28);
    const rh = rw * 0.78;
    const gap = rw * 0.22;
    const left = cx - (rw + gap);
    const right = cx + (rw + gap);
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(left - rw * 0.15, cy - rh * 0.82);
    ctx.quadraticCurveTo(left - rw * 0.9, cy - rh * 1.55, left - rw * 1.15, cy);
    ctx.moveTo(right + rw * 0.15, cy - rh * 0.82);
    ctx.quadraticCurveTo(right + rw * 0.9, cy - rh * 1.55, right + rw * 1.15, cy);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (const x of [left, right]) {
        ctx.beginPath();
        ctx.ellipse(x, cy, rw, rh, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#f4f6f8';
        ctx.fill();
        ctx.fillStyle = 'rgba(194, 65, 12, 0.1)';
        ctx.fill();
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(left + rw - 2, cy);
    ctx.lineTo(right - rw + 2, cy);
    ctx.stroke();
    ctx.save();
    ctx.translate(cx - (rw + gap), cy);
    ctx.rotate(t * 0.6);
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, rh * 0.55, 0, Math.PI * 2);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -rh * 0.55);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#141a21';
    ctx.font = '600 15px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('12 m/s', cx + rw + gap, cy - 6);
    ctx.fillStyle = '#5c6b7a';
    ctx.font = '13px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText('24°C', cx + rw + gap, cy + 16);
}

function drawCar(ctx, w, h, t) {
    const top = h * 0.16;
    const bottom = h * 0.84;
    ctx.fillStyle = '#e7edf1';
    ctx.beginPath();
    ctx.moveTo(w * 0.34, top);
    ctx.lineTo(w * 0.66, top);
    ctx.lineTo(w * 0.9, bottom);
    ctx.lineTo(w * 0.1, bottom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 16]);
    ctx.lineDashOffset = -((t * 80) % 34);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, top + 8);
    ctx.lineTo(w * 0.5, bottom - 8);
    ctx.stroke();
    ctx.setLineDash([]);
    const y = top + (bottom - top) * (0.55 + Math.sin(t * 1.1) * 0.04);
    const spread = (y - top) / (bottom - top);
    const x = w * 0.5 + Math.sin(t * 1.1) * (18 + spread * 36);
    const scale = 0.7 + spread * 0.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#141a21';
    ctx.fillRect(-16, -22, 32, 12);
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(-26, -12, 52, 22);
    ctx.fillStyle = '#141a21';
    ctx.fillRect(-22, 8, 10, 8);
    ctx.fillRect(12, 8, 10, 8);
    ctx.restore();
}

function drawTank(ctx, w, h, t) {
    const cx = w * 0.5;
    const cy = h * 0.56;
    const hw = Math.min(w * 0.34, 240);
    const hh = Math.min(h * 0.16, 70);
    const offset = (t * 46) % 22;
    ctx.fillStyle = '#141a21';
    for (const side of [-1, 1]) {
        const y = cy + side * (hh + 16);
        for (let x = cx - hw; x < cx + hw; x += 22) {
            ctx.fillRect(x + offset - 14, y - 8, 14, 16);
        }
    }
    ctx.fillStyle = '#d5dde3';
    ctx.fillRect(cx - hw, cy - hh, hw * 2, hh * 2);
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - hw, cy - hh, hw * 2, hh * 2);
    ctx.beginPath();
    ctx.arc(cx + hw * 0.15, cy, hh * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = '#eef2f5';
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#141a21';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + hw * 0.15, cy);
    ctx.lineTo(cx + hw + 54, cy - 10);
    ctx.stroke();
}

document.querySelectorAll('canvas[data-sketch]').forEach(mountSketch);
