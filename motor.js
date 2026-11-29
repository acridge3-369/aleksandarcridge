import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function rendererFor(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    return renderer;
}

function resize(renderer, camera) {
    const canvas = renderer.domElement;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const need = canvas.width !== Math.floor(width * renderer.getPixelRatio())
        || canvas.height !== Math.floor(height * renderer.getPixelRatio());
    if (need) renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
}

function studio(renderer) {
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const key = new THREE.DirectionalLight(0xfff6ea, 2.4);
    key.position.set(3.2, 4.5, 2.4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xd7e4f5, 0.9);
    fill.position.set(-3.5, 1.6, -2);
    scene.add(fill);
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    return scene;
}

function frameObject(camera, controls, object, margin) {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    object.position.sub(center);
    const radius = Math.max(size.x, size.y, size.z) * 0.5 || 1;
    const dist = (radius / Math.sin((camera.fov * Math.PI) / 360)) * (margin || 1.15);
    camera.position.set(dist * 0.72, dist * 0.42, dist);
    camera.near = dist / 80;
    camera.far = dist * 20;
    camera.updateProjectionMatrix();
    controls.target.set(0, 0, 0);
    controls.minDistance = dist * 0.55;
    controls.maxDistance = dist * 2.2;
    controls.update();
}

function mountMotor(canvas) {
    const renderer = rendererFor(canvas);
    const scene = studio(renderer);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
    camera.position.set(2.6, 1.45, 3.3);

    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 0);
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.45;
    controls.minDistance = 3.2;
    controls.maxDistance = 8;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = Math.PI * 0.48;
    camera.position.set(2.5, 1.35, 3.6);

    const steel = new THREE.MeshStandardMaterial({ color: 0x8e98a3, metalness: 0.92, roughness: 0.28 });
    const steelDark = new THREE.MeshStandardMaterial({ color: 0x3e4650, metalness: 0.8, roughness: 0.4 });
    const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.55, roughness: 0.38 });
    const north = new THREE.MeshStandardMaterial({ color: 0xc44b55, metalness: 0.25, roughness: 0.45 });
    const south = new THREE.MeshStandardMaterial({ color: 0x3d6eae, metalness: 0.25, roughness: 0.45 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe7edf2, metalness: 1, roughness: 0.12 });

    const motor = new THREE.Group();
    const cutStart = Math.PI * 0.08;
    const cutLength = Math.PI * 1.42;
    const shell = new THREE.MeshStandardMaterial({
        color: 0xb7c0c8,
        metalness: 0.86,
        roughness: 0.28,
        side: THREE.DoubleSide
    });

    const housing = new THREE.Mesh(
        new THREE.CylinderGeometry(1.16, 1.16, 0.92, 72, 1, true, cutStart, cutLength),
        shell
    );
    housing.rotation.x = Math.PI / 2;
    motor.add(housing);

    const back = new THREE.Mesh(new THREE.CircleGeometry(1.16, 48, cutStart, cutLength), steel);
    back.position.z = -0.46;
    motor.add(back);

    const face = new THREE.Mesh(new THREE.RingGeometry(0.32, 1.16, 64, 1, cutStart, cutLength), steel);
    face.position.z = 0.46;
    motor.add(face);

    for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.34), steelDark);
        tooth.position.set(Math.cos(angle) * 0.82, Math.sin(angle) * 0.82, 0);
        tooth.lookAt(0, 0, 0);
        motor.add(tooth);

        const winding = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.034, 8, 18), copper);
        winding.position.copy(tooth.position);
        winding.lookAt(0, 0, 0);
        motor.add(winding);
    }

    const rotor = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.66, 40), steelDark);
    core.rotation.x = Math.PI / 2;
    rotor.add(core);
    for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const magnet = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.58), i % 2 ? south : north);
        magnet.position.set(Math.cos(angle) * 0.42, Math.sin(angle) * 0.42, 0);
        magnet.lookAt(Math.cos(angle) * 2, Math.sin(angle) * 2, 0);
        rotor.add(magnet);
    }
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.7, 24), chrome);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.48;
    rotor.add(shaft);
    motor.add(rotor);

    const phaseColors = [0xf5c451, 0x3dbeb0, 0x7aa2f7];
    for (let i = 0; i < 3; i++) {
        const wire = new THREE.Mesh(
            new THREE.CylinderGeometry(0.032, 0.032, 0.48, 8),
            new THREE.MeshStandardMaterial({ color: phaseColors[i], roughness: 0.45, metalness: 0.15 })
        );
        wire.rotation.x = Math.PI / 2;
        wire.position.set(-0.18 + i * 0.18, -0.28, -0.62);
        motor.add(wire);
    }

    const deck = new THREE.Mesh(
        new THREE.CylinderGeometry(1.85, 1.85, 0.05, 64),
        new THREE.MeshStandardMaterial({ color: 0xd5dbe2, metalness: 0.12, roughness: 0.86 })
    );
    deck.position.y = -1.24;
    motor.add(deck);
    scene.add(motor);

    let running = true;
    const clock = new THREE.Clock();
    function tick() {
        if (!running) return;
        requestAnimationFrame(tick);
        const dt = clock.getDelta();
        if (!reduced) rotor.rotation.z += dt * 0.55;
        controls.update();
        resize(renderer, camera);
        renderer.render(scene, camera);
    }
    resize(renderer, camera);
    tick();

    const observer = new ResizeObserver(() => resize(renderer, camera));
    observer.observe(canvas);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) running = false;
        else if (!running) {
            running = true;
            clock.getDelta();
            tick();
        }
    });
}

