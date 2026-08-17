import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export let scene, camera, renderer, controls;
export let carModel = null;

let ambientLightRef, dirLightRef;
const stadiumLightsRefs = [];
const neonStripsRefs = [];
let gantryTimeline = null;
let gantryBulbs = [];
let starField = null;

export function initScene() {
    const canvas = document.querySelector('#webgl-canvas');

    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a081a); // Twilight horizon color
    scene.fog = new THREE.Fog(0x0a081a, 15, 120); // Blends ground seamlessly into the sky

    // Camera
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 250);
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
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.08); // Night atmospheric look
    scene.add(ambientLight);
    ambientLightRef = ambientLight;

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.4); // Faint moonlight glow
    dirLight.position.set(5, 15, 7);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    scene.add(dirLight);
    dirLightRef = dirLight;

    // Create Sky Dome & Starfield
    createSkyDome();

    // Base Environment Grass Ground
    const envGroundGeo = new THREE.PlaneGeometry(350, 350);
    const grassTexture = createGrassTexture();
    const envGroundMat = new THREE.MeshStandardMaterial({
        map: grassTexture,
        roughness: 0.95,
        metalness: 0.05
    });
    const envGround = new THREE.Mesh(envGroundGeo, envGroundMat);
    envGround.rotation.x = -Math.PI / 2;
    envGround.position.y = -0.05; // slightly lower than racetrack road
    envGround.receiveShadow = true;
    scene.add(envGround);

    // Define 3D Undulating Racetrack Spline
    // Must pass straight through the origin (0, 0, 0) along Z axis
    const trackPoints = [
        new THREE.Vector3(0, 0, -25), // Straight start/finish line section (heading +Z)
        new THREE.Vector3(0, 0, -10),
        new THREE.Vector3(0, 0, 0),    // Car position
        new THREE.Vector3(0, 0, 10),
        new THREE.Vector3(0, 0, 25),
        
        // Turn 1 (Right sweeper, climbing)
        new THREE.Vector3(12, 0.6, 40),
        new THREE.Vector3(30, 1.5, 45),
        new THREE.Vector3(45, 2.2, 35),
        new THREE.Vector3(50, 2.5, 20),
        
        // Back straight / S-curves (undulating)
        new THREE.Vector3(42, 1.8, 0),
        new THREE.Vector3(48, 1.2, -15),
        new THREE.Vector3(38, 1.6, -30),
        
        // Bottom Hairpin (descending)
        new THREE.Vector3(20, 0.8, -45),
        new THREE.Vector3(0, 0.4, -48),
        new THREE.Vector3(-15, 0.6, -42),
        
        // Infield (undulating chicane)
        new THREE.Vector3(-25, 1.2, -28),
        new THREE.Vector3(-35, 1.8, -12),
        new THREE.Vector3(-28, 1.4, 8),
        new THREE.Vector3(-18, 0.7, 22),
        new THREE.Vector3(-8, 0.2, 12),
        new THREE.Vector3(-6, 0.0, -10)
    ];

    const trackCurve = new THREE.CatmullRomCurve3(trackPoints, true);
    const trackLength = trackCurve.getLength();
    const repeatT = Math.round(trackLength / 6); // repeat texture every 6 units

    // Create Racetrack Mesh
    const trackGeo = createTrackGeometry(trackCurve, 300, 5, repeatT);
    const trackTexture = createTrackTexture();
    const trackRoughness = createTrackRoughnessTexture();

    const trackMat = new THREE.MeshStandardMaterial({
        map: trackTexture,
        roughnessMap: trackRoughness,
        metalness: 0.1,
        roughness: 0.8,
        side: THREE.DoubleSide
    });

    const trackMesh = new THREE.Mesh(trackGeo, trackMat);
    trackMesh.receiveShadow = true;
    scene.add(trackMesh);

    // Create Neon LED Edge Strips
    const leftNeon = createTrackEdgeStrip(trackCurve, 300, 5, 'left', 0x00f3ff); // Electric Cyan
    const rightNeon = createTrackEdgeStrip(trackCurve, 300, 5, 'right', 0x00f3ff);
    scene.add(leftNeon);
    scene.add(rightNeon);
    neonStripsRefs.push(leftNeon, rightNeon);

    // Create Starting Line Paint Grid Overlay
    const startLineGeo = new THREE.PlaneGeometry(5, 20); // 5 width, 20 length
    const startLineTex = createStartLineTexture();
    const startLineMat = new THREE.MeshStandardMaterial({
        map: startLineTex,
        transparent: true,
        roughness: 0.5,
        metalness: 0.1,
        depthWrite: false // prevent transparent z-fighting
    });
    const startLineMesh = new THREE.Mesh(startLineGeo, startLineMat);
    startLineMesh.rotation.x = -Math.PI / 2;
    startLineMesh.position.set(0, 0.01, 0); // raised slightly above road
    startLineMesh.receiveShadow = true;
    scene.add(startLineMesh);

    // Create Starting Gantry & Lights
    const gantryBulbs = createStartingGantry();
    initGantryAnimation(gantryBulbs);

    // Place Stadium Lights (Tower Spots)
    createStadiumLight(5, 7, -3, 0, 0.5, 0);       // tower 1 (lights up car & starting line from right)
    createStadiumLight(-5, 7, 12, 0, 0.5, 8);      // tower 2 (lights up track ahead from left)
    createStadiumLight(35, 9, 30, 45, 2.2, 35);    // tower 3 (lights up turn 1 curve)
    createStadiumLight(-20, 8, -30, -25, 1.2, -28); // tower 4 (lights up infield entrance)

    // Place Stadium Grandstands (Spectator Stands)
    createGrandstand(-11, -3, Math.PI / 2, 1.0);  // Stand 1: next to starting straight (left of car)
    createGrandstand(22, 52, Math.PI, 1.1);       // Stand 2: facing sweeping Turn 1
    createGrandstand(0, -54, 0, 0.95);            // Stand 3: facing the hairpin bend

    // Scatter Trees organically in clusters away from the racetrack
    const treePositions = [
        // Left Infield clusters
        { x: -25, z: -10, s: 1.1 },
        { x: -28, z: -16, s: 1.3 },
        { x: -33, z: -8, s: 0.9 },
        { x: -22, z: 4, s: 0.95 },
        { x: -31, z: 12, s: 1.15 },
        { x: -36, z: 1, s: 1.4 },
        { x: -40, z: -20, s: 1.0 },
        { x: -44, z: 15, s: 1.25 },
        
        // Right side forest clusters
        { x: 34, z: 24, s: 1.1 },
        { x: 39, z: 29, s: 1.35 },
        { x: 42, z: 17, s: 0.8 },
        { x: 55, z: 31, s: 1.2 },
        { x: 51, z: 9, s: 1.05 },
        { x: 53, z: -6, s: 0.9 },
        { x: 49, z: -21, s: 1.15 },
        
        // Hairpin outer forest
        { x: -6, z: -55, s: 1.2 },
        { x: 6, z: -57, s: 1.05 },
        { x: -13, z: -53, s: 0.85 },
        { x: 13, z: -54, s: 1.1 },
        { x: -19, z: -49, s: 1.35 },
        { x: 19, z: -50, s: 0.95 },
        
        // Far boundary background lines (makes environment feel deep)
        { x: -62, z: -32, s: 1.2 },
        { x: -68, z: 2, s: 1.45 },
        { x: -57, z: 32, s: 1.1 },
        { x: 67, z: -32, s: 1.35 },
        { x: 72, z: 2, s: 1.25 },
        { x: 62, z: 42, s: 1.05 },
        { x: 0, z: 62, s: 1.25 },
        { x: -16, z: 67, s: 1.15 },
        { x: 16, z: 64, s: 1.3 }
    ];

    treePositions.forEach(pos => {
        createTree(pos.x, pos.z, pos.s);
    });

    // Load Model
    loadCarModel();

    // Resize
    window.addEventListener('resize', onWindowResize);

    // Animate
    animate();
}

