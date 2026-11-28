/**
 * Account status page for students and companies (Phase 1).
 * The account state comes from GET /api/auth/me.
 */
(function () {
    'use strict';
    const { qs, api, esc, toast, session } = window.TB;
    const root = qs('#account-status');

    // This page needs a signed-in user.
    if (!session.token()) {
        window.location.replace(window.TB.url('login.html?reason=expired'));
        return;
    }

    const STATES = {
        member_active: {
            tone: '', icon: 'sparkles',
            title: (u) => `Welcome to TaskBridge, ${u.first_name || u.full_name}!`,
            text: 'Your student account is active. The student dashboard — where you will browse and apply to tasks — is coming in the next release.',
            steps: [['Account created', 'done'], ['Complete your portfolio', 'current'], ['Apply to your first task', ''], ['Get paid & grow', '']],
        },
        company_approved: {
            tone: '', icon: 'badge-check',
            title: (u) => `${u.company_name || 'Your company'} is approved`,
            text: 'Your company account is active and approved. The company dashboard — where you will publish tasks and review applications — is coming in the next release.',
            steps: [['Company registered', 'done'], ['Approved by TaskBridge', 'done'], ['Publish your first task', 'current'], ['Select talent & pay on completion', '']],
        },
        company_pending: {
            tone: 'pending', icon: 'hourglass',
            title: () => 'Your account is under review',
            text: 'Thank you for registering. Our team reviews every company before it can publish tasks. You will be able to publish as soon as your account is approved.',
            steps: [['Company registered', 'done'], ['Review by the TaskBridge team', 'current'], ['Publish your first task', ''], ['Select talent', '']],
        },
        company_rejected: {
            tone: 'rejected', icon: 'circle-x',
            title: () => 'Registration not approved',
            text: 'Unfortunately your company registration was not approved, so this account cannot publish tasks. If you think this is a mistake, please contact support@taskbridge.example.',
            steps: null,
        },
    };

    async function load() {
        try {
            const res = await api.get('auth/me');
            session.saveUser(res.data);
            window.TB.setCurrency(res.data.currency);
            if (res.data.role === 'admin') {
                window.location.replace(window.TB.url('admin/index.html'));
                return;
            }
            render(res.data);
            if (new URL(window.location.href).searchParams.get('welcome')) {
                toast.success(res.data.role === 'company' ? 'Registration received.' : 'Your account is ready.', { title: 'Welcome!' });
                window.TB.consumeParam('welcome');
            }
        } catch (error) {
            root.innerHTML = window.TB.errorState(error.message);
            root.querySelector('[data-retry]')?.addEventListener('click', load);
            window.TB.icons(root);
        }
    }

    function render(user) {
        const state = STATES[user.account_state] || STATES.member_active;
        const meta = user.role === 'company'
            ? [['Company', user.company_name], ['Representative', user.full_name], ['Email', user.email], ['Industry', user.company_industry]]
            : [['Name', user.full_name], ['Email', user.email], ['University', user.university || 'Not provided'], ['Member since', window.TB.date(user.created_at)]];

        root.innerHTML = `
            <article class="status-card">
                <div class="status-hero ${state.tone}">
                    <div class="status-icon"><i data-lucide="${state.icon}"></i></div>
                    <h1>${esc(state.title(user))}</h1>
                    <p>${esc(state.text)}</p>
                </div>
                <div class="status-body">
                    <dl class="status-meta">${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v || '—')}</dd></div>`).join('')}</dl>
                    ${state.steps ? `<ol class="timeline">${state.steps.map(([label, s]) => `
                        <li class="${s}"><span class="dot"><i data-lucide="${s === 'done' ? 'check' : s === 'current' ? 'arrow-right' : 'circle'}"></i></span>
                        <div><strong>${esc(label)}</strong><span class="muted">${s === 'done' ? 'Completed' : s === 'current' ? 'Next step' : 'Coming up'}</span></div></li>`).join('')}</ol>` : ''}
                    <div class="status-actions">
                        <a class="btn btn-outline" href="${window.TB.url('index.html')}"><i data-lucide="home"></i> Back to Home</a>
                        <button class="btn btn-dark" type="button" id="logout-btn"><i data-lucide="log-out"></i> Logout</button>
                    </div>
                </div>
            </article>`;
        window.TB.icons(root);
        qs('#logout-btn').addEventListener('click', logout);
    }

    async function logout(e) {
        const btn = e.currentTarget;
        window.TB.setLoading(btn, true);
        try {
            await api.post('auth/logout', undefined, { silentAuth: true });
        } catch (_) { /* even if the token already expired, sign out locally */ }
        session.clear();
        window.location.href = window.TB.url('login.html?reason=logout');
    }

    load();
})();
