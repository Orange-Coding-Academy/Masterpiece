/**
 * TaskBridge landing page
 *  - sticky / mobile navigation
 *  - cinematic, scroll-driven hero story (GSAP + ScrollTrigger)
 *  - categories loaded from the public API
 *  - "How it works" tabs and scroll reveals
 */
(function () {
    'use strict';
    const { qs, qsa, esc } = window.TB;
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = () => window.matchMedia('(max-width: 760px)').matches;

    /* ------------------------------------------------------------------
       Navigation
       ------------------------------------------------------------------ */
    function initNav() {
        const nav = qs('#site-nav');
        const toggle = qs('.nav-toggle');
        const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 24);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });

        toggle.addEventListener('click', () => {
            const open = nav.classList.toggle('menu-open');
            toggle.setAttribute('aria-expanded', String(open));
            toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
            toggle.innerHTML = `<i data-lucide="${open ? 'x' : 'menu'}"></i>`;
            window.TB.icons(toggle);
        });
        qsa('#nav-links a').forEach((a) => a.addEventListener('click', () => {
            if (nav.classList.contains('menu-open')) toggle.click();
        }));
    }

    /* ------------------------------------------------------------------
       Decorative SVG details (stars and city windows)
       ------------------------------------------------------------------ */
    function decorateScene() {
        // Deterministic pseudo-random numbers so the sky looks the same on every visit.
        let seed = 7;
        const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

        const stars = qs('#stars');
        for (let i = 0; i < 70; i++) {
            const c = document.createElementNS(SVG_NS, 'circle');
            c.setAttribute('cx', (rand() * 1440).toFixed(1));
            c.setAttribute('cy', (rand() * 500).toFixed(1));
            c.setAttribute('r', (rand() * 1.4 + 0.3).toFixed(2));
            c.setAttribute('class', 'star');
            c.setAttribute('opacity', (rand() * 0.6 + 0.15).toFixed(2));
            stars.appendChild(c);
        }

        const windows = qs('#city-windows');
        qsa('#city rect').forEach((building) => {
            const x = +building.getAttribute('x'), y = +building.getAttribute('y');
            const w = +building.getAttribute('width'), h = +building.getAttribute('height');
            for (let wy = y + 12; wy < y + h - 14; wy += 16) {
                for (let wx = x + 8; wx < x + w - 8; wx += 12) {
                    if (rand() > 0.55) continue;
                    const r = document.createElementNS(SVG_NS, 'rect');
                    r.setAttribute('x', wx); r.setAttribute('y', wy);
                    r.setAttribute('width', 5); r.setAttribute('height', 7);
                    r.setAttribute('fill', rand() > 0.35 ? '#D7FF64' : '#D9CCFF');
                    windows.appendChild(r);
                }
            }
        });
    }

    /* ------------------------------------------------------------------
       Hero story
       ------------------------------------------------------------------ */
    function setMobileViewBox() {
        const svg = qs('.hero .scene');
        if (isMobile()) {
            svg.setAttribute('viewBox', '360 300 680 470');
            svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
        } else {
            svg.setAttribute('viewBox', '0 0 1440 900');
            svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
        }
    }

    /** One composed frame: the bridge is built and the graduate has arrived. */
    function staticHero() {
        const hero = qs('.hero');
        hero.classList.add('is-static');
        qs('#glow').setAttribute('opacity', '0.85');
        qs('#horizon-logo').setAttribute('opacity', '1');
        qs('#sky-dawn').setAttribute('opacity', '0.35');
        qs('#character').setAttribute('transform', 'translate(1080 600)');
        qsa('.seg-light').forEach((s) => s.setAttribute('opacity', '1'));
    }

    function initHero() {
        setMobileViewBox();

        if (reducedMotion || !window.gsap || !window.ScrollTrigger) {
            staticHero();
            return;
        }

        const gsap = window.gsap;
        gsap.registerPlugin(window.ScrollTrigger);
        const mobile = isMobile();

        // Gentle floating for the struggle cards (independent of scrolling).
        qsa('[data-struggle]').forEach((card, i) => {
            gsap.to(card, { y: i % 2 ? -10 : 10, duration: 2.4 + i * 0.3, repeat: -1, yoyo: true, ease: 'sine.inOut' });
        });
        gsap.from('[data-struggle]', { autoAlpha: 0, scale: 0.85, duration: 0.9, stagger: 0.12, ease: 'back.out(1.6)', delay: 0.3 });
        gsap.from('.hero-intro > *', { autoAlpha: 0, y: 24, duration: 0.9, stagger: 0.1, ease: 'power3.out' });

        // Prepare the bridge so it can be "built" while scrolling.
        const towers = qsa('.tower');
        towers.forEach((t) => { const len = 190; gsap.set(t, { strokeDasharray: len, strokeDashoffset: len }); });
        const cable = qs('#cable');
        const cableLen = cable.getTotalLength();
        gsap.set(cable, { strokeDasharray: cableLen, strokeDashoffset: cableLen });
        gsap.set('.tower-cap', { scale: 0, transformOrigin: '50% 50%' });
        gsap.set('.hanger', { scaleY: 0, transformOrigin: '50% 100%' });
        gsap.set('.seg', { autoAlpha: 0, y: 80, rotation: -8, transformOrigin: '50% 50%' });
        gsap.set(['.seg-label', '.seg-num'], { autoAlpha: 0 });
        gsap.set('#glow', { scale: 0.35, transformOrigin: '50% 50%', opacity: 0 });
        gsap.set('#glow-ring', { scale: 0.4, transformOrigin: '50% 50%', opacity: 0 });
        gsap.set('#horizon-logo', { scale: 0.5, transformOrigin: '50% 50%', opacity: 0 });
        gsap.set('#city-windows', { opacity: 0.12 });
        gsap.set(['#leg-front', '#leg-back', '#arm'], { transformOrigin: '50% 0%' });
        gsap.set('#leg-front', { rotation: -20 });
        gsap.set('#leg-back', { rotation: 20 });
        // The camera starts close to the graduate (centred), then pulls back to reveal the horizon.
        if (!mobile) gsap.set('#world', { x: 380, scale: 1.15, svgOrigin: '330 560' });
        // On phones the camera follows the story by panning instead of zooming.
        if (mobile) gsap.set('#character', { x: 390 });

        const steps = qsa('.hero-progress [data-step]');
        const tl = gsap.timeline({
            defaults: { ease: 'power2.out' },
            scrollTrigger: {
                trigger: '.hero',
                start: 'top top',
                end: () => '+=' + Math.round(window.innerHeight * (mobile ? 4.2 : 5.2)),
                scrub: 0.8,
                pin: '.hero-pin',
                anticipatePin: 1,
                invalidateOnRefresh: true,
                onUpdate: (self) => {
                    const t = self.progress * tl.duration();
                    const scene = t < 1.8 ? 1 : t < 3.4 ? 2 : t < 5.6 ? 3 : t < 9 ? 4 : 5;
                    steps.forEach((s) => s.classList.toggle('active', Number(s.dataset.step) === scene && self.progress > 0.01));
                    qs('.scroll-cue').style.opacity = self.progress > 0.02 ? 0 : 1;
                },
            },
        });

        const caption = (n) => qs(`[data-caption="${n}"]`);
        const swap = (from, to, at) => {
            tl.to(from, { autoAlpha: 0, y: -24, duration: 0.5, ease: 'power2.in' }, at);
            tl.fromTo(to, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.7 }, at + 0.4);
        };

        // Scene 1 — the struggle
        swap('[data-intro]', caption(1), 0.2);
        tl.to('[data-struggle]', { scale: 1.06, duration: 0.6, stagger: 0.05 }, 0.5);

        // Scene 2 — discovering TaskBridge: a lime light on the horizon
        tl.addLabel('discover', 1.6);
        tl.to('[data-struggle]', { autoAlpha: 0, scale: 0.7, x: (i) => (i % 2 ? 60 : -60), duration: 0.8, stagger: 0.08, ease: 'power2.in' }, 1.6);
        if (!mobile) tl.to('#world', { x: 0, scale: 1, svgOrigin: '330 560', duration: 1.8, ease: 'power1.inOut' }, 1.5);
        if (mobile) tl.to('#world', { x: -230, duration: 1.4, ease: 'power1.inOut' }, 1.6);
        tl.to('#glow', { opacity: 1, scale: 1, duration: 1.2, ease: 'power1.out' }, 1.9);
        tl.to('#glow-ring', { opacity: 0.8, scale: 1.6, duration: 1.2 }, 2.1);
        tl.to('#horizon-logo', { opacity: 1, scale: 1, duration: 0.8, ease: 'back.out(1.7)' }, 2.5);
        tl.to('#char-inner', { x: 4, duration: 0.6 }, 2.4); // the graduate turns toward the light
        swap(caption(1), caption(2), 1.9);

        // Scene 3 — the bridge assembles piece by piece
        tl.addLabel('build', 3.4);
        swap(caption(2), caption(3), 3.4);
        tl.to('#glow-ring', { opacity: 0, duration: 0.6 }, 3.4);
        if (mobile) tl.to('#world', { x: 0, duration: 1.0, ease: 'power1.inOut' }, 3.3);
        tl.to('.tower', { strokeDashoffset: 0, duration: 0.6, stagger: 0.15, ease: 'none' }, 3.5);
        tl.to('.tower-cap', { scale: 1, duration: 0.3, stagger: 0.15, ease: 'back.out(3)' }, 4.0);
        tl.to(cable, { strokeDashoffset: 0, duration: 0.8, ease: 'none' }, 3.9);
        tl.to('.seg', { autoAlpha: 1, y: 0, rotation: 0, duration: 0.55, stagger: 0.22, ease: 'back.out(1.4)' }, 3.9);
        tl.to('.hanger', { scaleY: 1, duration: 0.3, stagger: 0.08 }, 4.6);
        tl.to('.seg-label', { autoAlpha: 1, duration: 0.3, stagger: 0.15 }, 4.4);
        tl.to('.seg-num', { autoAlpha: 1, duration: 0.3, stagger: 0.15 }, 4.5);
        tl.to('#glow', { opacity: 0.75, duration: 0.8 }, 4.8);

        // Scene 4 — crossing the bridge while opportunities appear
        const walkStart = 5.8, walkDur = 3.1, startX = mobile ? 390 : 330, endX = 1080;
        swap(caption(3), caption(4), 5.6);
        tl.to('.seg-label, .seg-num', { autoAlpha: 0.35, duration: 0.4 }, 5.6);
        if (!mobile) tl.to('#world', { scale: 1.07, svgOrigin: '720 560', duration: walkDur, ease: 'none' }, walkStart);
        else tl.to('#world', { x: -90, duration: walkDur, ease: 'none' }, walkStart);
        tl.to('#character', { x: endX, duration: walkDur, ease: 'none' }, walkStart);
        tl.to('#leg-front', { rotation: 20, duration: walkDur / 14, repeat: 13, yoyo: true, ease: 'sine.inOut' }, walkStart);
        tl.to('#leg-back', { rotation: -20, duration: walkDur / 14, repeat: 13, yoyo: true, ease: 'sine.inOut' }, walkStart);
        tl.fromTo('#arm', { rotation: 14 }, { rotation: -14, duration: walkDur / 14, repeat: 13, yoyo: true, ease: 'sine.inOut' }, walkStart);
        tl.to('#char-inner', { y: -3, duration: walkDur / 28, repeat: 27, yoyo: true, ease: 'sine.inOut' }, walkStart);

        // Light up each stage as the graduate steps on it.
        qsa('.seg').forEach((seg, i) => {
            const center = 440 + (i + 0.5) * (560 / 6);
            const at = walkStart + walkDur * ((center - startX) / (endX - startX));
            tl.to(seg.querySelector('.seg-light'), { opacity: 1, duration: 0.25 }, at - 0.1);
            tl.to(seg.querySelector('.seg-top'), { fill: '#3B2D7A', duration: 0.25 }, at - 0.1);
            tl.to(seg.querySelectorAll('.seg-label, .seg-num'), { autoAlpha: 1, duration: 0.25 }, at - 0.1);
        });

        // Task cards: real opportunities offered by companies.
        qsa('[data-taskcard]').forEach((card, i, all) => {
            const at = walkStart + 0.2 + (walkDur - 0.6) * (i / all.length);
            tl.fromTo(card, { autoAlpha: 0, y: 30, scale: 0.92 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.5)' }, at);
            if (i < all.length - 2) tl.to(card, { autoAlpha: 0.4, scale: 0.96, duration: 0.4 }, at + 1.1);
        });

        // Scene 5 — reaching opportunity
        tl.addLabel('arrive', 9.0);
        swap(caption(4), caption(5), 9.0);
        tl.to('[data-taskcard]', { autoAlpha: 0, y: -20, duration: 0.5, stagger: 0.05 }, 9.0);
        tl.to('#sky-dawn', { opacity: mobile ? 0.35 : 0.55, duration: 1.3, ease: 'power1.inOut' }, 9.1);
        tl.to('#city-windows', { opacity: 1, duration: 1.0 }, 9.3);
        tl.to('#glow', { opacity: 1, scale: 1.25, duration: 1.2 }, 9.2);
        if (!mobile) tl.to('#world', { x: 70, scale: 1, svgOrigin: '720 560', duration: 1.4, ease: 'power1.inOut' }, 9.0);
        else tl.to('#world', { x: -170, duration: 1.4, ease: 'power1.inOut' }, 9.0);
        tl.to('#arm', { rotation: -160, duration: 0.5, ease: 'back.out(2)' }, 9.6); // a small celebration
        tl.to(['#leg-front', '#leg-back'], { rotation: 0, duration: 0.3 }, 9.2);
        tl.fromTo('[data-outcome]', { autoAlpha: 0, y: 26, scale: 0.92 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.16, ease: 'back.out(1.5)' }, 9.6);
        tl.to({}, { duration: 0.6 }); // hold the final frame briefly before un-pinning

        // Rebuild on orientation / breakpoint changes.
        let wasMobile = mobile;
        window.addEventListener('resize', window.TB.debounce(() => {
            if (isMobile() !== wasMobile) window.location.reload();
            wasMobile = isMobile();
        }, 300));
    }

    /* ------------------------------------------------------------------
       Categories (public API — active categories only)
       ------------------------------------------------------------------ */
    const CATEGORY_ICONS = {
        'web-development': 'code-2', 'mobile-development': 'smartphone', 'uiux-design': 'pen-tool',
        'graphic-design': 'palette', 'digital-marketing': 'megaphone', 'content-writing': 'pen-line',
        'data-analysis': 'bar-chart-3', 'video-editing': 'clapperboard', translation: 'languages',
        'business-research': 'search-check',
    };

    async function loadCategories() {
        const grid = qs('#category-grid');
        try {
            const res = await window.TB.api.get('categories', null, { silentAuth: true });
            const categories = res.data || [];
            if (!categories.length) {
                grid.innerHTML = `<div style="grid-column:1/-1">${window.TB.emptyState('Categories coming soon', 'Task categories will appear here once they are published.', 'layers')}</div>`;
            } else {
                grid.innerHTML = categories.map((c) => `
                    <article class="category-card reveal">
                        <span class="category-icon"><i data-lucide="${CATEGORY_ICONS[c.slug] || 'layers'}"></i></span>
                        <h3>${esc(c.name)}</h3>
                        <p>${esc(c.description || 'Professional tasks published by companies.')}</p>
                        <p class="category-meta"><i data-lucide="briefcase"></i>${c.open_tasks_count > 0 ? `${c.open_tasks_count} open task${c.open_tasks_count === 1 ? '' : 's'}` : 'New tasks published regularly'}</p>
                    </article>`).join('');
            }
            window.TB.icons(grid);
            observeReveals(grid);
        } catch (error) {
            grid.innerHTML = `<div style="grid-column:1/-1">${window.TB.errorState(error.message)}</div>`;
            grid.querySelector('[data-retry]')?.addEventListener('click', loadCategories);
            window.TB.icons(grid);
        }
    }

    /* ------------------------------------------------------------------
       How it works tabs (keyboard accessible)
       ------------------------------------------------------------------ */
    function initTabs() {
        const tabs = qsa('.how-tab');
        const select = (tab) => {
            tabs.forEach((t) => {
                const active = t === tab;
                t.classList.toggle('active', active);
                t.setAttribute('aria-selected', String(active));
                t.tabIndex = active ? 0 : -1;
                qs('#' + t.getAttribute('aria-controls')).hidden = !active;
            });
        };
        tabs.forEach((tab, i) => {
            tab.addEventListener('click', () => select(tab));
            tab.addEventListener('keydown', (e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
                select(next);
                next.focus();
            });
        });
    }

    /* ------------------------------------------------------------------
       Scroll reveals
       ------------------------------------------------------------------ */
    let observer;
    function observeReveals(root = document) {
        if (reducedMotion || !('IntersectionObserver' in window)) {
            qsa('.reveal', root).forEach((el) => el.classList.add('is-visible'));
            return;
        }
        observer = observer || new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
        qsa('.reveal:not(.is-visible)', root).forEach((el, i) => {
            el.style.transitionDelay = `${(i % 4) * 70}ms`;
            observer.observe(el);
        });
    }

    /** Signed-in visitors see a link to their account instead of Login / Get Started. */
    function initAccountLink() {
        const user = window.TB.session.user();
        const box = qs('#nav-actions');
        if (!user || !window.TB.session.token() || !box) return;
        box.innerHTML = `<a href="${window.TB.url(window.TB.session.homeFor(user))}" class="btn btn-primary btn-sm">My account <i data-lucide="arrow-right"></i></a>`;
        window.TB.icons(box);
    }

    document.addEventListener('DOMContentLoaded', () => {
        initAccountLink();
        initNav();
        decorateScene();
        initHero();
        initTabs();
        observeReveals();
        loadCategories();
    });
})();