export function loadCarModel() {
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
            // rest the wheels perfectly on the track surface (y = 0)
            carModel.position.y = carModel.position.y - box.min.y;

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

export function createProceduralCar() {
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

export function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

export function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

/* RACETRACK ENVIRONMENT HELPERS */

function createTrackTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Dark grey asphalt base
    ctx.fillStyle = '#18181c';
    ctx.fillRect(0, 0, 512, 512);

    // Apply fine noise for asphalt gravel look
    const imgData = ctx.getImageData(0, 0, 512, 512);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        const x = (i / 4) % 512;
        if (x > 35 && x < 477) {
            const noise = (Math.random() - 0.5) * 12;
            data[i] = Math.min(255, Math.max(0, data[i] + noise));
            data[i+1] = Math.min(255, Math.max(0, data[i+1] + noise));
            data[i+2] = Math.min(255, Math.max(0, data[i+2] + noise));
        }
    }
    ctx.putImageData(imgData, 0, 0);

    // BMW M Sport striped curbs (White, Light Blue, Dark Blue, Red)
    const stripeHeight = 64; 
    const colors = [
        '#ffffff', // White
        '#009bdf', // M Light Blue
        '#2f338d', // M Dark Blue
        '#e3000f'  // M Red
    ];

    for (let y = 0; y < 512; y += stripeHeight) {
        const idx = Math.floor(y / stripeHeight) % 4;
        ctx.fillStyle = colors[idx];
        // Left Curb
        ctx.fillRect(0, y, 35, stripeHeight);
        // Right Curb
        ctx.fillRect(477, y, 35, stripeHeight);
    }

    // White boundary lines
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(35, 0, 4, 512);
    ctx.fillRect(473, 0, 4, 512);

    // Dashed center line (yellow)
    ctx.fillStyle = '#ffcc00';
    const dashLen = 32;
    const gapLen = 32;
    for (let y = 0; y < 512; y += dashLen + gapLen) {
        ctx.fillRect(254, y, 4, dashLen);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 16;
    return texture;
}

function createTrackRoughnessTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Asphalt is rough (0.9)
    ctx.fillStyle = '#e6e6e6';
    ctx.fillRect(0, 0, 512, 512);

    // Curbs and painted white lines are smoother (0.45)
    ctx.fillStyle = '#737373';
    ctx.fillRect(0, 0, 39, 512);
    ctx.fillRect(473, 0, 39, 512);
    ctx.fillRect(254, 0, 4, 512);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 16;
    return texture;
}

function createStartLineTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Transparent background
    ctx.clearRect(0, 0, 512, 512);

    // Checkered pattern across the center
    const checkSize = 16;
    ctx.fillStyle = '#ffffff';
    for (let x = 39; x < 473; x += checkSize * 2) {
        ctx.fillRect(x, 240, checkSize, checkSize);
        ctx.fillRect(x + checkSize, 256, checkSize, checkSize);
    }
    ctx.fillStyle = '#111111';
    for (let x = 39; x < 473; x += checkSize * 2) {
        ctx.fillRect(x + checkSize, 240, checkSize, checkSize);
        ctx.fillRect(x, 256, checkSize, checkSize);
    }

    // Grid boxes
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;

    // Pole position (Right side)
    ctx.strokeRect(270, 100, 150, 100);
    ctx.font = 'bold 36px Outfit, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', 345, 75);

    // Second position (Left side)
    ctx.strokeRect(92, 312, 150, 100);
    ctx.fillText('2', 167, 287);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

function createTrackGeometry(curve, N = 300, width = 5, repeatT = 50) {
    const vertices = [];
    const uvs = [];
    const indices = [];

    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= N; i++) {
        const tVal = i / N;
        const p = curve.getPointAt(tVal % 1.0);
        const tangent = curve.getTangentAt(tVal % 1.0).normalize();
        const binormal = new THREE.Vector3().crossVectors(tangent, up).normalize();

        const pLeft = p.clone().addScaledVector(binormal, width / 2);
        const pRight = p.clone().addScaledVector(binormal, -width / 2);

        vertices.push(pLeft.x, pLeft.y, pLeft.z);
        vertices.push(pRight.x, pRight.y, pRight.z);

        const v = tVal * repeatT;
        uvs.push(0, v);
        uvs.push(1, v);
    }

    for (let i = 0; i < N; i++) {
        const row1 = i * 2;
        const row2 = (i + 1) * 2;
        indices.push(row1, row1 + 1, row2);
        indices.push(row1 + 1, row2 + 1, row2);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    return geometry;
}

