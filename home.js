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
    const skin = new THREE.MeshStandardMaterial({ color: 0xc9956b, roughness: 0.62 });
    const add = (mesh, x, y, z) => {
        mesh.position.set(x, y, z);
        group.add(mesh);
        return mesh;
    };
    if (role === 'engineer') {
        const cloth = new THREE.MeshStandardMaterial({ color: 0x2c5c56, roughness: 0.66 });
        const vest = new THREE.MeshStandardMaterial({ color: 0xe2b13c, roughness: 0.5 });
        const boot = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.55 });
        const hatMat = new THREE.MeshStandardMaterial({ color: 0xf0c14a, roughness: 0.36, metalness: 0.08 });
        const paper = new THREE.MeshStandardMaterial({ color: 0xf7f4ea, roughness: 0.82 });
        const eye = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.35 });
        [-0.09, 0.09].forEach((x) => {
            add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.2), boot), x, 0.035, 0.03);
            add(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.4, 4, 10), cloth), x, 0.32, 0);
        });
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.15, 0.4, 14), cloth), 0, 0.76, 0);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.02), vest), 0, 0.78, 0.13);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.012), new THREE.MeshStandardMaterial({ color: 0xf6e7a8, roughness: 0.4 })), 0, 0.86, 0.145);
        const armL = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.28, 4, 8), cloth), -0.2, 0.74, 0.02);
        armL.rotation.z = 0.08;
        const armR = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.28, 4, 8), cloth), 0.2, 0.72, 0.04);
        armR.rotation.z = -0.18;
        add(new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skin), -0.22, 0.54, 0.04);
        add(new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skin), 0.26, 0.58, 0.1);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.07, 10), skin), 0, 1.02, 0);
        add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 22, 16), skin), 0, 1.15, 0.01);
        [-0.038, 0.038].forEach((x) => {
            add(new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), eye), x, 1.17, 0.105);
        });
        add(new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), skin), 0, 1.14, 0.11);
        add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), hatMat), 0, 1.24, 0);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 18), hatMat), 0, 1.23, 0);
        const board = add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.012), paper), 0.24, 0.62, 0.14);
        board.rotation.z = -0.12;
        add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.008), new THREE.MeshStandardMaterial({ color: 0x8aa0ad, roughness: 0.5 })), 0.24, 0.68, 0.15);
        return group;
    }

    const suit = new THREE.MeshStandardMaterial({ color: 0x1a2744, roughness: 0.42, metalness: 0.06 });
    const suitDark = new THREE.MeshStandardMaterial({ color: 0x10182a, roughness: 0.5 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.38 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0xb42334, roughness: 0.35 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a120e, roughness: 0.72 });
    const shoe = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.32, metalness: 0.18 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.45 });
    const eye = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.35 });

    [-0.09, 0.09].forEach((x) => {
        add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.18), shoe), x, 0.03, 0.03);
        add(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.4, 4, 10), suit), x, 0.3, 0);
    });
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.155, 0.4, 14), suit), 0, 0.76, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.2), suit), 0, 0.94, 0);
    const lapelL = add(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.016), suitDark), -0.045, 0.82, 0.12);
    lapelL.rotation.z = 0.28;
    const lapelR = add(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.016), suitDark), 0.045, 0.82, 0.12);
    lapelR.rotation.z = -0.28;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.012), shirt), 0, 0.86, 0.12);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.04, 0.02), tieMat), 0, 0.84, 0.14);
    const tie = add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.016), tieMat), 0, 0.7, 0.145);
    tie.rotation.x = 0.05;
    const armL = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.28, 4, 8), suit), -0.2, 0.74, 0.02);
    armL.rotation.z = 0.06;
    const armR = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.28, 4, 8), suit), 0.2, 0.74, 0.03);
    armR.rotation.z = -0.12;
    add(new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skin), -0.22, 0.54, 0.04);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skin), 0.24, 0.52, 0.06);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.07, 10), skin), 0, 1.02, 0);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.112, 22, 16), skin), 0, 1.16, 0.01);
    const hair = add(new THREE.Mesh(new THREE.SphereGeometry(0.116, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat), 0, 1.2, -0.03);
    hair.rotation.x = 0.15;
    [-0.038, 0.038].forEach((x) => {
        add(new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), eye), x, 1.18, 0.108);
    });
    add(new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), skin), 0, 1.145, 0.112);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.04), leather), 0.26, 0.32, 0.1);
    const handle = add(new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 12), leather), 0.26, 0.39, 0.1);
    handle.rotation.x = Math.PI / 2;
    return group;
}

