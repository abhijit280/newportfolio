import gsap from 'gsap';
import { camera, controls } from './three-setup.js';

export function moveCamera(position, target, duration = 1.5) {
    gsap.to(camera.position, {
        x: position.x,
        y: position.y,
        z: position.z,
        duration: duration,
        ease: "power2.inOut",
        onUpdate: () => controls.update()
    });

    gsap.to(controls.target, {
        x: target.x,
        y: target.y,
        z: target.z,
        duration: duration,
        ease: "power2.inOut",
        onUpdate: () => controls.update()
    });
}

export const cameraViews = {
    home: { pos: { x: 3.5, y: 1.5, z: 3.5 }, target: { x: 0, y: 0.5, z: 0 } }, // Cinematic Hero View
    front: { pos: { x: 0, y: 1.2, z: 5 }, target: { x: 0, y: 0.5, z: 0 } },
    side: { pos: { x: -5, y: 1.2, z: 0 }, target: { x: 0, y: 0.5, z: 0 } },
    top: { pos: { x: 0, y: 10, z: -1.5 }, target: { x: 0, y: 0, z: 0 } },
    // Back-seat interior view: slightly left and higher to better frame the steering wheel
    interior: { pos: { x: -0.15, y: 1.60, z: -1.5 }, target: { x: -0.45, y: 1.0, z: 1.4 } }
};