function createTrackEdgeStrip(curve, N = 300, width = 5, side = 'left', color = 0x00f3ff) {
    const vertices = [];
    const indices = [];

    const up = new THREE.Vector3(0, 1, 0);
    const stripWidth = 0.08;

    for (let i = 0; i <= N; i++) {
        const tVal = i / N;
        const p = curve.getPointAt(tVal % 1.0);
        const tangent = curve.getTangentAt(tVal % 1.0).normalize();
        const binormal = new THREE.Vector3().crossVectors(tangent, up).normalize();

        const offset = (width / 2) + 0.02;
        const center = side === 'left' ? p.clone().addScaledVector(binormal, offset) : p.clone().addScaledVector(binormal, -offset);

        const p1 = center.clone().addScaledVector(binormal, side === 'left' ? stripWidth : -stripWidth);
        const p2 = center.clone();

        vertices.push(p1.x, p1.y + 0.02, p1.z);
        vertices.push(p2.x, p2.y + 0.02, p2.z);
    }

    for (let i = 0; i < N; i++) {
        const row1 = i * 2;
        const row2 = (i + 1) * 2;
        indices.push(row1, row1 + 1, row2);
        indices.push(row1 + 1, row2 + 1, row2);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = new THREE.MeshBasicMaterial({
        color: color,
        side: THREE.DoubleSide
    });

    return new THREE.Mesh(geometry, material);
}

function createStartingGantry() {
    const gantryGroup = new THREE.Group();
    gantryGroup.position.set(0, 0, -8);

    const metalMat = new THREE.MeshStandardMaterial({
        color: 0x1c1c20,
        metalness: 0.9,
        roughness: 0.15
    });
    
    const bulbOffMat = new THREE.MeshStandardMaterial({
        color: 0x1f0000,
        roughness: 0.8
    });

    // Pillars
    const pillarGeo = new THREE.CylinderGeometry(0.12, 0.12, 5, 12);
    
    const leftPillar = new THREE.Mesh(pillarGeo, metalMat);
    leftPillar.position.set(-3.2, 2.5, 0);
    leftPillar.castShadow = true;
    leftPillar.receiveShadow = true;
    gantryGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, metalMat);
    rightPillar.position.set(3.2, 2.5, 0);
    rightPillar.castShadow = true;
    rightPillar.receiveShadow = true;
    gantryGroup.add(rightPillar);

    // Beams
    const beamGeo = new THREE.BoxGeometry(6.6, 0.2, 0.2);
    const topBeam = new THREE.Mesh(beamGeo, metalMat);
    topBeam.position.set(0, 5, 0);
    topBeam.castShadow = true;
    gantryGroup.add(topBeam);

    const midBeam = new THREE.Mesh(beamGeo, metalMat);
    midBeam.position.set(0, 4.4, 0);
    midBeam.castShadow = true;
    gantryGroup.add(midBeam);

    // Struts
    const strutGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8);
    for (let x = -2.8; x <= 2.8; x += 0.8) {
        const strut = new THREE.Mesh(strutGeo, metalMat);
        strut.position.set(x, 4.7, 0);
        strut.rotation.z = x < 0 ? Math.PI / 4 : -Math.PI / 4;
        strut.castShadow = true;
        gantryGroup.add(strut);
    }

    // Banner
    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 512;
    bannerCanvas.height = 128;
    const ctx = bannerCanvas.getContext('2d');
    
    ctx.fillStyle = '#0c0c0e';
    ctx.fillRect(0, 0, 512, 128);

    // BMW M colors bands left
    ctx.fillStyle = '#009bdf'; ctx.fillRect(10, 10, 10, 108);
    ctx.fillStyle = '#2f338d'; ctx.fillRect(20, 10, 10, 108);
    ctx.fillStyle = '#e3000f'; ctx.fillRect(30, 10, 10, 108);

    // BMW M colors bands right
    ctx.fillStyle = '#e3000f'; ctx.fillRect(472, 10, 10, 108);
    ctx.fillStyle = '#2f338d'; ctx.fillRect(482, 10, 10, 108);
    ctx.fillStyle = '#009bdf'; ctx.fillRect(492, 10, 10, 108);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M4 COMPETITION', 256, 64);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 3;
    ctx.strokeRect(50, 15, 412, 98);

    const bannerTexture = new THREE.CanvasTexture(bannerCanvas);
    bannerTexture.colorSpace = THREE.SRGBColorSpace;
    const bannerGeo = new THREE.BoxGeometry(4.8, 1.0, 0.08);
    const bannerMat = new THREE.MeshStandardMaterial({
        map: bannerTexture,
        metalness: 0.6,
        roughness: 0.2
    });
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, 4.7, 0.15);
    banner.castShadow = true;
    gantryGroup.add(banner);

    // Lights
    const lightBoxGeo = new THREE.BoxGeometry(0.5, 0.4, 0.2);
    const lightBulbGeo = new THREE.SphereGeometry(0.12, 16, 16);
    const darkHousingMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });

    const bulbs = [];

    for (let i = 0; i < 5; i++) {
        const xPos = -1.2 + i * 0.6;

        const housing = new THREE.Mesh(lightBoxGeo, darkHousingMat);
        housing.position.set(xPos, 3.9, 0.15);
        housing.castShadow = true;
        gantryGroup.add(housing);

        const bulb = new THREE.Mesh(lightBulbGeo, bulbOffMat);
        bulb.position.set(xPos, 3.9, 0.26);
        gantryGroup.add(bulb);
        bulbs.push(bulb);
    }

    scene.add(gantryGroup);
    return bulbs;
}

