import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function rendererFor(canvas) {
    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        stencil: false
    });
    renderer.debug.checkShaderErrors = false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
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

function presentSoon(renderer, scene, camera, tries = 8) {
    if (fit(renderer, camera)) {
        renderer.render(scene, camera);
        return;
    }
    if (tries <= 0) return;
    requestAnimationFrame(() => presentSoon(renderer, scene, camera, tries - 1));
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

function member(a, b, radius, material, sides = 6) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const length = Math.max(dir.length(), 0.0001);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, sides), material);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
}

function catenary(a, b, sag, radius, material, steps = 20) {
    const points = [];
    for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        points.push(new THREE.Vector3(
            a.x + (b.x - a.x) * t,
            a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * sag,
            a.z + (b.z - a.z) * t
        ));
    }
    return new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, radius, 5, false),
        material
    );
}

function tube(points, radius, material, steps) {
    return new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, radius, 6, false),
        material
    );
}

function stage(renderer, scene, background, floorColor) {
    scene.background = new THREE.Color(background);
    scene.fog = new THREE.Fog(background, 24, 52);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.add(new THREE.HemisphereLight(0xd7e2ee, 0x242a32, 0.42));
    const key = new THREE.DirectionalLight(0xfff3e4, 2.35);
    key.position.set(8, 11, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8eb6dc, 1.25);
    rim.position.set(-8, 6, -5);
    scene.add(rim);
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(90, 90),
        new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.94, metalness: 0.04 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
}

