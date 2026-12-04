// Material ripple + app bar elevation on scroll
document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.btn, .fab, .tab-nav-btn, .poll-interval-btn, .flag-chip, .theme-card');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2;
    const dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    el.appendChild(dot);
    dot.addEventListener('animationend', () => dot.remove());
});
const topbar = document.querySelector('.topbar');
if (topbar) {
    const onScroll = () => topbar.classList.toggle('scrolled', window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
}
// dock: highlight Главная / Ноды by scroll position
const dockItems = document.querySelectorAll('.di[data-dock]');
const nodesSection = document.getElementById('nodesSection');
if (dockItems.length && nodesSection) {
    const onDock = () => {
        const id = nodesSection.getBoundingClientRect().top < innerHeight * 0.4 ? 'nodesSection' : 'top';
        dockItems.forEach((d) => d.classList.toggle('on', d.dataset.dock === id));
    };
    window.addEventListener('scroll', onDock, { passive: true });
    onDock();
}
