document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
        const id = anchor.getAttribute('href');
        const target = id && document.querySelector(id);
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
});

const scroller = document.getElementById('project-scroller');
const slides = scroller ? [...scroller.querySelectorAll('.project-slide')] : [];
const count = document.getElementById('project-count');
const prev = document.getElementById('project-prev');
const next = document.getElementById('project-next');
let index = 0;

function paint() {
    if (count) count.textContent = `${index + 1} / ${slides.length}`;
    if (prev) prev.disabled = index === 0;
    if (next) next.disabled = index === slides.length - 1;
    document.querySelectorAll('.project-jump').forEach((button, i) => {
        button.setAttribute('aria-current', i === index ? 'true' : 'false');
    });
}

function go(nextIndex) {
    if (!slides.length) return;
    index = Math.max(0, Math.min(slides.length - 1, nextIndex));
    const slide = slides[index];
    scroller.scrollTo({ left: slide.offsetLeft, behavior: 'smooth' });
    paint();
}

if (scroller && slides.length) {
    prev?.addEventListener('click', () => go(index - 1));
    next?.addEventListener('click', () => go(index + 1));
    document.querySelectorAll('.project-jump').forEach((button) => {
        button.addEventListener('click', () => go(Number(button.dataset.index)));
    });

    scroller.addEventListener('scroll', () => {
        const width = slides[0].getBoundingClientRect().width || 1;
        const nearest = Math.round(scroller.scrollLeft / width);
        if (nearest !== index && nearest >= 0 && nearest < slides.length) {
            index = nearest;
            paint();
        }
    }, { passive: true });

    scroller.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') {
            event.preventDefault();
            go(index + 1);
        }
        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            go(index - 1);
        }
    });

    paint();
}
