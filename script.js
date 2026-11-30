const deck = document.getElementById('deck');
const cards = deck ? [...deck.querySelectorAll('.deck-card')] : [];
const count = document.getElementById('project-count');
const name = document.getElementById('project-name');
const prev = document.getElementById('project-prev');
const next = document.getElementById('project-next');
let index = 0;
let wheelLock = 0;
let scrollingTo = null;

function paint() {
    if (count) count.textContent = `${index + 1} / ${cards.length}`;
    if (name) name.textContent = cards[index]?.querySelector('h2')?.textContent || '';
    if (prev) prev.disabled = index === 0;
    if (next) next.disabled = index === cards.length - 1;
}

function go(nextIndex) {
    if (!cards.length) return;
    cards[index]?.classList.remove('is-current');
    index = Math.max(0, Math.min(cards.length - 1, nextIndex));
    scrollingTo = index;
    cards[index]?.classList.add('is-current');
    deck.scrollLeft = cards[index].offsetLeft;
    scrollingTo = null;
    paint();
}

if (deck && cards.length) {
    prev?.addEventListener('click', () => go(index - 1));
    next?.addEventListener('click', () => go(index + 1));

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
            wheelLock = now + 420;
            go(index + 1);
        } else if (event.deltaY < -12 && index > 0) {
            event.preventDefault();
            wheelLock = now + 420;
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
