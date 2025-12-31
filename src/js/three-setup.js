import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export let scene, camera, renderer, controls;
export let carModel = null;

export function initScene() {
    const canvas = document.querySelector('#webgl-canvas');

    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111111);
    scene.fog = new THREE.Fog(0x111111, 10, 50);

    // Camera
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(4, 2, 5);

    // Renderer
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Environment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

    // Controls
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 2;
    controls.maxDistance = 10;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1);
    dirLight.position.set(5, 10, 7);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    scene.add(dirLight);

    // Ground
    const groundGeo = new THREE.PlaneGeometry(50, 50);
    const groundMat = new THREE.MeshStandardMaterial({
        color: 0x0a0a0a,
        roughness: 0.1,
        metalness: 0.5
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Load Model
    loadCarModel();

    // Resize
    window.addEventListener('resize', onWindowResize);

    // Animate
    animate();
}

function loadCarModel() {
    const loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    loader.setDRACOLoader(dracoLoader);

    // Try loading different common filenames
    const modelPath = '/assets/models/bmw-m4.glb';

    loader.load(
        modelPath,
        (gltf) => {
            if (carModel) scene.remove(carModel);
            carModel = gltf.scene;

            const textureLoader = new THREE.TextureLoader();
            const bmwLogoTexture = textureLoader.load('https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/BMW.svg/2048px-BMW.svg.png');
            bmwLogoTexture.flipY = false; // GLTF models often need this flipped
            bmwLogoTexture.colorSpace = THREE.SRGBColorSpace;

            carModel.traverse((child) => {
                if (child.isMesh) {
                    // User reported Object_17 is the steering wheel
                    if (child.name === 'Object_17') {
                        console.log('Found Object_17 (Steering Wheel?), Material:', child.material.name);
                        child.material.map = bmwLogoTexture;
                        child.material.needsUpdate = true;
                        child.material.color.setHex(0xffffff);
                    }

                    if (child.material.name === 'badge.001') {
                        child.material.map = bmwLogoTexture;
                        child.material.needsUpdate = true;
                        child.material.roughness = 0.2;
                        child.material.metalness = 0.8;
                        child.material.color.setHex(0xffffff); // Ensure white base for texture
                    }
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });

            const box = new THREE.Box3().setFromObject(carModel);
            const center = box.getCenter(new THREE.Vector3());
            carModel.position.x += (carModel.position.x - center.x);
            carModel.position.z += (carModel.position.z - center.z);
            carModel.position.y = 0;

            scene.add(carModel);

            carModel.scale.set(0, 0, 0);
            gsap.to(carModel.scale, { x: 1, y: 1, z: 1, duration: 1.5, ease: "elastic.out(1, 0.5)" });
        },
        undefined,
        (error) => {
            console.warn('Model load failed, trying fallback...', error);
            createProceduralCar();
        }
    );
}

function createProceduralCar() {
    if (carModel) return;

    const carGroup = new THREE.Group();

    const bodyGeo = new THREE.BoxGeometry(1.8, 0.5, 3.5);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1F4788, metalness: 0.7, roughness: 0.2 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.5;
    body.castShadow = true;
    carGroup.add(body);

    const cabinGeo = new THREE.BoxGeometry(1.4, 0.4, 2);
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.9, roughness: 0.1 });
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.y = 0.95;
    cabin.position.z = -0.2;
    cabin.castShadow = true;
    carGroup.add(cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.2, 32);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.5 });

    const positions = [
        { x: -0.9, z: 1.2 }, { x: 0.9, z: 1.2 },
        { x: -0.9, z: -1.2 }, { x: 0.9, z: -1.2 }
    ];

    positions.forEach(pos => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(pos.x, 0.35, pos.z);
        wheel.castShadow = true;
        carGroup.add(wheel);
    });

    carModel = carGroup;
    scene.add(carModel);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}
