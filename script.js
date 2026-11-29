const deck = document.getElementById('deck');
const cards = deck ? [...deck.querySelectorAll('.deck-card')] : [];
const count = document.getElementById('project-count');
const prev = document.getElementById('project-prev');
const next = document.getElementById('project-next');
let index = 0;
let wheelLock = 0;
let scrollingTo = null;
const pointer = new WeakMap();

function paint() {
    if (count) count.textContent = `${index + 1} / ${cards.length}`;
    if (prev) prev.disabled = index === 0;
    if (next) next.disabled = index === cards.length - 1;
}

function go(nextIndex) {
    if (!cards.length) return;
    cards[index]?.classList.remove('is-current');
    index = Math.max(0, Math.min(cards.length - 1, nextIndex));
    scrollingTo = index;
    cards[index]?.classList.add('is-current');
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
            const aim = pointer.get(card) || { x: 0, y: 0 };
            if (visual) {
                visual.style.setProperty('--mx', `${(50 + aim.x * 46).toFixed(1)}%`);
                visual.style.setProperty('--my', `${(42 + aim.y * 40).toFixed(1)}%`);
                visual.style.transform = `translate3d(${(shift * -96).toFixed(1)}px, ${(amount * 22).toFixed(1)}px, 0) rotateY(${(shift * -16 + aim.x * 7).toFixed(2)}deg) rotateX(${(aim.y * -6).toFixed(2)}deg) scale(${(1 - amount * 0.12).toFixed(3)})`;
            }
            if (copy) {
                copy.style.opacity = (1 - amount * 0.45).toFixed(3);
                copy.style.transform = `translate3d(${(shift * 64 + aim.x * -12).toFixed(1)}px, ${(aim.y * 8).toFixed(1)}px, 0)`;
            }
        });
    }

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
        depth();
    }, { passive: true });

    cards[0]?.classList.add('is-current');
    cards.forEach((card) => {
        card.addEventListener('pointermove', (event) => {
            const rect = card.getBoundingClientRect();
            pointer.set(card, {
                x: (event.clientX - rect.left) / rect.width * 2 - 1,
                y: (event.clientY - rect.top) / rect.height * 2 - 1
            });
            depth();
        });
        card.addEventListener('pointerleave', () => {
            pointer.set(card, { x: 0, y: 0 });
            depth();
        });
    });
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
