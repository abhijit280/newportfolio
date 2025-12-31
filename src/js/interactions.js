import * as THREE from 'three';
import { camera, scene, carModel } from './three-setup.js';

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

export function initInteractions() {
    window.addEventListener('click', onClick);
    window.addEventListener('mousemove', onMouseMove);
}

function onMouseMove(event) {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
}

function onClick(event) {
    if (!carModel) return;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObject(carModel, true);

    if (intersects.length > 0) {
        const object = intersects[0].object;
        console.log('Clicked on:', object.name);
        // Dispatch custom event or handle logic
        window.dispatchEvent(new CustomEvent('car-part-clicked', { detail: object }));
    }
}