function initGantryAnimation(bulbs) {
    const bulbOffMat = new THREE.MeshStandardMaterial({ color: 0x1f0000, roughness: 0.8 });
    const bulbRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
    const bulbGreenMat = new THREE.MeshBasicMaterial({ color: 0x1eff1e });

    gantryBulbs = bulbs;

    gantryTimeline = gsap.timeline({ repeat: -1, repeatDelay: 6 });

    for (let i = 0; i < 5; i++) {
        gantryTimeline.to({}, {
            duration: 0.6,
            onStart: () => {
                bulbs[i].material = bulbRedMat;
            }
        });
    }

    gantryTimeline.to({}, {
        duration: 0.8,
        onStart: () => {
            bulbs.forEach(b => b.material = bulbGreenMat);
        }
    });

    gantryTimeline.to({}, {
        duration: 2.2,
        onStart: () => {
            bulbs.forEach(b => b.material = bulbOffMat);
        }
    });
}

function createStadiumLight(x, y, z, targetX, targetY, targetZ) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const poleMat = new THREE.MeshStandardMaterial({
        color: 0x222225,
        metalness: 0.85,
        roughness: 0.2
    });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.5 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const poleGeo = new THREE.CylinderGeometry(0.1, 0.16, y, 12);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = y / 2;
    pole.castShadow = true;
    pole.receiveShadow = true;
    group.add(pole);

    const headGeo = new THREE.BoxGeometry(1.2, 0.4, 0.6);
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = y + 0.1;
    head.castShadow = true;
    group.add(head);

    const targetVec = new THREE.Vector3(targetX, targetY, targetZ);
    const localTarget = targetVec.clone().sub(group.position);
    head.lookAt(localTarget.x, head.position.y, localTarget.z);

    const bulbGeo = new THREE.BoxGeometry(0.2, 0.2, 0.05);
    for (let lx = -0.4; lx <= 0.4; lx += 0.26) {
        const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
        bulbMesh.position.set(lx, y + 0.1, 0.31);
        bulbMesh.lookAt(targetVec);
        group.add(bulbMesh);
    }

    const spotLight = new THREE.SpotLight(0xffffff, 30);
    spotLight.position.set(x, y + 0.1, z);
    
    const lightTarget = new THREE.Object3D();
    lightTarget.position.copy(targetVec);
    scene.add(lightTarget);
    spotLight.target = lightTarget;

    spotLight.angle = Math.PI / 3.5;
    spotLight.penumbra = 0.4;
    spotLight.decay = 1.2;
    spotLight.distance = 50;
    
    spotLight.castShadow = true;
    spotLight.shadow.mapSize.width = 512;
    spotLight.shadow.mapSize.height = 512;
    spotLight.shadow.bias = -0.001;

    scene.add(spotLight);
    stadiumLightsRefs.push(spotLight);
    scene.add(group);
}

/* STADIUM & NATURE UPGRADE ENVIRONMENT HELPERS */

function createGrassTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Mossy dark turf green base
    ctx.fillStyle = '#142918';
    ctx.fillRect(0, 0, 512, 512);

    // Fine organic grass blades noise
    const imgData = ctx.getImageData(0, 0, 512, 512);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        const noise = (Math.random() - 0.5) * 16;
        data[i] = Math.min(255, Math.max(0, data[i] + noise * 0.4));
        data[i+1] = Math.min(255, Math.max(0, data[i+1] + noise));
        data[i+2] = Math.min(255, Math.max(0, data[i+2] + noise * 0.3));
    }
    ctx.putImageData(imgData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(15, 15);
    return texture;
}