function swatch(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

function mountDistribution(canvas) {
    const renderer = rendererFor(canvas);
    const scene = new THREE.Scene();
    stage(renderer, scene, 0x1c242e, 0x232b36);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 90);

    const steel = new THREE.MeshStandardMaterial({ color: 0xd5dde4, metalness: 0.84, roughness: 0.26 });
    const braceMat = new THREE.MeshStandardMaterial({ color: 0xb7c2cc, metalness: 0.78, roughness: 0.34 });
    const ceramic = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.34, metalness: 0.02 });
    const conductor = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, metalness: 0.9, roughness: 0.2 });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x1b3330, metalness: 0.62, roughness: 0.34 });
    const finMat = new THREE.MeshStandardMaterial({ color: 0x244440, metalness: 0.7, roughness: 0.3 });
    const copper = new THREE.MeshStandardMaterial({ color: 0xc4844a, metalness: 0.74, roughness: 0.26 });
    const concrete = new THREE.MeshStandardMaterial({ color: 0xc5ccc6, roughness: 0.84 });

    const height = 4.7;
    const armY = height + 0.06;
    const hang = armY - 0.22;

    function tower() {
        const group = new THREE.Group();
        const base = 0.82;
        const crown = 0.11;
        const levels = [0, 1.2, 2.35, 3.45, height];
        const widthAt = (y) => base + (crown - base) * (y / height);
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        corners.forEach(([sx, sz]) => {
            group.add(member(
                new THREE.Vector3(sx * base, 0, sz * base),
                new THREE.Vector3(sx * crown, height, sz * crown),
                0.028,
                steel,
                8
            ));
        });
        for (let i = 0; i < levels.length; i += 1) {
            const y = levels[i];
            const w = widthAt(y);
            for (let c = 0; c < 4; c += 1) {
                const [sx, sz] = corners[c];
                const [nx, nz] = corners[(c + 1) % 4];
                group.add(member(
                    new THREE.Vector3(sx * w, y, sz * w),
                    new THREE.Vector3(nx * w, y, nz * w),
                    0.013,
                    braceMat
                ));
                if (i === levels.length - 1) continue;
                const y1 = levels[i + 1];
                const w1 = widthAt(y1);
                group.add(member(
                    new THREE.Vector3(sx * w, y, sz * w),
                    new THREE.Vector3(nx * w1, y1, nz * w1),
                    0.009,
                    braceMat
                ));
                group.add(member(
                    new THREE.Vector3(nx * w, y, nz * w),
                    new THREE.Vector3(sx * w1, y1, sz * w1),
                    0.009,
                    braceMat
                ));
            }
        }
        group.add(member(new THREE.Vector3(0, armY, -1.15), new THREE.Vector3(0, armY, 1.15), 0.024, steel, 8));
        [-0.7, 0.7].forEach((z) => {
            group.add(member(new THREE.Vector3(0, height - 0.2, z * 0.28), new THREE.Vector3(0, armY, z), 0.011, braceMat));
        });
        [-0.86, 0, 0.86].forEach((z) => {
            for (let d = 0; d < 5; d += 1) {
                const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.015, 16), ceramic);
                disc.position.set(0, armY - 0.07 - d * 0.026, z);
                group.add(disc);
            }
        });
        return group;
    }

    const spots = [-5.6, -1.2, 3.2];
    spots.forEach((x) => {
        const piece = tower();
        piece.position.x = x;
        scene.add(piece);
    });
    [-0.86, 0, 0.86].forEach((z) => {
        for (let i = 0; i < spots.length - 1; i += 1) {
            scene.add(catenary(
                new THREE.Vector3(spots[i], hang, z),
                new THREE.Vector3(spots[i + 1], hang, z),
                0.7,
                0.013,
                conductor
            ));
        }
    });

    const transformer = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.05, 1.2), concrete);
    pad.position.y = 0.025;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.05, 32), tankMat);
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.46;
    transformer.add(pad, body);
    for (let i = 0; i < 8; i += 1) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.46, 0.38), finMat);
        fin.position.set(-0.38 + i * 0.1, 0.46, 0.38);
        transformer.add(fin);
    }
    [-0.3, 0, 0.3].forEach((x) => {
        const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.34, 14), ceramic);
        bushing.position.set(x, 0.92, 0);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 12), copper);
        cap.position.set(x, 1.12, 0);
        transformer.add(bushing, cap);
    });
    transformer.position.set(4.7, 0, 0.85);
    scene.add(transformer);
    scene.add(catenary(
        new THREE.Vector3(spots[2], hang, 0),
        new THREE.Vector3(4.7, 1.12, 0.85),
        0.72,
        0.013,
        conductor
    ));

    camera.position.set(2.4, 2.5, 11.6);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(1.15, 1.7, 0);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.rotateSpeed = 0.6;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.35;
    controls.minDistance = 8;
    controls.maxDistance = 20;
    controls.minPolarAngle = 0.85;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();
    presentSoon(renderer, scene, camera);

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
    const skin = new THREE.MeshStandardMaterial({ color: 0xc9956b, roughness: 0.5 });
    const add = (mesh, x, y, z) => {
        mesh.position.set(x, y, z);
        group.add(mesh);
        return mesh;
    };
    const engineer = role === 'engineer';
    const cloth = new THREE.MeshStandardMaterial({
        color: engineer ? 0x5e6a74 : 0x172033,
        roughness: engineer ? 0.58 : 0.38,
        metalness: engineer ? 0.06 : 0.12
    });
    const shoe = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.38, metalness: 0.22 });
    [-0.065, 0.065].forEach((x) => {
        add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.15), shoe), x, 0.02, 0.015);
        add(new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.46, 4, 8), cloth), x, 0.29, 0);
    });
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.3, 4, 12), cloth), 0, 0.7, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.13), cloth), 0, 0.86, 0);
    const armL = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.28, 4, 8), cloth), -0.15, 0.68, 0.01);
    armL.rotation.z = 0.1;
    const armR = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.28, 4, 8), cloth), 0.15, 0.66, 0.02);
    armR.rotation.z = engineer ? -0.42 : -0.14;
    add(new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), skin), -0.16, 0.5, 0.02);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), skin), engineer ? 0.22 : 0.19, engineer ? 0.48 : 0.48, 0.05);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.045, 10), skin), 0, 0.92, 0);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.074, 28, 20), skin), 0, 1.04, 0.008);

    if (engineer) {
        const hat = new THREE.MeshStandardMaterial({ color: 0xf0c14b, roughness: 0.3, metalness: 0.16 });
        const vest = new THREE.MeshStandardMaterial({ color: 0xe0ae32, roughness: 0.46 });
        add(new THREE.Mesh(new THREE.SphereGeometry(0.082, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), hat), 0, 1.09, 0);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.016, 24), hat), 0, 1.085, 0);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.01), vest), 0, 0.72, 0.075);
        const sheet = add(
            new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.005), new THREE.MeshStandardMaterial({ color: 0xf7f4ea, roughness: 0.72 })),
            0.2,
            0.5,
            0.09
        );
        sheet.rotation.z = -0.25;
        sheet.rotation.y = -0.35;
        return group;
    }

    const shirt = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.4 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0xb42334, roughness: 0.32, metalness: 0.08 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x16110e, roughness: 0.7 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.42, metalness: 0.08 });
    add(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.01), shirt), 0, 0.74, 0.072);
    const tie = add(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.2, 0.012), tieMat), 0, 0.68, 0.082);
    tie.rotation.x = 0.04;
    const hair = add(new THREE.Mesh(new THREE.SphereGeometry(0.078, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat), 0, 1.08, -0.012);
    hair.rotation.x = 0.2;
    const caseBody = add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.03), leather), 0.2, 0.34, 0.08);
    caseBody.rotation.z = -0.08;
    const handle = add(new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 12), leather), 0.2, 0.4, 0.08);
    handle.rotation.x = Math.PI / 2;
    return group;
}

