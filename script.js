const deck = document.getElementById('deck');
const cards = deck ? [...deck.querySelectorAll('.deck-card')] : [];
const count = document.getElementById('project-count');
const name = document.getElementById('project-name');
const prev = document.getElementById('project-prev');
const next = document.getElementById('project-next');
let index = 0;
let wheelLock = 0;
let scrollingTo = null;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const slideMs = 420;
let slideFrame = 0;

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
    const left = cards[index].offsetLeft;
    paint();
    const start = deck.scrollLeft;
    const change = left - start;
    if (reducedMotion || Math.abs(change) < 1) {
        deck.scrollLeft = left;
        scrollingTo = null;
        deck.classList.remove('is-sliding');
        return;
    }
    const began = performance.now();
    cancelAnimationFrame(slideFrame);
    deck.classList.add('is-sliding');
    function step(now) {
        const t = Math.min(1, (now - began) / slideMs);
        const eased = 1 - Math.pow(1 - t, 3);
        deck.scrollLeft = start + change * eased;
        if (t < 1) slideFrame = requestAnimationFrame(step);
        else {
            deck.scrollLeft = left;
            deck.classList.remove('is-sliding');
            scrollingTo = null;
        }
    }
    slideFrame = requestAnimationFrame(step);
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
            wheelLock = now + slideMs + 40;
            go(index + 1);
        } else if (event.deltaY < -12 && index > 0) {
            event.preventDefault();
            wheelLock = now + slideMs + 40;
            go(index - 1);
        }
    }, { passive: false });

    paint();
}
