import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const STOWED_URL = 'Greenstowedreduced.glb';

function rendererFor(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    return renderer;
}

function resize(renderer, camera) {
    const canvas = renderer.domElement;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
}

function studio(renderer) {
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    const key = new THREE.DirectionalLight(0xfff1dd, 2.6);
    key.position.set(4, 6, 3);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xc9d7ee, 0.8);
    fill.position.set(-4, 2, -2);
    scene.add(fill);
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    return scene;
}

function woodMaterial() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#c8a36a';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 70; i++) {
        const y = Math.random() * 256;
        ctx.strokeStyle = `rgba(${70 + Math.random() * 40}, ${40 + Math.random() * 20}, 18, ${0.18 + Math.random() * 0.35})`;
        ctx.lineWidth = 1 + Math.random() * 2.2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(140, y + 10, 320, y - 8, 512, y + 6);
        ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.82, metalness: 0.02 });
}

function mountMotor(canvas) {
    const renderer = rendererFor(canvas);
    const scene = studio(renderer);
    scene.background = new THREE.Color(0xe9e1d4);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(3.4, 1.7, 3.1);

    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.enableZoom = !document.body.classList.contains('page-about');
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 8;
    controls.minDistance = 2.6;
    controls.maxDistance = 8;
    controls.minPolarAngle = 0.4;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.target.set(0, 0.05, 0);

    const wood = woodMaterial();
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 1.85), wood);
    plank.position.y = -0.86;
    scene.add(plank);

    const iron = new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.72, roughness: 0.34 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe8eef3, metalness: 1, roughness: 0.16 });
    const north = new THREE.MeshStandardMaterial({ color: 0xd24b55, metalness: 0.3, roughness: 0.4, emissive: 0x5a1020, emissiveIntensity: 0.35 });
    const south = new THREE.MeshStandardMaterial({ color: 0x3c74c4, metalness: 0.3, roughness: 0.4, emissive: 0x102848, emissiveIntensity: 0.35 });
    const phaseColors = [0xf5c451, 0x2ec4b6, 0x7aa2f7];

    const assembly = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.35, 28), chrome);
    shaft.rotation.z = Math.PI / 2;
    assembly.add(shaft);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 12, 48), iron);
    ring.rotation.y = Math.PI / 2;
    assembly.add(ring);

    const coils = [];
    for (let i = 0; i < 3; i++) {
        const pole = new THREE.Group();
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.2), iron);
        shoe.position.y = 0.7;
        const material = new THREE.MeshStandardMaterial({
            color: 0xb87333,
            metalness: 0.55,
            roughness: 0.32,
            emissive: phaseColors[i],
            emissiveIntensity: 0.45
        });
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 12, 24), material);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = 0.52;
        pole.add(shoe, coil);
        pole.rotation.x = (i / 3) * Math.PI * 2;
        assembly.add(pole);
        coils.push(material);
    }

    const rotor = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 32), iron);
    hub.rotation.z = Math.PI / 2;
    rotor.add(hub);
    for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2;
        const magnet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.16), i % 2 ? south : north);
        magnet.position.set(0, Math.cos(angle) * 0.26, Math.sin(angle) * 0.26);
        magnet.rotation.x = angle;
        rotor.add(magnet);
    }
    assembly.add(rotor);
    scene.add(assembly);

    for (const x of [-1.12, 1.12]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.72), wood);
        cheek.position.set(x, -0.46, 0);
        scene.add(cheek);
    }

    let running = true;
    const clock = new THREE.Clock();
    function tick() {
        if (!running) return;
        requestAnimationFrame(tick);
        const dt = clock.getDelta();
        const t = clock.elapsedTime;
        if (!reduced) {
            rotor.rotation.x += dt * 8;
            coils.forEach((material, i) => {
                const wave = 0.5 + 0.5 * Math.sin(t * 14 - i * (Math.PI * 2 / 3));
                material.emissiveIntensity = 0.2 + wave * 1.8;
            });
        }
        controls.update();
        resize(renderer, camera);
        renderer.render(scene, camera);
    }
    resize(renderer, camera);
    tick();

    new ResizeObserver(() => resize(renderer, camera)).observe(canvas);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) running = false;
        else if (!running) {
            running = true;
            clock.getDelta();
            tick();
        }
    });
}

function frameObject(camera, controls, object) {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    object.position.sub(center);
    const radius = Math.max(size.x, size.y, size.z) * 0.5 || 1;
    const dist = radius / Math.sin((camera.fov * Math.PI) / 360) * 1.08;
    camera.position.set(dist * 0.85, dist * 0.42, dist * 0.85);
    camera.near = Math.max(dist / 100, 0.01);
    camera.far = dist * 20;
    camera.updateProjectionMatrix();
    controls.target.set(0, 0, 0);
    controls.minDistance = dist * 0.6;
    controls.maxDistance = dist * 2.4;
    controls.update();
}

function mountShelter(canvas) {
    const renderer = rendererFor(canvas);
    renderer.setClearColor(0xf4f6f8, 1);
    const scene = studio(renderer);
    scene.background = new THREE.Color(0xf4f6f8);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.045;
    controls.rotateSpeed = 0.45;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.28;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.48;

    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://unpkg.com/three@0.170.0/examples/jsm/libs/draco/gltf/');
    loader.setDRACOLoader(draco);

    let dirty = true;
    controls.addEventListener('change', () => {
        dirty = true;
    });

    loader.load(STOWED_URL, (gltf) => {
        const model = gltf.scene;
        const extras = [];
        model.traverse((obj) => {
            if (obj.isLight || obj.isCamera) extras.push(obj);
        });
        extras.forEach((obj) => obj.parent && obj.parent.remove(obj));
        scene.add(model);
        frameObject(camera, controls, model);
        canvas.dataset.state = 'ready';
        canvas.hidden = false;
        requestAnimationFrame(() => canvas.classList.add('is-shown'));
        const note = document.getElementById('trecc-note');
        if (note) note.hidden = true;
        dirty = true;
        resize(renderer, camera);
        renderer.render(scene, camera);
    }, undefined, () => {
        canvas.dataset.state = 'error';
        const note = document.getElementById('trecc-note');
        const fallback = document.getElementById('trecc-fallback');
        if (note) {
            note.hidden = false;
            note.textContent = 'The shelter model did not load.';
        }
        if (fallback) fallback.hidden = false;
    });

    let running = true;
    function tick() {
        if (!running) return;
        requestAnimationFrame(tick);
        controls.update();
        if (!dirty) return;
        resize(renderer, camera);
        renderer.render(scene, camera);
        dirty = false;
    }
    tick();
    new ResizeObserver(() => {
        dirty = true;
    }).observe(canvas);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) running = false;
        else if (!running) {
            running = true;
            dirty = true;
            tick();
        }
    });
}

const motor = document.getElementById('motor-canvas');
if (motor) mountMotor(motor);
const shelter = document.getElementById('trecc-canvas');
if (shelter) mountShelter(shelter);