function createSkyDome() {
    const textureLoader = new THREE.TextureLoader();
    textureLoader.load('/sky.png', (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        scene.background = texture;
        
        // Generate pre-filtered environment reflection map from the sky texture
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        scene.environment = pmremGenerator.fromEquirectangular(texture).texture;
        pmremGenerator.dispose();
    });
    
    // Fallback deep twilight color while loading
    scene.background = new THREE.Color(0x0a081a);
    
    // Recreate the starfield overlay
    createStarField();
}

function createTree(x, z, scale = 1.0) {
    const treeGroup = new THREE.Group();
    treeGroup.position.set(x, 0, z);

    // Trunk mesh
    const trunkHeight = 1.2 * scale;
    const trunkGeo = new THREE.CylinderGeometry(0.12 * scale, 0.2 * scale, trunkHeight, 8);
    const trunkMat = new THREE.MeshStandardMaterial({
        color: 0x3d2314, // natural wood brown
        roughness: 0.9,
        metalness: 0.05
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = trunkHeight / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    treeGroup.add(trunk);

    // Conical Foliage
    const foliageMat = new THREE.MeshStandardMaterial({
        color: 0x112d13 + (Math.random() > 0.5 ? 0x040804 : -0x030603), // natural color variance
        roughness: 0.85,
        metalness: 0.05
    });

    const coneGeo1 = new THREE.ConeGeometry(0.8 * scale, 1.5 * scale, 8);
    const cone1 = new THREE.Mesh(coneGeo1, foliageMat);
    cone1.position.y = trunkHeight + 0.5 * scale;
    cone1.castShadow = true;
    treeGroup.add(cone1);

    const coneGeo2 = new THREE.ConeGeometry(0.6 * scale, 1.2 * scale, 8);
    const cone2 = new THREE.Mesh(coneGeo2, foliageMat);
    cone2.position.y = trunkHeight + 1.2 * scale;
    cone2.castShadow = true;
    treeGroup.add(cone2);

    scene.add(treeGroup);
}

function createGrandstand(x, z, rotationY, scale = 1.0) {
    const standGroup = new THREE.Group();
    
    const metalMat = new THREE.MeshStandardMaterial({
        color: 0x2e3035,
        metalness: 0.8,
        roughness: 0.2
    });
    const concreteMat = new THREE.MeshStandardMaterial({
        color: 0x4d5059,
        roughness: 0.75
    });
    const seatColors = [0xe11d48, 0x1e40af, 0xfacc15]; // Red, blue, yellow racing stadium seats
    
    // Concrete rows (6 tiers ascending)
    const stepWidth = 12 * scale;
    const stepDepth = 0.6 * scale;
    const stepHeight = 0.4 * scale;

    for (let i = 0; i < 6; i++) {
        const boxGeo = new THREE.BoxGeometry(stepWidth, stepHeight, stepDepth);
        const step = new THREE.Mesh(boxGeo, concreteMat);
        step.position.set(0, (i + 0.5) * stepHeight, -i * stepDepth);
        step.castShadow = true;
        step.receiveShadow = true;
        standGroup.add(step);

        // Add 12 seats on this concrete step tier
        const seatGeo = new THREE.BoxGeometry(0.3 * scale, 0.2 * scale, 0.3 * scale);
        const seatMat = new THREE.MeshStandardMaterial({
            color: seatColors[i % seatColors.length],
            roughness: 0.5
        });
        
        const seatsNum = 12;
        const startX = -stepWidth / 2 + 0.5 * scale;
        const spacing = (stepWidth - 1.0 * scale) / (seatsNum - 1);
        for (let s = 0; s < seatsNum; s++) {
            const seat = new THREE.Mesh(seatGeo, seatMat);
            seat.position.set(startX + s * spacing, (i + 1) * stepHeight + 0.1 * scale, -i * stepDepth);
            seat.castShadow = true;
            standGroup.add(seat);
        }
    }

    // Concrete safety back wall
    const wallGeo = new THREE.BoxGeometry(stepWidth, 3 * scale, 0.2 * scale);
    const backWall = new THREE.Mesh(wallGeo, concreteMat);
    backWall.position.set(0, 1.5 * scale, -5.5 * stepDepth);
    backWall.castShadow = true;
    standGroup.add(backWall);

    // Slim pillars supporting the roof
    const pillarGeo = new THREE.CylinderGeometry(0.06 * scale, 0.06 * scale, 3.5 * scale, 8);
    const roofPillarL = new THREE.Mesh(pillarGeo, metalMat);
    roofPillarL.position.set(-stepWidth / 2 + 0.2 * scale, 1.75 * scale, 0);
    roofPillarL.castShadow = true;
    standGroup.add(roofPillarL);

    const roofPillarR = new THREE.Mesh(pillarGeo, metalMat);
    roofPillarR.position.set(stepWidth / 2 - 0.2 * scale, 1.75 * scale, 0);
    roofPillarR.castShadow = true;
    standGroup.add(roofPillarR);

    const roofPillarBL = new THREE.Mesh(pillarGeo, metalMat);
    roofPillarBL.position.set(-stepWidth / 2 + 0.2 * scale, 3.25 * scale, -5.5 * stepDepth);
    roofPillarBL.castShadow = true;
    standGroup.add(roofPillarBL);

    const roofPillarBR = new THREE.Mesh(pillarGeo, metalMat);
    roofPillarBR.position.set(stepWidth / 2 - 0.2 * scale, 3.25 * scale, -5.5 * stepDepth);
    roofPillarBR.castShadow = true;
    standGroup.add(roofPillarBR);

    // Metallic roof geometry
    const roofGeo = new THREE.BoxGeometry(stepWidth + 1 * scale, 0.1 * scale, 4.5 * scale);
    const roofMat = new THREE.MeshStandardMaterial({
        color: 0xcccccc,
        roughness: 0.35,
        metalness: 0.75
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(0, 3.8 * scale, -2.25 * stepDepth);
    roof.rotation.x = Math.PI / 16;
    roof.castShadow = true;
    standGroup.add(roof);

    // Positioning
    standGroup.position.set(x, 0, z);
    standGroup.rotation.y = rotationY;

    scene.add(standGroup);
}

export function setSkyMode(mode) {
    const textureLoader = new THREE.TextureLoader();
    const skyPath = mode === 'day' ? '/sky_day.png' : '/sky.png';

    textureLoader.load(skyPath, (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        scene.background = texture;
        
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        scene.environment = pmremGenerator.fromEquirectangular(texture).texture;
        pmremGenerator.dispose();
    });

    if (mode === 'day') {
        // Bright day lighting
        if (ambientLightRef) ambientLightRef.intensity = 0.8;
        if (dirLightRef) {
            dirLightRef.intensity = 1.5;
            dirLightRef.color.setHex(0xfffaed); // warm sun
        }
        
        // Match fog to blue sky horizon
        scene.fog.color.setHex(0xa8cbf0);
        
        // Turn off night stadium lights
        stadiumLightsRefs.forEach(light => {
            light.intensity = 0;
        });

        // Hide glowing neon strips
        neonStripsRefs.forEach(strip => {
            strip.visible = false;
        });

        // Hide stars
        if (starField) starField.visible = false;

        // Pause gantry countdown, turn off lights
        if (gantryTimeline) {
            gantryTimeline.pause();
        }
        const bulbOffMat = new THREE.MeshStandardMaterial({ color: 0x1f0000, roughness: 0.8 });
        gantryBulbs.forEach(b => {
            b.material = bulbOffMat;
        });

    } else {
        // Evening twilight lighting
        if (ambientLightRef) ambientLightRef.intensity = 0.08;
        if (dirLightRef) {
            dirLightRef.intensity = 0.4;
            dirLightRef.color.setHex(0xffffff); // moon/twilight
        }
        
        // Match fog to twilight horizon
        scene.fog.color.setHex(0x0a081a);
        
        // Turn on stadium lights
        stadiumLightsRefs.forEach(light => {
            light.intensity = 30;
        });

        // Show neon strips
        neonStripsRefs.forEach(strip => {
            strip.visible = true;
        });

        // Show stars
        if (starField) starField.visible = true;

        // Resume gantry lights countdown
        if (gantryTimeline) {
            gantryTimeline.play();
        }
    }
}

function createStarField() {
    const starsGeo = new THREE.BufferGeometry();
    const starsCount = 800;
    const starPositions = new Float32Array(starsCount * 3);
    
    for (let i = 0; i < starsCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random()); // upper hemisphere only
        const radius = 170 + Math.random() * 5;
        
        starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        starPositions[i * 3 + 1] = radius * Math.cos(phi);
        starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    
    const starsMat = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.25,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.8
    });
    
    starField = new THREE.Points(starsGeo, starsMat);
    scene.add(starField);
}