function mountBridge(canvas) {
    const renderer = rendererFor(canvas);
    const scene = new THREE.Scene();
    stage(renderer, scene, 0x1c222b, 0x1a2430);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);

    const stone = new THREE.MeshStandardMaterial({ color: 0xb4bcc6, roughness: 0.7, metalness: 0.08 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xd7dee6, metalness: 0.86, roughness: 0.22 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1c242c, metalness: 0.55, roughness: 0.36 });
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x3c4652, roughness: 0.55, metalness: 0.15 });
    const water = new THREE.Mesh(
        new THREE.PlaneGeometry(28, 14),
        new THREE.MeshStandardMaterial({ color: 0x1a3340, roughness: 0.18, metalness: 0.55 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.02;
    scene.add(water);

    const span = 2.45;
    [-span, span].forEach((x) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.7, 0.78), stone);
        pier.position.set(x, 0.28, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.92), stone);
        cap.position.set(x, 0.66, 0);
        scene.add(pier, cap);
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(span * 2 - 0.15, 0.07, 0.52), deckMat);
    deck.position.y = 0.7;
    const walk = new THREE.Mesh(new THREE.BoxGeometry(span * 2 - 0.28, 0.018, 0.36), walkMat);
    walk.position.y = 0.745;
    scene.add(deck, walk);

    const archPoints = (z) => {
        const points = [];
        for (let i = 0; i <= 28; i += 1) {
            const t = i / 28;
            points.push(new THREE.Vector3(
                -2.15 + 4.3 * t,
                0.78 + Math.sin(Math.PI * t) * 1.28,
                z
            ));
        }
        return points;
    };
    [-0.16, 0.16].forEach((z) => {
        scene.add(tube(archPoints(z), 0.016, steel, 40));
    });
    [0.15, 0.5, 0.85].forEach((t) => {
        const x = -2.15 + 4.3 * t;
        const y = 0.78 + Math.sin(Math.PI * t) * 1.28;
        scene.add(member(new THREE.Vector3(x, y, -0.16), new THREE.Vector3(x, y, 0.16), 0.008, steel, 6));
        [-0.16, 0.16].forEach((z) => {
            scene.add(member(new THREE.Vector3(x, y, z), new THREE.Vector3(x, 0.76, z), 0.006, steel, 5));
        });
    });
    [-0.2, 0.2].forEach((z) => {
        scene.add(member(new THREE.Vector3(-2.2, 0.86, z), new THREE.Vector3(2.2, 0.86, z), 0.008, steel, 6));
        for (let i = 0; i <= 8; i += 1) {
            const x = -2.05 + i * 0.51;
            scene.add(member(new THREE.Vector3(x, 0.76, z), new THREE.Vector3(x, 0.86, z), 0.006, steel, 5));
        }
    });

    const engineer = figure('engineer');
    engineer.position.set(-span, 0.69, 0);
    engineer.rotation.y = 0.4;
    const business = figure('business');
    business.position.set(span, 0.69, 0);
    business.rotation.y = -0.4;
    scene.add(engineer, business);

    camera.position.set(0.85, 1.55, 6.5);
    const controls = look(camera, canvas, new THREE.Vector3(0.15, 1.05, 0));
    controls.autoRotate = false;
    controls.minDistance = 4.8;
    controls.maxDistance = 12;
    presentSoon(renderer, scene, camera);
    play(canvas, () => {
        if (!fit(renderer, camera)) return;
        controls.update();
        renderer.render(scene, camera);
    });
}

