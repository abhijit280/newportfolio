import gsap from 'gsap';

export function initCursor() {
    const cursor = document.getElementById('cursor');
    const follower = document.getElementById('cursor-follower');

    if (!cursor || !follower) return;

    // Hide default cursor
    document.body.style.cursor = 'none';

    // Initial position
    let mouseX = 0;
    let mouseY = 0;
    let posX = 0;
    let posY = 0;

    // Mouse move event
    document.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;

        // Move main cursor instantly
        gsap.to(cursor, {
            x: mouseX,
            y: mouseY,
            duration: 0.1,
            ease: 'power2.out'
        });

        // Move follower with delay
        gsap.to(follower, {
            x: mouseX,
            y: mouseY,
            duration: 0.6,
            ease: 'power2.out'
        });
    });

    // Hover effects
    const interactiveElements = document.querySelectorAll('a, button, .view-btn, .cta-btn, .contact-item');

    interactiveElements.forEach(el => {
        el.addEventListener('mouseenter', () => {
            cursor.classList.add('active');
            follower.classList.add('active');
            gsap.to(follower, { scale: 1.5, opacity: 0.5, duration: 0.3 });
        });

        el.addEventListener('mouseleave', () => {
            cursor.classList.remove('active');
            follower.classList.remove('active');
            gsap.to(follower, { scale: 1, opacity: 1, duration: 0.3 });
        });
    });
}
