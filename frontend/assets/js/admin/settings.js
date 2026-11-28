/**
 * Settings: admin profile, password and commission rules.
 */
window.TB.onAdminReady(function () {
    'use strict';
    const { qs, qsa, api, esc, toast, forms, money, avatar } = window.TB;

    /* ---------------- Section navigation highlight ---------------- */
    const links = qsa('.settings-nav a');
    const sections = qsa('.settings-section');
    const highlight = () => {
        let current = sections[0].id;
        sections.forEach((s) => { if (s.getBoundingClientRect().top < 160) current = s.id; });
        links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
    };
    window.addEventListener('scroll', highlight, { passive: true });

    /* ---------------- Profile ---------------- */
    const profileForm = qs('#profile-form');

    function fillProfile(p) {
        profileForm.first_name.value = p.first_name || '';
        profileForm.last_name.value = p.last_name || '';
        profileForm.elements.namedItem('name').value = p.name || '';
        profileForm.phone.value = p.phone || '';
        profileForm.email.value = p.email || '';
        profileForm.avatar.value = '';
        profileForm.remove_avatar.checked = false;
        qs('#remove-avatar-wrap').hidden = !p.avatar_url;
        qs('#avatar-preview').outerHTML = avatar(p.name, p.avatar_url, { size: 'xl' }).replace('<span class="avatar', '<span id="avatar-preview" class="avatar');
    }

    async function loadProfile() {
        try { fillProfile((await api.get('admin/settings/profile')).data); }
        catch (error) { toast.fromError(error, 'Could not load your profile.'); }
    }

    profileForm.avatar.addEventListener('change', () => {
        const file = profileForm.avatar.files[0];
        if (!file) return;
        const preview = qs('#avatar-preview');
        const img = document.createElement('img');
        img.alt = '';
        img.src = URL.createObjectURL(file);
        preview.replaceChildren(img);
    });

    profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        forms.clearErrors(profileForm);
        const btn = profileForm.querySelector('[type="submit"]');
        const body = new FormData(profileForm);
        if (!profileForm.avatar.files.length) body.delete('avatar');
        if (!profileForm.remove_avatar.checked) body.delete('remove_avatar');
        window.TB.setLoading(btn, true);
        try {
            const res = await api.put('admin/settings/profile', body);
            fillProfile(res.data);
            // Update the name and avatar in the sidebar and header right away.
            const user = { ...(window.TB.session.user() || {}), ...res.data, full_name: `${res.data.first_name} ${res.data.last_name}`.trim() };
            window.TB.session.saveUser(user);
            window.TB.showAdmin(user);
            toast.success(res.message);
        } catch (error) {
            if (error.status === 422) forms.showErrors(profileForm, error.errors);
            toast.fromError(error);
        } finally {
            window.TB.setLoading(btn, false);
        }
    });

    /* ---------------- Password ---------------- */
    const passwordForm = qs('#password-form');
    passwordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        forms.clearErrors(passwordForm);
        const v = forms.values(passwordForm);
        if (v.password !== v.password_confirmation) return forms.showErrors(passwordForm, { password_confirmation: ['The passwords do not match.'] });
        const btn = passwordForm.querySelector('[type="submit"]');
        window.TB.setLoading(btn, true);
        try {
            const res = await api.put('admin/settings/password', v);
            passwordForm.reset();
            toast.success(res.message);
        } catch (error) {
            if (error.status === 422) forms.showErrors(passwordForm, error.errors);
            toast.fromError(error);
        } finally {
            window.TB.setLoading(btn, false);
        }
    });

    /* ---------------- Commission rules ---------------- */
    const commissionForm = qs('#commission-form');
    const body = qs('#rules-body');
    let saved = [];
    let currency = window.TB.currency;

    const rowHtml = (r, i) => `
        <tr data-row="${i}">
            <td><input class="input" name="name" value="${esc(r.name)}" maxlength="255" aria-label="Rule name" required><p class="field-error" data-error-for="rules.${i}.name"></p></td>
            <td><input class="input" type="number" min="0" step="0.01" name="min_amount" value="${esc(r.min_amount ?? '')}" aria-label="Minimum amount" required><p class="field-error" data-error-for="rules.${i}.min_amount"></p></td>
            <td><input class="input" type="number" min="0" step="0.01" name="max_amount" value="${esc(r.max_amount ?? '')}" placeholder="No limit" aria-label="Maximum amount"><p class="field-error" data-error-for="rules.${i}.max_amount"></p></td>
            <td><div class="input-wrap"><input class="input" type="number" min="0" max="100" step="0.01" name="percentage" value="${esc(r.percentage ?? '')}" aria-label="Commission percentage" required style="padding-right:30px"><span style="position:absolute;right:12px;color:var(--muted)">%</span></div><p class="field-error" data-error-for="rules.${i}.percentage"></p></td>
            <td><label class="switch"><input type="checkbox" name="is_active" ${r.is_active ? 'checked' : ''} aria-label="Rule active"><span class="track"></span></label></td>
            <td><button class="btn btn-ghost btn-icon btn-sm" type="button" data-remove aria-label="Remove rule"><i data-lucide="trash-2"></i></button>${r.id ? `<input type="hidden" name="id" value="${r.id}">` : ''}</td>
        </tr>`;

    function render(rules) {
        body.innerHTML = rules.map(rowHtml).join('');
        window.TB.icons(body);
        update();
    }

    function readRules() {
        return qsa('tr[data-row]', body).map((tr) => {
            const get = (n) => tr.querySelector(`[name="${n}"]`);
            return {
                id: get('id') ? Number(get('id').value) : null,
                name: get('name').value.trim(),
                min_amount: get('min_amount').value === '' ? null : get('min_amount').value,
                max_amount: get('max_amount').value === '' ? null : get('max_amount').value,
                percentage: get('percentage').value === '' ? null : get('percentage').value,
                is_active: get('is_active').checked,
            };
        });
    }

    const cents = (v) => Math.round(Number(v || 0) * 100);

    /** Preview only (integer cents, half-up) — the server is the source of truth. */
    function preview() {
        const out = qs('#preview-result');
        const amount = cents(qs('#preview-amount').value);
        const rule = readRules().filter((r) => r.is_active && r.min_amount !== null)
            .find((r) => amount >= cents(r.min_amount) && (r.max_amount === null || amount <= cents(r.max_amount)));
        if (!rule || rule.percentage === null) {
            out.innerHTML = '<div class="breakdown-row"><span>No active rule covers this amount.</span></div>';
            return;
        }
        const bp = Math.round(Number(rule.percentage) * 100);
        const commission = Math.floor((amount * bp + 5000) / 10000);
        const fmt = (c) => money(c / 100, { currency });
        out.innerHTML = `
            <div class="breakdown-row"><span>Rule</span><strong style="font-family:var(--font-body)">${esc(rule.name || 'Unnamed rule')}</strong></div>
            <div class="breakdown-row"><span>Task amount</span><strong>${fmt(amount)}</strong></div>
            <div class="breakdown-row neg"><span>Commission (${window.TB.percent(rule.percentage)})</span><strong>− ${fmt(commission)}</strong></div>
            <div class="breakdown-row total"><span>Student receives</span><strong>${fmt(amount - commission)}</strong></div>`;
    }

    /** Coverage bar: shows each active range so gaps/overlaps are easy to spot. */
    function coverage() {
        const active = readRules().filter((r) => r.is_active && r.min_amount !== null).sort((a, b) => cents(a.min_amount) - cents(b.min_amount));
        const colors = ['#060C20', '#8B5CF6', '#D7FF64', '#D9CCFF', '#858BA0'];
        qs('#coverage').innerHTML = active.map((r, i) => `<span style="flex:${r.max_amount === null ? 2 : 1};background:${colors[i % colors.length]}" title="${esc(r.name)}"></span>`).join('');
    }

    function update() { preview(); coverage(); }

    async function loadRules() {
        try {
            const { data } = await api.get('admin/settings/commissions');
            currency = data.currency || currency;
            saved = data.rules;
            render(saved);
        } catch (error) {
            body.innerHTML = `<tr><td colspan="6">${window.TB.errorState(error.message, false)}</td></tr>`;
            window.TB.icons(body);
        }
    }

    body.addEventListener('input', update);
    body.addEventListener('change', update);
    qs('#preview-amount').addEventListener('input', preview);
    body.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove]');
        if (!btn) return;
        const rules = readRules();
        rules.splice(Number(btn.closest('tr').dataset.row), 1);
        render(rules);
    });
    qs('#add-rule').addEventListener('click', () => {
        const rules = readRules();
        rules.push({ id: null, name: '', min_amount: '', max_amount: '', percentage: '', is_active: true });
        render(rules);
        body.querySelector('tr:last-child [name="name"]').focus();
    });
    qs('#reset-rules').addEventListener('click', () => { forms.clearErrors(commissionForm); render(saved); });

    commissionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        forms.clearErrors(commissionForm);
        const btn = commissionForm.querySelector('[type="submit"]');
        window.TB.setLoading(btn, true);
        try {
            const res = await api.put('admin/settings/commissions', { rules: readRules() });
            saved = res.data.rules;
            render(saved);
            toast.success(res.message);
        } catch (error) {
            if (error.status === 422) {
                forms.showErrors(commissionForm, error.errors, error.errors.rules?.[0]);
                const alert = commissionForm.querySelector('[data-form-alert]');
                if (error.errors.rules) { alert.textContent = error.errors.rules[0]; alert.hidden = false; }
            }
            toast.fromError(error);
        } finally {
            window.TB.setLoading(btn, false);
        }
    });

    loadProfile();
    loadRules();
});
