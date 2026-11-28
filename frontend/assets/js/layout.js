/**
 * Admin layout (shared by every page in /admin):
 *  - checks the saved token with GET /api/auth/me (only admins may stay)
 *  - builds the sidebar and header
 *  - collapsible sidebar, mobile drawer, profile dropdown, logout
 *
 * Page scripts start with TB.onAdminReady(() => { ... }) so they run only after the check.
 * The real protection is on the server: every /api/admin request is checked by Laravel.
 */
(function () {
    'use strict';
    const TB = window.TB;
    const { qs, qsa, api, esc, session } = TB;
    const html = document.documentElement;
    const page = document.body.dataset.page;

    const NAV = [
        ['Main', [['overview', 'Overview', 'layout-dashboard', 'index.html']]],
        ['Management', [
            ['members', 'Members', 'graduation-cap', 'members.html'],
            ['companies', 'Companies', 'building-2', 'companies.html'],
            ['categories', 'Categories', 'layers', 'categories.html'],
            ['skills', 'Skills', 'sparkles', 'skills.html'],
        ]],
        ['Marketplace', [
            ['tasks', 'Tasks', 'clipboard-list', 'tasks.html'],
            ['applications', 'Applications', 'file-text', 'applications.html'],
        ]],
        ['Finance', [['payments', 'Payments', 'wallet', 'payments.html']]],
        ['System', [['settings', 'Settings', 'settings', 'settings.html']]],
    ];
    const current = NAV.flatMap(([group, items]) => items.map((i) => [group, ...i])).find((i) => i[1] === page) || ['Main', 'overview', 'Overview'];
    const [section, , title] = current;
    document.title = `${title} · Admin · TaskBridge`;

    const LOGO = `
        <a href="index.html" class="logo on-dark sidebar-logo" aria-label="TaskBridge admin home">
            <svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true">
                <rect width="32" height="32" rx="9" fill="#1B2032"/><rect x=".5" y=".5" width="31" height="31" rx="8.5" fill="none" stroke="rgba(217,204,255,.18)"/>
                <path d="M6 21C11 11 21 11 26 21" fill="none" stroke="#D7FF64" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M5 21.5H27" stroke="#D9CCFF" stroke-width="2" stroke-linecap="round"/>
                <path d="M11 15.6V21.5M16 13.6V21.5M21 15.6V21.5" stroke="#8B5CF6" stroke-width="1.6" stroke-linecap="round"/>
            </svg><span>Task<span class="accent">Bridge</span></span></a>`;

    function renderSidebar() {
        qs('#sidebar').innerHTML = `
            <div class="sidebar-head">
                ${LOGO}
                <button class="sidebar-collapse" type="button" data-sidebar-collapse aria-label="Collapse sidebar" title="Collapse sidebar"><i data-lucide="panel-left-close"></i></button>
                <button class="sidebar-close" type="button" data-sidebar-close aria-label="Close menu"><i data-lucide="x"></i></button>
            </div>
            <nav class="sidebar-nav" aria-label="Admin navigation">
                ${NAV.map(([group, items]) => `
                    <p class="nav-group">${group}</p>
                    <ul>${items.map(([key, label, icon, href]) => `
                        <li><a href="${href}" class="nav-item ${key === page ? 'active' : ''}" ${key === page ? 'aria-current="page"' : ''} data-tooltip="${label}">
                            <i data-lucide="${icon}"></i><span>${label}</span></a></li>`).join('')}
                    </ul>`).join('')}
            </nav>
            <div class="sidebar-foot">
                <a href="settings.html" class="sidebar-profile" data-tooltip="Profile">
                    <span data-admin-avatar></span>
                    <span class="profile-text"><strong data-admin-name>Administrator</strong><small>Administrator</small></span>
                </a>
                <button type="button" class="nav-item logout" data-logout data-tooltip="Logout"><i data-lucide="log-out"></i><span>Logout</span></button>
            </div>`;
    }

    function renderHeader() {
        qs('#admin-header').innerHTML = `
            <button class="icon-btn menu-btn" type="button" data-sidebar-open aria-label="Open navigation" aria-controls="sidebar"><i data-lucide="menu"></i></button>
            <div class="header-title">
                <nav class="breadcrumb" aria-label="Breadcrumb">
                    <a href="index.html">Admin</a><i data-lucide="chevron-right"></i><span>${section}</span>
                    ${page !== 'overview' ? `<i data-lucide="chevron-right"></i><span aria-current="page">${title}</span>` : ''}
                </nav>
                <h1>${title}</h1>
            </div>
            <div class="header-actions">
                <span class="header-date"><i data-lucide="calendar"></i><span>${new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
                <div class="profile-menu">
                    <button class="profile-btn" type="button" aria-haspopup="menu" aria-expanded="false" data-profile-toggle>
                        <span data-admin-avatar></span><span class="profile-name" data-admin-first>Admin</span><i data-lucide="chevron-down"></i>
                    </button>
                    <div class="dropdown" role="menu" hidden data-profile-menu>
                        <div class="dropdown-head"><strong data-admin-name>Administrator</strong><span data-admin-email></span></div>
                        <a role="menuitem" href="settings.html"><i data-lucide="user-cog"></i> Profile &amp; settings</a>
                        <a role="menuitem" href="settings.html#commissions"><i data-lucide="badge-percent"></i> Commission rules</a>
                        <a role="menuitem" href="../index.html" target="_blank" rel="noopener"><i data-lucide="external-link"></i> View website</a>
                        <button role="menuitem" type="button" data-logout><i data-lucide="log-out"></i> Logout</button>
                    </div>
                </div>
            </div>`;
    }

    /** Fills the admin's name / avatar everywhere in the layout. */
    TB.showAdmin = function (user) {
        const name = user.full_name || user.name || 'Administrator';
        qsa('[data-admin-name]').forEach((el) => (el.textContent = name));
        qsa('[data-admin-first]').forEach((el) => (el.textContent = user.first_name || name));
        qsa('[data-admin-email]').forEach((el) => (el.textContent = user.email || ''));
        qsa('[data-admin-avatar]').forEach((el) => (el.innerHTML = TB.avatar(name, user.avatar_url, { size: 'sm' })));
    };

    function bindEvents() {
        const STORAGE_KEY = 'tb.sidebarCollapsed';
        try { if (window.localStorage.getItem(STORAGE_KEY) === '1') html.classList.add('sidebar-collapsed'); } catch (_) { /* ignore */ }
        qs('[data-sidebar-collapse]').addEventListener('click', (e) => {
            const collapsed = html.classList.toggle('sidebar-collapsed');
            try { window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0'); } catch (_) { /* ignore */ }
            e.currentTarget.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
        });

        const openBtn = qs('[data-sidebar-open]');
        const setDrawer = (open) => { html.classList.toggle('sidebar-open', open); openBtn.setAttribute('aria-expanded', String(open)); };
        openBtn.addEventListener('click', () => setDrawer(true));
        qsa('[data-sidebar-close]').forEach((el) => el.addEventListener('click', () => setDrawer(false)));
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && html.classList.contains('sidebar-open')) setDrawer(false); });
        qs('#sidebar .nav-item.active')?.scrollIntoView({ block: 'nearest' });

        const toggle = qs('[data-profile-toggle]');
        const menu = qs('[data-profile-menu]');
        const setMenu = (open) => { menu.hidden = !open; toggle.setAttribute('aria-expanded', String(open)); };
        toggle.addEventListener('click', (e) => { e.stopPropagation(); setMenu(menu.hidden); });
        document.addEventListener('click', (e) => { if (!menu.hidden && !e.target.closest('.profile-menu')) setMenu(false); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); toggle.focus(); } });

        qsa('[data-logout]').forEach((btn) => btn.addEventListener('click', async () => {
            btn.disabled = true;
            try { await api.post('auth/logout', undefined, { silentAuth: true }); } catch (_) { /* token already invalid */ }
            session.clear();
            window.location.href = TB.url('login.html?reason=logout');
        }));
    }

    renderSidebar();
    renderHeader();
    bindEvents();
    TB.icons();

    // Show what we already know while the token is being checked.
    const cached = session.user();
    if (cached) TB.showAdmin(cached);

    TB.adminReady = (async () => {
        if (!session.token()) {
            window.location.replace(TB.url('login.html?reason=expired'));
            return new Promise(() => {}); // never resolves: we are leaving the page
        }
        const res = await api.get('auth/me');
        if (res.data.role !== 'admin') {
            window.location.replace(TB.url(session.homeFor(res.data)));
            return new Promise(() => {});
        }
        session.saveUser(res.data);
        TB.setCurrency(res.data.currency);
        TB.showAdmin(res.data);
        document.body.classList.remove('is-guarding');
        return res.data;
    })();

    TB.onAdminReady = (fn) => TB.adminReady.then(fn).catch((error) => {
        document.body.classList.remove('is-guarding');
        TB.toast.fromError(error, 'Could not verify your session.');
    });
})();