function mountDefence(canvas) {
    const renderer = rendererFor(canvas);
    const scene = new THREE.Scene();
    stage(renderer, scene, 0x1e241c, 0x262b20);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);

    const shellTex = swatch(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#d9c7a6';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#a88862';
        ctx.lineWidth = 3;
        ctx.strokeRect(10, 10, w - 20, h - 20);
        for (let x = 86; x < w; x += 85) {
            ctx.beginPath();
            ctx.moveTo(x, 12);
            ctx.lineTo(x, h - 12);
            ctx.stroke();
        }
    });
    const shell = new THREE.MeshStandardMaterial({ map: shellTex, roughness: 0.76, metalness: 0.05 });
    const hardware = new THREE.MeshStandardMaterial({ color: 0x3a424c, metalness: 0.68, roughness: 0.28 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xcbb892, roughness: 0.6 });
    const glass = new THREE.MeshPhysicalMaterial({
        color: 0x14375e,
        metalness: 0.15,
        roughness: 0.06,
        clearcoat: 1,
        clearcoatRoughness: 0.12
    });
    const shelter = new THREE.Group();
    const length = 2.6;
    const height = 1.05;
    const depth = 1.2;
    const base = 0.1;
    [-1, 1].forEach((side) => {
        const skid = new THREE.Mesh(new THREE.BoxGeometry(length + 0.18, 0.04, 0.07), hardware);
        skid.position.set(0, 0.035, side * (depth / 2 - 0.1));
        shelter.add(skid);
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(length, height, depth), shell);
    body.position.y = base + height / 2;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(length + 0.14, 0.03, depth + 0.14), hardware);
    roof.position.y = base + height + 0.018;
    shelter.add(body, roof);
    const hx = length / 2;
    const hz = depth / 2;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        const casting = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), hardware);
        casting.position.set(sx * (hx + 0.012), base + height, sz * (hz + 0.012));
        shelter.add(casting);
    });
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.3), hardware);
    hvac.position.set(-0.4, base + height + 0.07, 0);
    shelter.add(hvac);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.74, 0.018), hardware);
    frame.position.set(0.32, base + 0.44, hz + 0.01);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.64, 0.01), doorMat);
    door.position.set(0.32, base + 0.42, hz + 0.02);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.01), hardware);
    handle.position.set(0.46, base + 0.44, hz + 0.028);
    const windowPane = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.01), glass);
    windowPane.position.set(-0.58, base + 0.66, hz + 0.008);
    shelter.add(frame, door, handle, windowPane);
    shelter.position.set(-1.2, 0, -0.05);
    shelter.rotation.y = 0.42;
    scene.add(shelter);

    const metal = new THREE.MeshStandardMaterial({ color: 0xc5ced6, metalness: 0.82, roughness: 0.24 });
    const cellTex = swatch(128, 96, (ctx, w, h) => {
        ctx.fillStyle = '#123056';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(170, 214, 255, 0.45)';
        ctx.lineWidth = 1;
        for (let x = 8; x < w; x += 16) {
            ctx.beginPath();
            ctx.moveTo(x, 4);
            ctx.lineTo(x, h - 4);
            ctx.stroke();
        }
        for (let y = 8; y < h; y += 18) {
            ctx.beginPath();
            ctx.moveTo(4, y);
            ctx.lineTo(w - 4, y);
            ctx.stroke();
        }
    });
    const cell = new THREE.MeshPhysicalMaterial({
        map: cellTex,
        color: 0xffffff,
        metalness: 0.35,
        roughness: 0.18,
        clearcoat: 0.7,
        clearcoatRoughness: 0.2
    });
    const array = new THREE.Group();
    const panels = new THREE.Group();
    for (let row = 0; row < 2; row += 1) {
        for (let col = 0; col < 3; col += 1) {
            const panel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.4), cell);
            panel.position.set((col - 1) * 0.66, 0.01, (row - 0.5) * 0.44);
            const rim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.008, 0.44), metal);
            rim.position.set(panel.position.x, 0, panel.position.z);
            panels.add(rim, panel);
        }
    }
    panels.rotation.x = 0.55;
    panels.position.y = 0.72;
    array.add(panels);
    [-0.95, 0.95].forEach((x) => {
        array.add(member(new THREE.Vector3(x, 0.05, 0.28), new THREE.Vector3(x, 0.62, -0.05), 0.016, metal, 8));
        array.add(member(new THREE.Vector3(x, 0.05, -0.28), new THREE.Vector3(x, 0.62, 0.05), 0.016, metal, 8));
    });
    array.add(member(new THREE.Vector3(-0.95, 0.62, 0), new THREE.Vector3(0.95, 0.62, 0), 0.014, metal, 8));
    array.position.set(1.35, 0, 0.35);
    scene.add(array);

    const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x2c3830, metalness: 0.45, roughness: 0.4 });
    const cabinet = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.58, 0.22), cabinetMat);
    box.position.y = 0.29;
    const meter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.012), glass);
    meter.position.set(0, 0.4, 0.116);
    cabinet.add(box, meter);
    cabinet.position.set(0.2, 0, 0.95);
    scene.add(cabinet);
    scene.add(tube([
        new THREE.Vector3(0.2, 0.22, 0.84),
        new THREE.Vector3(-0.15, 0.16, 0.55),
        new THREE.Vector3(-0.7, 0.28, 0.35)
    ], 0.008, metal, 10));

    const drone = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.72, roughness: 0.28 });
    const armMat = new THREE.MeshStandardMaterial({ color: 0x2c333c, metalness: 0.6, roughness: 0.32 });
    const propMat = new THREE.MeshStandardMaterial({
        color: 0xeef3f7,
        metalness: 0.1,
        roughness: 0.25,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide
    });
    const discMat = new THREE.MeshStandardMaterial({
        color: 0xd5dee8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false
    });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x14b8a6, emissive: 0x0f766e, emissiveIntensity: 0.55, roughness: 0.25 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.26), bodyMat);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.08), bodyMat);
    nose.position.set(0, -0.004, 0.16);
    drone.add(hull, nose);
    const gimbal = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), bodyMat);
    gimbal.position.set(0, -0.04, 0.1);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.018, 12), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, -0.04, 0.124);
    drone.add(gimbal, lens);
    const rotors = [];
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
        const mount = new THREE.Group();
        mount.rotation.y = Math.atan2(sx, sz);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.01, 0.28), armMat);
        arm.position.z = 0.16;
        const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.02, 14), bodyMat);
        motor.position.set(0, 0.016, 0.3);
        const hub = new THREE.Group();
        hub.position.set(0, 0.03, 0.3);
        const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.004, 0.018), propMat);
        const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.004, 0.22), propMat);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.11, 28), discMat);
        disc.rotation.x = -Math.PI / 2;
        hub.add(bladeA, bladeB, disc);
        mount.add(arm, motor, hub);
        drone.add(mount);
        rotors.push(hub);
    });
    drone.position.set(0.05, 1.92, 0.15);
    drone.rotation.x = 0.08;
    scene.add(drone);

    camera.position.set(0.4, 1.65, 6.6);
    const controls = look(camera, canvas, new THREE.Vector3(0.15, 0.85, 0));
    controls.autoRotateSpeed = 0.32;
    presentSoon(renderer, scene, camera);
    play(canvas, (time) => {
        if (!fit(renderer, camera)) return;
        if (!reduced) {
            rotors.forEach((rotor, index) => {
                rotor.rotation.y = time * (index % 2 ? 16 : -16);
            });
            drone.position.y = 1.92 + Math.sin(time * 1.2) * 0.03;
        }
        controls.update();
        renderer.render(scene, camera);
    });
}

