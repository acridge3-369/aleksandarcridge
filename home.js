import * as THREE from 'three';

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

function sectionProgress(section) {
    if (reduced) return 1;
    const rect = section.getBoundingClientRect();
    const span = rect.height - window.innerHeight;
    if (span <= 0) return 1;
    return Math.min(1, Math.max(0, -rect.top / span));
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

    const section = canvas.closest('.story');
    play(canvas, (time) => {
        if (!fit(renderer, camera)) return;
        const progress = sectionProgress(section);
        const sway = reduced ? 0 : Math.sin(time * 0.25) * 0.2;
        const along = -1 + progress * 3.4;
        camera.position.set(along + sway, 3.1, 12.5 - progress * 1.4);
        camera.lookAt(0.6 + progress * 2.2, 1.25, 0);
        renderer.render(scene, camera);
    });
}

function mountBridge(canvas) {
    const renderer = rendererFor(canvas);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f6f8);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    camera.position.set(0, 2.1, 8.4);
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const key = new THREE.DirectionalLight(0xfff6ea, 2);
    key.position.set(4, 6, 5);
    scene.add(key);

    const stone = new THREE.MeshStandardMaterial({ color: 0xd5dbe2, metalness: 0.15, roughness: 0.55 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.7, roughness: 0.34 });
    const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.55, roughness: 0.32 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x243038, metalness: 0.4, roughness: 0.45 });
    const glow = new THREE.MeshStandardMaterial({ color: 0x0f766e, emissive: 0x0f766e, emissiveIntensity: 0.8, roughness: 0.4 });

    const block = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.7), stone);
    block.position.set(-1.85, 0.78, 0);
    scene.add(block);
    const floors = [];
    for (let index = 0; index < 5; index += 1) {
        const floor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.045, 0.78), stone);
        floor.position.set(-1.85, 0.16 + index * 0.3, 0);
        floor.userData.rest = floor.position.y;
        floors.push(floor);
        scene.add(floor);
    }

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 12, 32), iron);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(1.85, 0.85, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 16), copper);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.copy(ring.position);
    scene.add(ring, shaft);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 0.5), deckMat);
    deck.position.y = 0.62;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.025, 0.08), glow);
    beam.position.y = 0.68;
    scene.add(deck, beam);

    const count = 18;
    const positions = new Float32Array(count * 3);
    const cableGeo = new THREE.BufferGeometry();
    cableGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const cable = new THREE.Line(cableGeo, new THREE.LineBasicMaterial({ color: 0x5c6b7a }));
    scene.add(cable);

    const section = canvas.closest('.story');
    play(canvas, (time) => {
        if (!fit(renderer, camera)) return;
        const progress = sectionProgress(section);
        const rise = Math.min(1, progress / 0.45);
        block.position.y = 0.78 - (1 - rise) * 0.9;
        floors.forEach((floor) => {
            floor.position.y = floor.userData.rest - (1 - rise) * 0.9;
        });
        const span = 0.12 + progress * 0.88;
        deck.scale.x = span;
        beam.scale.x = Math.max(0.001, (progress - 0.62) / 0.38);
        if (!reduced) ring.rotation.z = time * 0.6;
        const sag = 0.9 * (1 - progress) + 0.05;
        for (let i = 0; i < count; i += 1) {
            const t = i / (count - 1);
            positions[i * 3] = -1.35 + 3.1 * t;
            positions[i * 3 + 1] = 1.55 - Math.sin(Math.PI * t) * sag;
            positions[i * 3 + 2] = 0.2;
        }
        cableGeo.attributes.position.needsUpdate = true;
        camera.position.set(0, 1.9 + progress * 0.25, 8.2);
        camera.lookAt(0, 0.75, 0);
        renderer.render(scene, camera);
    });
}

const distribution = document.getElementById('distribution-canvas');
if (distribution) mountDistribution(distribution);
const bridge = document.getElementById('bridge-canvas');
if (bridge) mountBridge(bridge);