const TRECC_MODELS = [
    { url: 'Greenstowedreduced.glb', label: 'Stowed' },
    { url: 'Greenmodelopen.glb', label: 'Open' }
];

async function exists(url) {
    try {
        const response = await fetch(url, { method: 'HEAD' });
        return response.ok;
    } catch (err) {
        return false;
    }
}

function mountGlb(canvas, url) {
    const renderer = rendererFor(canvas);
    const scene = studio(renderer);
    scene.background = new THREE.Color(0xf6f7f8);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.7;
    controls.autoRotate = false;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI * 0.48;

    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://unpkg.com/three@0.170.0/examples/jsm/libs/draco/gltf/');
    loader.setDRACOLoader(draco);
    function place(gltf) {
        const previous = scene.getObjectByName('loaded-model');
        if (previous) {
            scene.remove(previous);
            previous.traverse((obj) => {
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) {
                    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
                    materials.forEach((material) => material.dispose());
                }
            });
        }
        const model = gltf.scene;
        model.name = 'loaded-model';
        const extras = [];
        model.traverse((obj) => {
            if (obj.isLight || obj.isCamera) extras.push(obj);
        });
        extras.forEach((obj) => obj.parent && obj.parent.remove(obj));
        scene.add(model);
        frameObject(camera, controls, model, 1.25);
        canvas.dataset.state = 'ready';
        canvas.dispatchEvent(new CustomEvent('glb-ready'));
        dirty = true;
        resize(renderer, camera);
        renderer.render(scene, camera);
    }
    loader.load(url, place, undefined, (error) => {
        console.error(error);
        canvas.dataset.state = 'error';
        canvas.dispatchEvent(new CustomEvent('glb-error'));
    });
    canvas.dataset.state = 'loading';

    let running = true;
    let dirty = true;
    controls.addEventListener('change', () => {
        dirty = true;
    });
    function tick() {
        if (!running) return;
        requestAnimationFrame(tick);
        controls.update();
        if (!dirty) return;
        resize(renderer, camera);
        renderer.render(scene, camera);
        dirty = false;
    }
    resize(renderer, camera);
    tick();
    new ResizeObserver(() => resize(renderer, camera)).observe(canvas);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) running = false;
        else if (!running) {
            running = true;
            tick();
        }
    });
    return {
        load(nextUrl) {
            loader.load(nextUrl, place, undefined, (error) => {
                console.error(error);
            });
        }
    };
}

async function boot() {
    const motor = document.getElementById('motor-canvas');
    if (motor) mountMotor(motor);

    const trecc = document.getElementById('trecc-canvas');
    const fallback = document.getElementById('trecc-fallback');
    const note = document.getElementById('trecc-note');
    const switcher = document.getElementById('trecc-switch');
    if (!trecc) return;

    const frame = trecc.parentElement;
    let viewer = null;

    function showModel() {
        trecc.hidden = false;
        if (fallback) fallback.hidden = true;
        if (note) note.hidden = true;
    }
    function showFallback() {
        trecc.hidden = true;
        if (fallback) fallback.hidden = false;
        if (note) {
            note.hidden = false;
            note.textContent = 'The shelter model did not load.';
        }
    }

    trecc.addEventListener('glb-ready', showModel);
    trecc.addEventListener('glb-error', showFallback);

    const available = [];
    for (const model of TRECC_MODELS) {
        if (await exists(model.url)) available.push(model);
    }

    if (available.length) {
        const start = available.find((model) => model.url === 'Greenstowedreduced.glb') || available[0];
        viewer = mountGlb(trecc, start.url);
        if (switcher) {
            switcher.querySelectorAll('button').forEach((button) => {
                const known = available.some((model) => model.url === button.dataset.trecc);
                button.hidden = !known;
                button.setAttribute('aria-pressed', button.dataset.trecc === start.url ? 'true' : 'false');
                button.addEventListener('click', () => {
                    if (button.disabled || button.getAttribute('aria-pressed') === 'true') return;
                    switcher.querySelectorAll('button').forEach((other) => {
                        other.setAttribute('aria-pressed', other === button ? 'true' : 'false');
                    });
                    viewer.load(button.dataset.trecc);
                });
            });
            trecc.addEventListener('glb-ready', () => {
                switcher.querySelectorAll('button').forEach((button) => {
                    if (!button.hidden) button.disabled = false;
                });
            }, { once: true });
        }
    } else {
        showFallback();
        if (note) note.textContent = 'Add the shelter files next to index.html.';
    }

    if (!frame) return;
    frame.addEventListener('dragover', (event) => {
        event.preventDefault();
    });
    frame.addEventListener('drop', (event) => {
        event.preventDefault();
        const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
        if (!file || !/\.glb$/i.test(file.name)) return;
        const url = URL.createObjectURL(file);
        if (!viewer) viewer = mountGlb(trecc, url);
        else viewer.load(url);
    });
}

boot();
