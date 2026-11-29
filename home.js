import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function rendererFor(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    return renderer;
}

function fit(renderer, camera) {
    const canvas = renderer.domElement;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return false;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    return true;
}

function play(canvas, draw) {
    let visible = false;
    const clock = new THREE.Clock();
    const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
    }, { threshold: 0.08 });
    observer.observe(canvas);
    function frame() {
        requestAnimationFrame(frame);
        if (!visible || document.hidden) return;
        draw(clock.getElapsedTime());
    }
    frame();
}

function mountDistribution(canvas) {
    const renderer = rendererFor(canvas);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe7eef3);
    scene.fog = new THREE.Fog(0xe7eef3, 14, 32);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const sun = new THREE.DirectionalLight(0xfff4e4, 2.2);
    sun.position.set(6, 10, 4);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xc5d4e8, 0.7);
    fill.position.set(-5, 3, -4);
    scene.add(fill);

    const steel = new THREE.MeshStandardMaterial({ color: 0x8e99a3, metalness: 0.72, roughness: 0.32 });
    const ceramic = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.45, metalness: 0.05 });
    const aluminum = new THREE.MeshStandardMaterial({ color: 0xb7c0c8, metalness: 0.85, roughness: 0.22 });
    const tank = new THREE.MeshStandardMaterial({ color: 0x3e4a46, metalness: 0.35, roughness: 0.55 });
    const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.6, roughness: 0.35 });
    const concrete = new THREE.MeshStandardMaterial({ color: 0xc5c8c2, roughness: 0.9 });

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0xd7e0d8, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    function tower() {
        const group = new THREE.Group();
        const height = 2.7;
        const base = 0.7;
        const crown = 0.16;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
            const from = new THREE.Vector3(sx * base, 0, sz * base);
            const to = new THREE.Vector3(sx * crown, height, sz * crown);
            const dir = new THREE.Vector3().subVectors(to, from);
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.038, dir.length(), 5), steel);
            leg.position.copy(from).add(to).multiplyScalar(0.5);
            leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
            group.add(leg);
        });
        [0.75, 1.5, 2.15].forEach((y) => {
            const width = base + (crown - base) * (y / height);
            [-width, width].forEach((z) => {
                const bar = new THREE.Mesh(new THREE.BoxGeometry(width * 2, 0.028, 0.028), steel);
                bar.position.set(0, y, z);
                group.add(bar);
            });
            [-width, width].forEach((x) => {
                const bar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, width * 2), steel);
                bar.position.set(x, y, 0);
                group.add(bar);
            });
        });
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 1.7), steel);
        arm.position.y = height + 0.04;
        group.add(arm);
        [-0.68, 0, 0.68].forEach((z) => {
            const insulator = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.16, 8), ceramic);
            insulator.position.set(0, height + 0.15, z);
            group.add(insulator);
        });
        return group;
    }

    const spots = [-4.4, -0.8, 2.8];
    spots.forEach((x) => {
        const piece = tower();
        piece.position.x = x;
        scene.add(piece);
    });

    function wire(a, b, sag) {
        const points = [];
        for (let i = 0; i <= 14; i += 1) {
            const t = i / 14;
            points.push(new THREE.Vector3(
                a.x + (b.x - a.x) * t,
                a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * sag,
                a.z + (b.z - a.z) * t
            ));
        }
        return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, 0.014, 5, false), aluminum);
    }

    const hang = 2.98;
    [-0.68, 0, 0.68].forEach((z) => {
        for (let i = 0; i < spots.length - 1; i += 1) {
            scene.add(wire(
                new THREE.Vector3(spots[i], hang, z),
                new THREE.Vector3(spots[i + 1], hang, z),
                0.42
            ));
        }
    });

    const transformer = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.25), concrete);
    pad.position.y = 0.04;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.82, 0.7), tank);
    body.position.y = 0.5;
    transformer.add(pad, body);
    for (let i = 0; i < 5; i += 1) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.6, 0.52), tank);
        fin.position.set(-0.58 - i * 0.04, 0.5, 0);
        transformer.add(fin);
    }
    [-0.28, 0, 0.28].forEach((x) => {
        const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 10), ceramic);
        bushing.position.set(x, 1.05, 0);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), copper);
        cap.position.set(x, 1.22, 0);
        transformer.add(bushing, cap);
    });
    transformer.position.set(5.5, 0, 0);
    scene.add(transformer);
    scene.add(wire(new THREE.Vector3(spots[2], hang, 0), new THREE.Vector3(5.5, 1.22, 0), 0.55));

    camera.position.set(1.1, 2.8, 11.5);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(1.1, 1.2, 0);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.rotateSpeed = 0.65;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.55;
    controls.minDistance = 6.5;
    controls.maxDistance = 18;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    play(canvas, () => {
        if (!fit(renderer, camera)) return;
        controls.update();
        renderer.render(scene, camera);
    });
}