const distribution = document.getElementById('distribution-canvas');
const bridge = document.getElementById('bridge-canvas');
const defence = document.getElementById('defence-canvas');
const sceneStarter = new Map();

function registerScene(canvas, mount) {
    if (canvas) sceneStarter.set(canvas, mount);
}

function startScene(canvas) {
    const mount = canvas && sceneStarter.get(canvas);
    if (!mount) return;
    sceneStarter.delete(canvas);
    mount(canvas);
}

registerScene(distribution, mountDistribution);
registerScene(defence, mountDefence);
registerScene(bridge, mountBridge);

function idle(work) {
    if ('requestIdleCallback' in window) requestIdleCallback(work, { timeout: 600 });
    else setTimeout(work, 180);
}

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

    function prefetchForward() {
        const next = panels[index + 1];
        const canvas = next && next.querySelector('canvas');
        if (!canvas || !sceneStarter.has(canvas)) return;
        idle(() => startScene(canvas));
    }

    function paint() {
        panels.forEach((panel, i) => {
            const delta = i - shown;
            const distance = Math.min(Math.abs(delta), 1);
            const frameEl = panel.querySelector('.about-frame, .story-pin');
            panel.style.transform = `translate3d(0, ${(delta * 100).toFixed(3)}%, 0)`;
            const textFade = Math.max(0, 1 - distance / 0.28);
            if (frameEl) {
                frameEl.style.transform = `scale(${(1 - distance * 0.045).toFixed(4)})`;
                const pinFade = frameEl.classList.contains('about-frame')
                    ? textFade
                    : Math.max(0.2, 1 - distance * 0.35);
                frameEl.style.opacity = pinFade.toFixed(3);
            }
            const copy = panel.querySelector('.story-copy');
            const stage = panel.querySelector('.story-stage');
            if (copy) {
                copy.style.transform = 'none';
                copy.style.opacity = textFade.toFixed(3);
            }
            if (stage) stage.style.transform = 'none';
        });
        buttons.forEach((button, i) => {
            const on = i === index;
            button.classList.toggle('is-current', on);
            button.setAttribute('aria-current', on ? 'true' : 'false');
        });
        document.body.classList.toggle('is-first-slide', index === 0 && Math.abs(shown) < 0.05);
    }

    function go(nextIndex) {
        const target = Math.max(0, Math.min(panels.length - 1, nextIndex));
        if (busy || target === index) return;
        const panel = panels[target];
        if (panel) startScene(panel.querySelector('canvas'));
        index = target;
        if (reduced) {
            shown = target;
            paint();
            prefetchForward();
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
                prefetchForward();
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
startScene(distribution);