function mountBridge(canvas) {
    const renderer = rendererFor(canvas);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f6f8);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const key = new THREE.DirectionalLight(0xfff6ea, 1.8);
    key.position.set(2, 5, 6);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xe7eef6, 0.85);
    fill.position.set(-2, 2, 5);
    scene.add(fill);

    const stone = new THREE.MeshStandardMaterial({ color: 0xd5dbe2, metalness: 0.12, roughness: 0.58 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x243038, metalness: 0.4, roughness: 0.45 });
    const water = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 8),
        new THREE.MeshStandardMaterial({ color: 0xc5d4dc, roughness: 0.35, metalness: 0.08 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.42;
    scene.add(water);

    [-2.25, 2.25].forEach((x) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.72, 1.05), stone);
        pier.position.set(x, 0.08, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.18), stone);
        cap.position.set(x, 0.48, 0);
        scene.add(pier, cap);
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.1, 0.72), deckMat);
    deck.position.y = 0.5;
    const walk = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.025, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x4d5966, roughness: 0.55 })
    );
    walk.position.y = 0.56;
    scene.add(deck, walk);
    [-0.28, 0.28].forEach((z) => {
        const girder = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.16, 0.05), deckMat);
        girder.position.set(0, 0.36, z);
        scene.add(girder);
    });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1c242c, metalness: 0.55, roughness: 0.35 });
    for (let i = 0; i <= 8; i += 1) {
        const x = -1.7 + i * 0.425;
        [-0.32, 0.32].forEach((z) => {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 8), railMat);
            post.position.set(x, 0.78, z);
            scene.add(post);
        });
    }
    [-0.32, 0.32].forEach((z) => {
        [0.98, 0.72].forEach((y) => {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.02, 0.02), railMat);
            rail.position.set(0, y, z);
            scene.add(rail);
        });
    });
    [-1.72, 1.72].forEach((x) => {
        [-0.32, 0.32].forEach((z) => {
            const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.85, 8), railMat);
            tower.position.set(x, 1.0, z);
            scene.add(tower);
        });
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.7), railMat);
        beam.position.set(x, 1.4, 0);
        scene.add(beam);
    });
    [-0.32, 0.32].forEach((z) => {
        const count = 16;
        const positions = new Float32Array(count * 3);
        const hangers = [];
        for (let i = 0; i < count; i += 1) {
            const t = i / (count - 1);
            const x = -1.72 + 3.44 * t;
            const y = 1.4 - Math.sin(Math.PI * t) * 0.42;
            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
            if (i > 1 && i < count - 2 && i % 2 === 0) hangers.push([x, y]);
        }
        const cable = new THREE.BufferGeometry();
        cable.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        scene.add(new THREE.Line(cable, new THREE.LineBasicMaterial({ color: 0x5c6b7a })));
        hangers.forEach(([x, y]) => {
            const drop = new Float32Array([x, y, z, x, 0.98, z]);
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(drop, 3));
            scene.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x8b97a3 })));
        });
    });

    const engineer = figure('engineer');
    engineer.position.set(-2.25, 0.52, 0);
    engineer.rotation.y = 0.32;
    const business = figure('business');
    business.position.set(2.25, 0.52, 0);
    business.rotation.y = -0.32;
    scene.add(engineer, business);

    camera.position.set(0.15, 1.7, 6.6);
    const controls = look(camera, canvas, new THREE.Vector3(0, 0.9, 0));
    controls.autoRotate = false;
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

    const tan = new THREE.MeshStandardMaterial({ color: 0xd8c4a0, roughness: 0.84 });
    const seam = new THREE.MeshStandardMaterial({ color: 0xb89a72, roughness: 0.72 });
    const hardware = new THREE.MeshStandardMaterial({ color: 0x5a5348, metalness: 0.42, roughness: 0.42 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xc9ae84, roughness: 0.7 });
    const roofUnitMat = new THREE.MeshStandardMaterial({ color: 0x3c434c, metalness: 0.35, roughness: 0.4 });
    const pane = new THREE.MeshStandardMaterial({ color: 0x9aafbe, metalness: 0.25, roughness: 0.18 });
    const shelter = new THREE.Group();
    const length = 2.25;
    const height = 0.92;
    const depth = 1.12;
    const base = 0.08;
    const skid = new THREE.Mesh(new THREE.BoxGeometry(length + 0.04, 0.05, depth + 0.02), hardware);
    skid.position.y = 0.025;
    const body = new THREE.Mesh(new THREE.BoxGeometry(length, height, depth), tan);
    body.position.y = base + height / 2;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(length + 0.1, 0.045, depth + 0.1), seam);
    roof.position.y = base + height + 0.02;
    shelter.add(skid, body, roof);
    [-0.74, -0.25, 0.25, 0.74].forEach((x) => {
        [1, -1].forEach((side) => {
            const strip = new THREE.Mesh(new THREE.BoxGeometry(0.018, height * 0.9, 0.012), seam);
            strip.position.set(x, base + height / 2, side * (depth / 2 + 0.004));
            shelter.add(strip);
        });
    });
    const hx = length / 2;
    const hz = depth / 2;
    [[-hx, base], [hx, base], [-hx, base + height], [hx, base + height]].forEach(([x, y]) => {
        [-hz, hz].forEach((z) => {
            const casting = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), hardware);
            casting.position.set(Math.sign(x) * (hx + 0.02), y, Math.sign(z) * (hz + 0.02));
            shelter.add(casting);
        });
    });
    [[-hx + 0.1, -hz + 0.08], [hx - 0.1, -hz + 0.08], [-hx + 0.1, hz - 0.08], [hx - 0.1, hz - 0.08]].forEach(([x, z]) => {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.05, 8), hardware);
        foot.position.set(x, 0.02, z);
        shelter.add(foot);
    });
    const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.38), roofUnitMat);
    hatch.position.set(-0.2, base + height + 0.07, 0);
    shelter.add(hatch);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 0.02), hardware);
    frame.position.set(0.18, base + 0.38, hz + 0.008);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.014), doorMat);
    door.position.set(0.18, base + 0.36, hz + 0.018);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.08, 0.012), hardware);
    handle.position.set(0.3, base + 0.38, hz + 0.028);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.012), pane);
    vent.position.set(-0.55, base + 0.58, hz + 0.008);
    shelter.add(frame, door, handle, vent);
    shelter.position.set(-0.95, 0, 0.02);
    shelter.rotation.y = 0.42;
    scene.add(shelter);

    const metal = new THREE.MeshStandardMaterial({ color: 0x8d97a1, metalness: 0.55, roughness: 0.35 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1d4e89, metalness: 0.55, roughness: 0.22 });
    const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x3d4a3a, metalness: 0.3, roughness: 0.5 });
    const array = new THREE.Group();
    const panels = new THREE.Group();
    const cell = new THREE.MeshStandardMaterial({ color: 0x163a66, metalness: 0.4, roughness: 0.3 });
    for (let row = 0; row < 2; row += 1) {
        for (let col = 0; col < 3; col += 1) {
            const panel = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.028, 0.34), glass);
            panel.position.set((col - 1) * 0.58, 0, (row - 0.5) * 0.4);
            const rim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.016, 0.38), metal);
            rim.position.set(panel.position.x, -0.012, panel.position.z);
            panels.add(panel, rim);
            for (let line = 0; line < 2; line += 1) {
                const groove = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.006, 0.008), cell);
                groove.position.set(panel.position.x, 0.018, panel.position.z + (line - 0.5) * 0.12);
                panels.add(groove);
            }
        }
    }
    panels.rotation.x = 0.95;
    panels.position.y = 0.78;
    array.add(panels);
    [-0.85, 0.85].forEach((x) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 8), metal);
        leg.position.set(x, 0.35, 0);
        array.add(leg);
    });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.025, 0.04), metal);
    rail.position.y = 0.68;
    array.add(rail);
    array.position.set(1.2, 0, 0.7);
    scene.add(array);

    const cabinet = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.28), cabinetMat);
    box.position.y = 0.26;
    const meter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.02), glass);
    meter.position.set(0, 0.36, 0.15);
    cabinet.add(box, meter);
    cabinet.position.set(0.15, 0, 0.85);
    scene.add(cabinet);
    const lead = new Float32Array([
        0.15, 0.22, 0.72,
        -0.15, 0.2, 0.62,
        -0.55, 0.32, 0.62
    ]);
    const leadGeo = new THREE.BufferGeometry();
    leadGeo.setAttribute('position', new THREE.BufferAttribute(lead, 3));
    scene.add(new THREE.Line(leadGeo, new THREE.LineBasicMaterial({ color: 0x2a3038 })));

    const drone = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.62, roughness: 0.32 });
    const armMat = new THREE.MeshStandardMaterial({ color: 0x3e4752, metalness: 0.55, roughness: 0.34 });
    const propMat = new THREE.MeshStandardMaterial({
        color: 0xe7edf2,
        metalness: 0.15,
        roughness: 0.28,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide
    });
    const discMat = new THREE.MeshStandardMaterial({
        color: 0xd5dee8,
        metalness: 0.1,
        roughness: 0.2,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide
    });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, emissive: 0x0f766e, emissiveIntensity: 0.35, roughness: 0.3 });
    const hull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 22, 16), bodyMat);
    hull.scale.set(1.05, 0.42, 1.45);
    drone.add(hull);
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.028, 16), bodyMat);
    deck.position.y = 0.035;
    drone.add(deck);
    const gimbal = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 12), bodyMat);
    gimbal.position.set(0, -0.05, 0.09);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.02, 12), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, -0.05, 0.118);
    drone.add(gimbal, lens);
    [-0.055, 0.055].forEach((x) => {
        const skid = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.01, 0.2), armMat);
        skid.position.set(x, -0.07, 0);
        const strutA = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6), armMat);
        strutA.position.set(x, -0.045, 0.07);
        const strutB = strutA.clone();
        strutB.position.z = -0.07;
        drone.add(skid, strutA, strutB);
    });
    const rotors = [];
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
        const mount = new THREE.Group();
        mount.rotation.y = Math.atan2(sx, sz);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.3), armMat);
        arm.position.z = 0.15;
        const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.028, 12), bodyMat);
        motor.position.set(0, 0.02, 0.3);
        const hub = new THREE.Group();
        hub.position.set(0, 0.04, 0.3);
        const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.006, 0.026), propMat);
        const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.2), propMat);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.105, 24), discMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = 0.004;
        hub.add(bladeA, bladeB, disc);
        mount.add(arm, motor, hub);
        drone.add(mount);
        rotors.push(hub);
    });
    drone.scale.setScalar(1.05);
    drone.position.set(-0.85, 1.48, 0.2);
    drone.rotation.set(0, 0, 0);
    scene.add(drone);

    camera.position.set(0.25, 3.15, 6.3);
    const controls = look(camera, canvas, new THREE.Vector3(0.15, 0.45, 0));
    play(canvas, (time) => {
        if (!fit(renderer, camera)) return;
        if (!reduced) {
            rotors.forEach((rotor, index) => {
                rotor.rotation.y = time * (index % 2 ? 14 : -14);
            });
            drone.position.y = 1.48 + Math.sin(time * 1.4) * 0.025;
        }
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

    function bioFrame() {
        return panels[index]?.querySelector('.about-frame');
    }

    function bioCanTake(delta) {
        const frameEl = bioFrame();
        if (!frameEl) return false;
        const max = frameEl.scrollHeight - frameEl.clientHeight;
        if (max <= 2) return false;
        if (delta > 0) return frameEl.scrollTop < max - 1;
        return frameEl.scrollTop > 1;
    }

    window.addEventListener('wheel', (event) => {
        event.preventDefault();
        const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
        const delta = event.deltaY * scale;
        if (Math.abs(delta) < 4) return;
        const frameEl = bioFrame();
        if (frameEl) {
            const max = frameEl.scrollHeight - frameEl.clientHeight;
            const before = frameEl.scrollTop;
            const atEnd = delta > 0 && before >= max - 1;
            const atStart = delta < 0 && before <= 1;
            if (max > 2 && !atEnd && !atStart) {
                frameEl.scrollTop = Math.max(0, Math.min(max, before + delta));
                const landed = (delta > 0 && frameEl.scrollTop >= max - 1) || (delta < 0 && frameEl.scrollTop <= 1);
                if (landed) wheelLock = performance.now() + 700;
                return;
            }
        }
        const now = performance.now();
        if (now < wheelLock || busy) return;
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
        const frameEl = event.target.closest('.about-frame');
        touch = {
            x: point.clientX,
            y: point.clientY,
            frame: frameEl,
            top: frameEl ? frameEl.scrollTop : 0
        };
    }, { passive: true });
    window.addEventListener('touchmove', (event) => {
        if (!touch?.frame) return;
        const point = event.touches[0];
        const dy = touch.y - point.clientY;
        if (!bioCanTake(dy)) return;
        event.preventDefault();
        const frameEl = touch.frame;
        const max = frameEl.scrollHeight - frameEl.clientHeight;
        frameEl.scrollTop = Math.max(0, Math.min(max, touch.top + (touch.y - point.clientY)));
    }, { passive: false });
    window.addEventListener('touchend', (event) => {
        if (!touch) return;
        const point = event.changedTouches[0];
        const dx = point.clientX - touch.x;
        const dy = point.clientY - touch.y;
        const frameEl = touch.frame;
        const started = touch.top;
        touch = null;
        if (Math.abs(dy) < 48 || Math.abs(dy) < Math.abs(dx)) return;
        if (frameEl && Math.abs(frameEl.scrollTop - started) > 4) return;
        if (frameEl && bioCanTake(dy < 0 ? 1 : -1)) return;
        go(index + (dy < 0 ? 1 : -1));
    }, { passive: true });

    paint();
}

mountReel();