function mountBridge(canvas) {
    const renderer = rendererFor(canvas);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f6f8);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const key = new THREE.DirectionalLight(0xfff6ea, 2);
    key.position.set(4, 6, 5);
    scene.add(key);

    const stone = new THREE.MeshStandardMaterial({ color: 0xd5dbe2, metalness: 0.15, roughness: 0.55 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.7, roughness: 0.34 });
    const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.55, roughness: 0.32 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x243038, metalness: 0.4, roughness: 0.45 });

    const block = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.7), stone);
    block.position.set(-1.85, 0.78, 0);
    scene.add(block);
    for (let index = 0; index < 5; index += 1) {
        const floor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.045, 0.78), stone);
        floor.position.set(-1.85, 0.16 + index * 0.3, 0);
        scene.add(floor);
    }

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 12, 32), iron);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(1.85, 0.85, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 16), copper);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.copy(ring.position);
    scene.add(ring, shaft);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.5), deckMat);
    deck.position.y = 0.62;
    scene.add(deck);

    const count = 18;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
        const t = i / (count - 1);
        positions[i * 3] = -1.35 + 3.1 * t;
        positions[i * 3 + 1] = 1.5 - Math.sin(Math.PI * t) * 0.12;
        positions[i * 3 + 2] = 0.2;
    }
    const cableGeo = new THREE.BufferGeometry();
    cableGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    scene.add(new THREE.Line(cableGeo, new THREE.LineBasicMaterial({ color: 0x5c6b7a })));

    camera.position.set(0.1, 1.7, 7.4);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.8, 0);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.rotateSpeed = 0.65;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.45;
    controls.minDistance = 4.5;
    controls.maxDistance = 14;
    controls.minPolarAngle = 0.5;
    controls.maxPolarAngle = Math.PI * 0.5;
    controls.update();

    play(canvas, () => {
        if (!fit(renderer, camera)) return;
        controls.update();
        renderer.render(scene, camera);
    });
}

const distribution = document.getElementById('distribution-canvas');
if (distribution) mountDistribution(distribution);
const bridge = document.getElementById('bridge-canvas');
if (bridge) mountBridge(bridge);

const panels = [...document.querySelectorAll('.page-about main > section')];
const dots = document.getElementById('reel-dots');

function mountReel() {
    if (panels.length < 2 || !dots) return;
    let index = 0;
    let shown = 0;
    let frame = 0;
    let busy = false;
    let wheelLock = 0;

    panels.forEach((panel) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = panel.dataset.label || '';
        button.addEventListener('click', () => go(panels.indexOf(panel)));
        dots.appendChild(button);
    });
    const buttons = [...dots.children];

    function paint() {
        panels.forEach((panel, i) => {
            const delta = i - shown;
            const distance = Math.min(Math.abs(delta), 1);
            const frameEl = panel.querySelector('.about-frame, .story-pin');
            panel.style.transform = `translate3d(0, ${(delta * 100).toFixed(3)}%, 0)`;
            if (frameEl) {
                frameEl.style.transform = `scale(${(1 - distance * 0.045).toFixed(4)})`;
                frameEl.style.opacity = (1 - distance * 0.22).toFixed(3);
            }
            const copy = panel.querySelector('.story-copy');
            const stage = panel.querySelector('.story-stage');
            if (copy) copy.style.transform = `translate3d(0, ${(delta * 42).toFixed(1)}px, 0)`;
            if (stage) stage.style.transform = `translate3d(0, ${(delta * -28).toFixed(1)}px, 0)`;
        });
        buttons.forEach((button, i) => {
            const on = i === index;
            button.classList.toggle('is-current', on);
            button.setAttribute('aria-current', on ? 'true' : 'false');
        });
        document.body.classList.toggle('is-first-slide', index === 0);
    }

    function go(nextIndex) {
        const target = Math.max(0, Math.min(panels.length - 1, nextIndex));
        if (busy || target === index) return;
        index = target;
        if (reduced) {
            shown = target;
            paint();
            return;
        }
        busy = true;
        const start = shown;
        const change = target - start;
        const duration = 860 + Math.min(2, Math.abs(change) - 1) * 140;
        const began = performance.now();
        cancelAnimationFrame(frame);
        function step(now) {
            const t = Math.min(1, (now - began) / duration);
            const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            shown = start + change * eased;
            paint();
            if (t < 1) frame = requestAnimationFrame(step);
            else {
                shown = target;
                busy = false;
                paint();
            }
        }
        frame = requestAnimationFrame(step);
    }

    window.addEventListener('wheel', (event) => {
        event.preventDefault();
        const now = performance.now();
        if (now < wheelLock || busy) return;
        const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
        const delta = event.deltaY * scale;
        if (Math.abs(delta) < 12) return;
        wheelLock = now + 980;
        go(index + (delta > 0 ? 1 : -1));
    }, { passive: false });

    window.addEventListener('keydown', (event) => {
        const map = {
            ArrowDown: 1,
            PageDown: 1,
            ' ': 1,
            ArrowUp: -1,
            PageUp: -1
        };
        if (event.key === 'Home') {
            event.preventDefault();
            go(0);
            return;
        }
        if (event.key === 'End') {
            event.preventDefault();
            go(panels.length - 1);
            return;
        }
        if (!(event.key in map) || event.repeat) return;
        if (event.target.closest('input, textarea, a, button')) return;
        event.preventDefault();
        go(index + map[event.key]);
    });

    let touch = null;
    window.addEventListener('touchstart', (event) => {
        if (event.target.closest('canvas, a, button')) {
            touch = null;
            return;
        }
        const point = event.touches[0];
        touch = { x: point.clientX, y: point.clientY };
    }, { passive: true });
    window.addEventListener('touchend', (event) => {
        if (!touch) return;
        const point = event.changedTouches[0];
        const dx = point.clientX - touch.x;
        const dy = point.clientY - touch.y;
        touch = null;
        if (Math.abs(dy) < 48 || Math.abs(dy) < Math.abs(dx)) return;
        go(index + (dy < 0 ? 1 : -1));
    }, { passive: true });

    paint();
}

mountReel();
