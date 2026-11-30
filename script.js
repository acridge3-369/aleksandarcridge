const deck = document.getElementById('deck');
const cards = deck ? [...deck.querySelectorAll('.deck-card')] : [];
const count = document.getElementById('project-count');
const name = document.getElementById('project-name');
const prev = document.getElementById('project-prev');
const next = document.getElementById('project-next');
let index = 0;
let wheelLock = 0;
let scrollingTo = null;
const pointer = new WeakMap();

function paint() {
    if (count) count.textContent = `${index + 1} / ${cards.length}`;
    if (name) name.textContent = cards[index]?.querySelector('h2')?.textContent || '';
    if (prev) prev.disabled = index === 0;
    if (next) next.disabled = index === cards.length - 1;
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const glideMs = 1320;
let glideFrame = 0;

function settle(card) {
    cards.forEach((item) => item.classList.toggle('is-settled', item === card));
}

function go(nextIndex) {
    if (!cards.length) return;
    cards[index]?.classList.remove('is-current');
    index = Math.max(0, Math.min(cards.length - 1, nextIndex));
    scrollingTo = index;
    cards[index]?.classList.add('is-current');
    const left = cards[index].offsetLeft;
    paint();
    if (reducedMotion || Math.abs(left - deck.scrollLeft) < 1) {
        deck.scrollLeft = left;
        scrollingTo = null;
        settle(cards[index]);
        return;
    }
    const start = deck.scrollLeft;
    const change = left - start;
    const began = performance.now();
    cancelAnimationFrame(glideFrame);
    deck.classList.add('is-gliding');
    cards.forEach((item) => item.classList.remove('is-settled'));
    function step(now) {
        const t = Math.min(1, (now - began) / glideMs);
        const eased = -(Math.cos(Math.PI * t) - 1) / 2;
        deck.scrollLeft = start + change * eased;
        if (t < 1) glideFrame = requestAnimationFrame(step);
        else {
            deck.scrollLeft = left;
            deck.classList.remove('is-gliding');
            scrollingTo = null;
            settle(cards[index]);
        }
    }
    glideFrame = requestAnimationFrame(step);
}

if (deck && cards.length) {
    prev?.addEventListener('click', () => go(index - 1));
    next?.addEventListener('click', () => go(index + 1));

    const followed = cards.map(() => ({ shift: 0, ax: 0, ay: 0 }));
    function follow() {
        const width = deck.clientWidth || 1;
        cards.forEach((card, i) => {
            const shift = (card.offsetLeft - deck.scrollLeft) / width;
            const aim = pointer.get(card) || { x: 0, y: 0 };
            const state = followed[i];
            state.shift = shift;
            const tilt = reducedMotion ? 1 : 0.16;
            state.ax += (aim.x - state.ax) * tilt;
            state.ay += (aim.y - state.ay) * tilt;
            const amount = Math.min(Math.abs(state.shift), 1);
            const visual = card.querySelector('.deck-visual');
            const copy = card.querySelector('.deck-copy');
            if (visual) {
                visual.style.setProperty('--mx', `${(50 + state.ax * 46).toFixed(1)}%`);
                visual.style.setProperty('--my', `${(42 + state.ay * 40).toFixed(1)}%`);
                visual.style.opacity = (1 - amount * 0.16).toFixed(3);
                if (visual.hasAttribute('data-flip')) {
                    visual.style.transform = `translate3d(${(state.shift * -16).toFixed(1)}px, 0, 0)`;
                } else {
                    visual.style.transform = `translate3d(${(state.shift * -20).toFixed(1)}px, 0, 0) rotateY(${(state.shift * -2.6 + state.ax * 3).toFixed(2)}deg) rotateX(${(state.ay * -2.2).toFixed(2)}deg)`;
                }
            }
            if (copy) {
                copy.style.opacity = (1 - amount * 0.34).toFixed(3);
                copy.style.transform = `translate3d(${(state.shift * 14).toFixed(1)}px, 0, 0)`;
            }
        });
        requestAnimationFrame(follow);
    }
    follow();

    deck.addEventListener('scroll', () => {
        const width = cards[0].getBoundingClientRect().width || 1;
        const nearest = Math.round(deck.scrollLeft / width);
        if (scrollingTo !== null) {
            if (nearest === scrollingTo) scrollingTo = null;
        } else if (nearest !== index && nearest >= 0 && nearest < cards.length) {
            cards[index]?.classList.remove('is-current');
            index = nearest;
            cards[index]?.classList.add('is-current');
            paint();
        }
    }, { passive: true });

    cards[0]?.classList.add('is-current');
    settle(cards[0]);
    cards.forEach((card) => {
        card.addEventListener('pointermove', (event) => {
            const rect = card.getBoundingClientRect();
            pointer.set(card, {
                x: (event.clientX - rect.left) / rect.width * 2 - 1,
                y: (event.clientY - rect.top) / rect.height * 2 - 1
            });
        });
        card.addEventListener('pointerleave', () => {
            pointer.set(card, { x: 0, y: 0 });
        });
    });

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
            wheelLock = now + glideMs + 80;
            go(index + 1);
        } else if (event.deltaY < -12 && index > 0) {
            event.preventDefault();
            wheelLock = now + glideMs + 80;
            go(index - 1);
        }
    }, { passive: false });

    paint();
}

document.querySelectorAll('[data-flip]').forEach((visual) => {
    const cue = visual.querySelector('.visual-cue');
    function setOpen(open) {
        visual.classList.toggle('is-open', open);
        if (cue) cue.textContent = open ? 'Model' : 'Photo';
    }
    let start = null;
    visual.addEventListener('pointerdown', (event) => {
        if (event.target.closest('.visual-cue')) return;
        start = { x: event.clientX, y: event.clientY };
    });
    visual.addEventListener('pointerup', (event) => {
        if (!start || event.target.closest('.visual-cue')) return;
        const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
        start = null;
        if (moved > 8) return;
        setOpen(!visual.classList.contains('is-open'));
    });
    cue?.addEventListener('click', (event) => {
        event.stopPropagation();
        setOpen(!visual.classList.contains('is-open'));
    });
});
