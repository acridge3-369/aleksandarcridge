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

function look(camera, canvas, target) {
    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(target);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.rotateSpeed = 0.65;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.45;
    controls.minDistance = 4.2;
    controls.maxDistance = 12;
    controls.minPolarAngle = 0.55;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();
    return controls;
}

function figure(role) {
    const group = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0xd7b89a, roughness: 0.72 });
    const engineer = role === 'engineer';
    const cloth = new THREE.MeshStandardMaterial({ color: engineer ? 0x355e56 : 0x1b2330, roughness: 0.62 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14181e, roughness: 0.5 });
    const add = (mesh, x, y, z) => {
        mesh.position.set(x, y, z);
        group.add(mesh);
        return mesh;
    };
    [-0.08, 0.08].forEach((x) => {
        add(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.4, 4, 8), dark), x, 0.28, 0);
    });
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 4, 8), cloth), 0, 0.74, 0);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 14), skin), 0, 1.12, 0);
    const leftArm = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.26, 3, 8), cloth), -0.18, 0.68, 0);
    leftArm.rotation.z = 0.15;
    const rightArm = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.26, 3, 8), cloth), 0.18, 0.66, 0.02);
    rightArm.rotation.z = -0.22;
    if (engineer) {
        const hat = new THREE.MeshStandardMaterial({ color: 0xe2b13c, roughness: 0.42 });
        add(new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), hat), 0, 1.2, 0);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.028, 18), hat), 0, 1.19, 0);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.015), new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.8 })), 0.28, 0.62, 0.08);
    } else {
        add(new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark), 0, 1.2, 0);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.02), new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.5 })), 0, 0.86, 0.14);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.02), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 })), 0, 0.74, 0.155);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.07), dark), 0.3, 0.38, 0.02);
    }
    return group;
}

function mountBridge(canvas) {
    const renderer = rendererFor(canvas);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f6f8);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const key = new THREE.DirectionalLight(0xfff6ea, 2.1);
    key.position.set(3, 6, 5);
    scene.add(key);

    const stone = new THREE.MeshStandardMaterial({ color: 0xd5dbe2, metalness: 0.12, roughness: 0.58 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x243038, metalness: 0.4, roughness: 0.45 });
    const water = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 8),
        new THREE.MeshStandardMaterial({ color: 0xc5d4dc, roughness: 0.35, metalness: 0.08 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.42;
    scene.add(water);

    [-2.15, 2.15].forEach((x) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.7, 0.85), stone);
        pier.position.set(x, -0.02, 0);
        scene.add(pier);
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.08, 0.62), deckMat);
    deck.position.y = 0.3;
    scene.add(deck);
    [-0.24, 0.24].forEach((z) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.025, 0.03), deckMat);
        rail.position.set(0, 0.52, z);
        scene.add(rail);
    });
    [-1.7, 1.7].forEach((x) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), deckMat);
        post.position.set(x, 0.72, 0.28);
        scene.add(post);
    });
    const count = 20;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
        const t = i / (count - 1);
        positions[i * 3] = -1.7 + 3.4 * t;
        positions[i * 3 + 1] = 1.15 - Math.sin(Math.PI * t) * 0.16;
        positions[i * 3 + 2] = 0.28;
    }
    const cable = new THREE.BufferGeometry();
    cable.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    scene.add(new THREE.Line(cable, new THREE.LineBasicMaterial({ color: 0x5c6b7a })));

    const engineer = figure('engineer');
    engineer.position.set(-2.15, 0.33, 0);
    engineer.rotation.y = -0.65;
    const business = figure('business');
    business.position.set(2.15, 0.33, 0);
    business.rotation.y = 0.65;
    scene.add(engineer, business);

    camera.position.set(0.2, 1.85, 6.6);
    const controls = look(camera, canvas, new THREE.Vector3(0, 0.7, 0));
    play(canvas, () => {
        if (!fit(renderer, camera)) return;
        controls.update();
        renderer.render(scene, camera);
    });
}

function mountDefence(canvas) {
    const renderer = rendererFor(canvas);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe4e6dc);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    scene.add(new THREE.AmbientLight(0xffffff, 0.62));
    const sun = new THREE.DirectionalLight(0xfff4e4, 2.1);
    sun.position.set(5, 8, 4);
    scene.add(sun);

    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(20, 12),
        new THREE.MeshStandardMaterial({ color: 0xc9cbb8, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const sand = new THREE.MeshStandardMaterial({ color: 0xc4a36a, roughness: 0.78 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x6d5b3e, roughness: 0.55 });
    const shelter = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.7, 0.92), sand);
    shell.position.y = 0.52;
    shelter.add(shell);
    for (let i = 0; i < 5; i += 1) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.76, 0.98), frameMat);
        rib.position.set(-0.84 + i * 0.42, 0.52, 0);
        shelter.add(rib);
    }
    const endWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.76, 0.98), frameMat);
    endWall.position.set(1.08, 0.52, 0);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.46, 0.32), new THREE.MeshStandardMaterial({ color: 0x3c342b, roughness: 0.7 }));
    door.position.set(1.12, 0.4, 0);
    shelter.add(endWall, door);
    [[-1.08, 0.88], [-1.08, 0.16], [1.08, 0.88], [1.08, 0.16]].forEach(([x, y]) => {
        [-0.46, 0.46].forEach((z) => {
            const casting = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), frameMat);
            casting.position.set(x, y, z);
            shelter.add(casting);
        });
    });
    shelter.position.set(-1.05, 0, 0.05);
    shelter.rotation.y = 0.2;
    scene.add(shelter);

    const olive = new THREE.MeshStandardMaterial({ color: 0x3e4634, metalness: 0.28, roughness: 0.52 });
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.45, roughness: 0.46 });
    const tank = new THREE.Group();
    [-0.4, 0.4].forEach((z) => {
        [0.08, 0.34].forEach((y) => {
            const band = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.12), trackMat);
            band.position.set(0, y, z);
            tank.add(band);
        });
        [-0.72, 0.72].forEach((x) => {
            const end = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.12), trackMat);
            end.position.set(x, 0.21, z);
            tank.add(end);
        });
        for (let i = 0; i < 5; i += 1) {
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 14), trackMat);
            wheel.rotation.x = Math.PI / 2;
            wheel.position.set(-0.5 + i * 0.25, 0.2, z);
            tank.add(wheel);
        }
    });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.62), olive);
    hull.position.y = 0.48;
    tank.add(hull);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.62), olive);
    nose.position.set(0.7, 0.4, 0);
    nose.rotation.z = -0.35;
    tank.add(nose);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 0.02), olive);
    skirt.position.set(0, 0.32, 0.47);
    tank.add(skirt);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.18, 16), olive);
    turret.position.set(-0.08, 0.68, 0);
    tank.add(turret);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.72, 10), olive);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.48, 0.7, 0);
    tank.add(barrel);
    tank.position.set(1.25, 0, -0.05);
    tank.rotation.y = -0.5;
    scene.add(tank);

    camera.position.set(0.2, 1.85, 7.4);
    const controls = look(camera, canvas, new THREE.Vector3(0, 0.55, 0));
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
const defence = document.getElementById('defence-canvas');
if (defence) mountDefence(defence);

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
