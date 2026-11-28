/**
 * Login and registration forms. Everything is submitted to the Laravel API with fetch;
 * validation messages come back from the server and are shown next to each field.
 */
(function () {
    'use strict';
    const { qs, qsa, api, forms, toast, esc, session } = window.TB;

    /* Already signed in? Go straight to the right page. */
    if (session.token() && (qs('#login-form') || qs('#register-form') || qs('.role-grid'))) {
        api.get('auth/me', null, { silentAuth: true })
            .then((res) => { session.saveUser(res.data); window.location.href = window.TB.url(session.homeFor(res.data)); })
            .catch(() => session.clear());
    }

    /* Messages for ?reason=expired|suspended|logout on the login page */
    const notice = qs('#login-notice');
    if (notice) {
        const reason = new URL(window.location.href).searchParams.get('reason');
        const NOTICES = {
            expired: ['info', 'clock', 'Your session has ended. Please sign in again.'],
            suspended: ['', 'shield-alert', 'Your account has been suspended. Please contact TaskBridge support.'],
            logout: ['success', 'check-circle-2', 'You have been signed out.'],
        };
        if (NOTICES[reason]) {
            const [tone, icon, text] = NOTICES[reason];
            notice.innerHTML = `<div class="form-alert ${tone}" role="status" style="margin-bottom:18px"><i data-lucide="${icon}"></i><span>${esc(text)}</span></div>`;
            window.TB.icons(notice);
        }
    }

    /* Show / hide password buttons */
    qsa('[data-toggle-password]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const input = qs('#' + btn.dataset.togglePassword);
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
            btn.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}"></i>`;
            window.TB.icons(btn);
        });
    });

    /* Password strength meter (visual hint only — the server validates) */
    const strength = qs('[data-strength]');
    const pwd = qs('#password');
    if (strength && pwd) {
        pwd.addEventListener('input', () => {
            const v = pwd.value;
            let level = 0;
            if (v.length >= 8) level++;
            if (/[a-z]/i.test(v) && /\d/.test(v)) level++;
            if (/[A-Z]/.test(v) && /[a-z]/.test(v)) level++;
            if (/[^A-Za-z0-9]/.test(v) || v.length >= 12) level++;
            strength.dataset.level = v ? Math.max(1, level) : 0;
        });
    }

    /* ---------------- Login ---------------- */
    const loginForm = qs('#login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            forms.clearErrors(loginForm);
            const button = loginForm.querySelector('[type="submit"]');
            const data = forms.values(loginForm);

            const errors = {};
            if (!data.email) errors.email = ['Please enter your email address.'];
            if (!data.password) errors.password = ['Please enter your password.'];
            if (Object.keys(errors).length) return forms.showErrors(loginForm, errors);

            window.TB.setLoading(button, true);
            try {
                const res = await api.post('auth/login', { email: data.email, password: data.password, remember: !!data.remember }, { silentAuth: true });
                session.save(res.data.token, res.data.user);
                const redirect = new URL(window.location.href).searchParams.get('redirect');
                // Only follow same-site paths back into the admin area, and only for admins.
                const target = redirect && redirect.startsWith('/') && !redirect.startsWith('//') && redirect.includes('/admin/') && res.data.user.role === 'admin'
                    ? window.location.origin + redirect
                    : window.TB.url(session.homeFor(res.data.user));
                window.location.href = target;
            } catch (error) {
                window.TB.setLoading(button, false);
                if (error.status === 422) {
                    forms.showErrors(loginForm, error.errors);
                } else if (error.status === 429) {
                    forms.showErrors(loginForm, {}, error.message);
                    const alert = loginForm.querySelector('[data-form-alert]');
                    alert.textContent = 'Too many login attempts. Please wait a minute before trying again.';
                    alert.hidden = false;
                } else {
                    const alert = loginForm.querySelector('[data-form-alert]');
                    alert.textContent = error.message;
                    alert.hidden = false;
                }
            }
        });
    }

    /* ---------------- Registration ---------------- */
    const registerForm = qs('#register-form');
    if (registerForm) {
        const isCompany = registerForm.dataset.role === 'company';

        if (isCompany) {
            loadCommission();

            const logo = qs('#company_logo');
            logo.addEventListener('change', () => {
                const file = logo.files[0];
                const preview = qs('#logo-preview');
                if (!file) { preview.innerHTML = '<i data-lucide="image"></i>'; window.TB.icons(preview); return; }
                if (file.size > 2 * 1024 * 1024) toast.warning('The logo must be 2 MB or smaller.');
                const img = document.createElement('img');
                img.alt = '';
                img.src = URL.createObjectURL(file);
                preview.replaceChildren(img);
            });
        }

        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            forms.clearErrors(registerForm);
            const button = registerForm.querySelector('[type="submit"]');

            const values = forms.values(registerForm);
            const errors = {};
            ['first_name', 'last_name', 'email', 'phone', 'password'].forEach((f) => { if (!values[f]) errors[f] = ['This field is required.']; });
            if (values.password && values.password !== values.password_confirmation) errors.password_confirmation = ['The passwords do not match.'];
            if (isCompany && !registerForm.commission_acknowledged.checked) errors.commission_acknowledged = ['Please confirm that you have read the commission policy.'];
            if (Object.keys(errors).length) return forms.showErrors(registerForm, errors);

            window.TB.setLoading(button, true);
            try {
                const body = new FormData(registerForm);
                if (!isCompany) body.delete('company_logo');
                if (body.get('company_logo') instanceof File && !body.get('company_logo').size) body.delete('company_logo');
                const res = await api.post('auth/register', body, { silentAuth: true });
                session.save(res.data.token, res.data.user);
                toast.success(res.message);
                window.location.href = window.TB.url('account.html?welcome=1');
            } catch (error) {
                window.TB.setLoading(button, false);
                if (error.status === 422) {
                    forms.showErrors(registerForm, error.errors);
                    toast.fromError(error);
                } else {
                    toast.fromError(error);
                }
            }
        });
    }

    /** Commission rules are always loaded from the database, never hard-coded. */
    async function loadCommission() {
        const list = qs('#commission-rules');
        const example = qs('#commission-example');
        try {
            const res = await api.get('commission-rules', null, { silentAuth: true });
            const { rules, examples, currency } = res.data;
            const money = (n) => window.TB.money(n, { currency });

            list.innerHTML = rules.length ? rules.map((r) => `
                <div class="rule-item">
                    <div><strong>${esc(r.name)}</strong><br>
                    <span>${r.max_amount === null ? `Tasks of ${money(r.min_amount)} or more` : `Tasks from ${money(r.min_amount)} to ${money(r.max_amount)}`}</span></div>
                    <span class="rule-pct">${window.TB.percent(r.percentage)}</span>
                </div>`).join('') : '<p>No commission rules are configured yet.</p>';

            const ex = examples[0];
            if (ex) {
                example.hidden = false;
                example.innerHTML = `
                    <span class="example-title">Example</span>
                    <div class="example-row"><span>Task budget</span><span>${money(ex.gross_amount)}</span></div>
                    <div class="example-row"><span>Platform commission (${window.TB.percent(ex.commission_percentage)})</span><span class="neg">− ${money(ex.commission_amount)}</span></div>
                    <div class="example-row total"><span>Student receives</span><span>${money(ex.student_amount)}</span></div>`;
            }
        } catch (error) {
            list.innerHTML = `<p>${esc(error.message)}</p>`;
        }
    }
})();
