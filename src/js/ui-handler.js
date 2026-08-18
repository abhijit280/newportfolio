import { moveCamera, cameraViews } from './camera-controls.js';
import { setSkyMode } from './three-setup.js';

export function initUI() {
    // Sky Mode Toggle
    const skyToggleBtn = document.getElementById('sky-toggle-btn');
    if (skyToggleBtn) {
        let currentMode = 'evening';
        skyToggleBtn.addEventListener('click', () => {
            if (currentMode === 'evening') {
                setSkyMode('day');
                currentMode = 'day';
                skyToggleBtn.innerHTML = '🌙 Evening Mode';
                skyToggleBtn.style.borderColor = '#facc15';
                skyToggleBtn.style.color = '#facc15';
            } else {
                setSkyMode('evening');
                currentMode = 'evening';
                skyToggleBtn.innerHTML = '☀️ Day Mode';
                skyToggleBtn.style.borderColor = '#38bdf8';
                skyToggleBtn.style.color = '#38bdf8';
            }
        });
    }

    // Camera View Controls
    const viewButtons = document.querySelectorAll('.view-btn:not(#sky-toggle-btn)');
    viewButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const view = e.target.dataset.view;
            if (cameraViews[view]) {
                moveCamera(cameraViews[view].pos, cameraViews[view].target);
            }
        });
    });

    // Content Section Navigation
    // Content Section Navigation
    const navLinks = document.querySelectorAll('#sidebar a');
    const sections = document.querySelectorAll('.content-section');

    const sectionToView = {
        'home': 'home',
        'about': 'front',
        'education': 'front',
        'skills': 'interior',
        'projects': 'side',
        'contact': 'top'
    };

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.getAttribute('data-section');

            // Trigger Camera Move
            const view = sectionToView[targetId];
            if (view && cameraViews[view]) {
                moveCamera(cameraViews[view].pos, cameraViews[view].target);
            }

            // Update active link
            navLinks.forEach(l => l.classList.remove('active')); // Assuming we add .active style to links later if needed
            link.classList.add('active');

            // Show target section
            sections.forEach(section => {
                section.classList.remove('active');
                if (section.id === targetId) {
                    section.classList.add('active');
                }
            });
        });
    });

    // CTA Buttons
    const ctaButtons = document.querySelectorAll('.cta-btn[data-section]');
    ctaButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = btn.getAttribute('data-section');
            const targetLink = document.querySelector(`#sidebar a[data-section="${targetId}"]`);
            if (targetLink) targetLink.click();
        });
    });

    // Example: Listen for car part clicks
    window.addEventListener('car-part-clicked', (e) => {
        const partName = e.detail.name;
        showInfoPanel(partName);
    });
}

function showInfoPanel(partName) {
    const infoPanel = document.getElementById('info-panel');
    if (infoPanel) {
        infoPanel.textContent = `Selected: ${partName}`;
        infoPanel.classList.add('active');
        setTimeout(() => infoPanel.classList.remove('active'), 3000);
    }
}
