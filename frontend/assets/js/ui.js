/**
 * Shared UI helpers: escaping, formatting, badges, avatars, pagination,
 * form error display and a small "list page" controller used by admin pages.
 */
(function () {
    'use strict';
    const TB = (window.TB = window.TB || {});

    /* ---------- Safety: always escape user content before inserting HTML ---------- */
    TB.esc = function (value) {
        if (value === null || value === undefined) return '';
        return String(value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    };
    const esc = TB.esc;

    /** Escapes text and keeps line breaks. */
    TB.multiline = (value) => (value ? esc(value).replace(/\n/g, '<br>') : '');

    TB.icons = function (root) {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' }, ...(root ? { root } : {}) });
        }
    };

    /* ---------- Formatting ---------- */
    // Platform currency (updated from the API after sign-in).
    TB.currency = (() => { try { return window.localStorage.getItem('tb_currency') || 'JOD'; } catch (_) { return 'JOD'; } })();
    TB.setCurrency = (c) => { if (!c) return; TB.currency = c; try { window.localStorage.setItem('tb_currency', c); } catch (_) { /* ignore */ } };

    TB.money = function (amount, { currency = TB.currency, compact = false } = {}) {
        const n = Number(amount || 0);
        if (compact && Math.abs(n) >= 10000) {
            return `${currency} ${new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)}`;
        }
        return `${currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };
    TB.number = (n) => Number(n || 0).toLocaleString('en-US');
    TB.percent = (n) => `${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;

    TB.date = function (value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
        if (!value) return '—';
        const d = new Date(value);
        return isNaN(d) ? '—' : d.toLocaleDateString('en-GB', opts);
    };
    TB.dateTime = (value) => {
        if (!value) return '—';
        const d = new Date(value);
        return isNaN(d) ? '—' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    };
    TB.timeAgo = function (value) {
        if (!value) return '';
        const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
        const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
        const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
        for (const [unit, size] of units) {
            if (Math.abs(seconds) >= size) return rtf.format(-Math.round(seconds / size), unit);
        }
        return 'just now';
    };
    TB.label = (value) => (value ? String(value).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '—');

    /* ---------- Status badges (text + colour, never colour alone) ---------- */
    const BADGE_TONES = {
        active: 'success', approved: 'success', accepted: 'success', completed: 'success', paid: 'success',
        suspended: 'danger', rejected: 'danger', failed: 'danger', cancelled: 'danger',
        pending: 'warning', submitted: 'warning', revision_requested: 'warning', received: 'info',
        open: 'info', in_progress: 'info', draft: '', inactive: '',
    };
    const BADGE_LABELS = {
        received: 'Payout pending', paid: 'Student paid', pending: 'Pending', in_progress: 'In progress',
        revision_requested: 'Revision requested',
    };
    TB.badge = function (status, { label, context } = {}) {
        if (!status) return '<span class="muted">—</span>';
        let text = label || BADGE_LABELS[status] || TB.label(status);
        if (context === 'payment' && status === 'pending') text = 'Awaiting company';
        return `<span class="badge ${BADGE_TONES[status] ?? ''}">${esc(text)}</span>`;
    };

    /* ---------- Avatars ---------- */
    TB.initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
    TB.avatar = function (name, url, { size = '', square = false } = {}) {
        const tone = 'tone-' + ((String(name || '').length % 5) + 1);
        const cls = `avatar ${size} ${square ? 'square' : ''} ${tone}`;
        if (url) return `<span class="${cls}"><img src="${esc(url)}" alt="" loading="lazy"></span>`;
        return `<span class="${cls}" aria-hidden="true">${esc(TB.initials(name))}</span>`;
    };

    /* ---------- Small helpers ---------- */
    TB.debounce = function (fn, wait = 350) {
        let t;
        return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
    };
    TB.qs = (sel, root = document) => root.querySelector(sel);
    TB.qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

    TB.setLoading = function (button, loading) {
        if (!button) return;
        button.classList.toggle('is-loading', loading);
        button.disabled = loading;
    };

    /** Renders a label/value grid used inside detail modals. */
    TB.detailGrid = function (rows) {
        return `<dl class="detail-grid">${rows
            .filter(Boolean)
            .map(([label, value, wide]) => `<div class="detail-item ${wide ? 'wide' : ''}"><dt>${esc(label)}</dt><dd>${value === '' || value === null || value === undefined ? '<span class="muted">—</span>' : value}</dd></div>`)
            .join('')}</dl>`;
    };
    TB.textBlock = (title, text) => `
        <section class="detail-block"><h4>${esc(title)}</h4>
            ${text ? `<div class="detail-text">${TB.multiline(text)}</div>` : '<p class="muted">Not provided.</p>'}
        </section>`;

    TB.emptyState = (title, text, icon = 'inbox') => `
        <div class="empty-state"><div class="empty-icon"><i data-lucide="${icon}"></i></div>
        <h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;

    TB.errorState = (message, withRetry = true) => `
        <div class="empty-state"><div class="empty-icon" style="background:var(--danger-soft);color:var(--danger)"><i data-lucide="wifi-off"></i></div>
        <h3>Could not load data</h3><p>${esc(message)}</p>
        ${withRetry ? '<button class="btn btn-outline btn-sm mt-16" type="button" data-retry>Try again</button>' : ''}</div>`;

    /* ---------- Form errors ---------- */
    TB.forms = {
        clearErrors(form) {
            form.querySelectorAll('.field.has-error').forEach((f) => f.classList.remove('has-error'));
            form.querySelectorAll('.field-error').forEach((e) => (e.textContent = ''));
            form.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
            const alert = form.querySelector('[data-form-alert]');
            if (alert) { alert.hidden = true; alert.textContent = ''; }
        },
        showErrors(form, errors = {}, message) {
            let first = null;
            Object.entries(errors).forEach(([name, messages]) => {
                const key = name.replace(/\.(\d+)\./, '[$1][').replace(/\.(\w+)$/, '[$1]');
                const input = form.querySelector(`[name="${name}"], [name="${key}"]`);
                const field = input?.closest('.field');
                const box = form.querySelector(`[data-error-for="${name}"]`) || field?.querySelector('.field-error');
                if (field) field.classList.add('has-error');
                if (input) { input.setAttribute('aria-invalid', 'true'); first = first || input; }
                if (box) box.textContent = Array.isArray(messages) ? messages[0] : messages;
            });
            const alert = form.querySelector('[data-form-alert]');
            const unmatched = Object.keys(errors).filter((n) => !form.querySelector(`[data-error-for="${n}"]`) && !form.querySelector(`[name="${n}"]`));
            if (alert && (message || unmatched.length)) {
                alert.textContent = unmatched.length ? errors[unmatched[0]][0] : message;
                alert.hidden = false;
            }
            first?.focus();
        },
        values(form) {
            const data = {};
            new FormData(form).forEach((value, key) => { data[key] = typeof value === 'string' ? value.trim() : value; });
            return data;
        },
    };

    /* ---------- Pagination ---------- */
    TB.renderPagination = function (container, meta, onPage) {
        if (!container) return;
        if (!meta || meta.total === 0) { container.innerHTML = ''; return; }
        const { current_page: page, last_page: last, from, to, total } = meta;
        const pages = [];
        for (let p = 1; p <= last; p++) {
            if (p === 1 || p === last || Math.abs(p - page) <= 1) pages.push(p);
            else if (pages[pages.length - 1] !== '…') pages.push('…');
        }
        container.innerHTML = `
            <p class="pagination-info">Showing <strong>${from}–${to}</strong> of <strong>${TB.number(total)}</strong></p>
            <nav class="pagination" aria-label="Pagination">
                <button class="page-btn" type="button" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous page"><i data-lucide="chevron-left"></i></button>
                ${pages.map((p) => p === '…'
                    ? '<span class="page-gap">…</span>'
                    : `<button class="page-btn ${p === page ? 'active' : ''}" type="button" data-page="${p}" ${p === page ? 'aria-current="page"' : ''}>${p}</button>`).join('')}
                <button class="page-btn" type="button" data-page="${page + 1}" ${page >= last ? 'disabled' : ''} aria-label="Next page"><i data-lucide="chevron-right"></i></button>
            </nav>`;
        container.querySelectorAll('[data-page]').forEach((btn) => btn.addEventListener('click', () => onPage(Number(btn.dataset.page))));
        TB.icons(container);
    };

    /**
     * Generic list controller for admin tables. Search, filters and pagination are
     * sent to the backend as query parameters (filtering happens on the server).
     */
    TB.listPage = function (config) {
        const tbody = TB.qs(config.tbody);
        const form = config.filters ? TB.qs(config.filters) : null;
        const pagination = TB.qs(config.pagination);
        const state = { page: 1, params: {}, data: null };
        let requestId = 0;

        // Initial filter values can come from the URL (e.g. quick actions: ?approval=pending).
        const url = new URL(window.location.href);
        if (form) {
            [...form.elements].forEach((el) => {
                if (el.name && url.searchParams.has(el.name)) el.value = url.searchParams.get(el.name);
            });
        }
        if (url.searchParams.get('page')) state.page = Number(url.searchParams.get('page')) || 1;

        function readParams() {
            const params = {};
            if (form) new FormData(form).forEach((v, k) => { if (String(v).trim() !== '') params[k] = String(v).trim(); });
            return params;
        }

        function syncUrl() {
            const next = new URL(window.location.href);
            [...next.searchParams.keys()].forEach((k) => { if (!['view', 'action'].includes(k)) next.searchParams.delete(k); });
            Object.entries(state.params).forEach(([k, v]) => next.searchParams.set(k, v));
            if (state.page > 1) next.searchParams.set('page', state.page);
            history.replaceState(null, '', next);
        }

        // The list can be a <tbody> (table rows) or any element holding cards.
        const isTable = tbody.tagName === 'TBODY';
        const wrap = (html) => (isTable ? `<tr><td colspan="${config.columns || 6}">${html}</td></tr>` : `<div class="card">${html}</div>`);

        function loadingRows() {
            if (!isTable) return Array.from({ length: config.perPage || 5 }, () => '<div class="card pay-card is-loading"><div class="skeleton" style="width:45%"></div><div class="skeleton" style="width:70%"></div></div>').join('');
            const cols = config.columns || 6;
            return Array.from({ length: 6 }, () => `<tr class="row-loading">${Array.from({ length: cols }, () => '<td><div class="skeleton"></div></td>').join('')}</tr>`).join('');
        }

        async function load() {
            const id = ++requestId;
            state.params = readParams();
            syncUrl();
            tbody.innerHTML = loadingRows();
            try {
                const res = await TB.api.get(config.endpoint, { ...state.params, page: state.page, per_page: config.perPage || 10 });
                if (id !== requestId) return; // a newer request is in flight
                state.data = res.data;
                const items = res.data.items || [];
                if (items.length === 0 && state.page > 1 && res.data.meta.last_page < state.page) {
                    state.page = res.data.meta.last_page || 1;
                    return load();
                }
                tbody.innerHTML = items.length
                    ? items.map(config.renderRow).join('')
                    : wrap(TB.emptyState(config.emptyTitle || 'No results found', Object.keys(state.params).length ? 'Try changing the search or filters.' : (config.emptyText || 'There is nothing here yet.'), config.emptyIcon || 'search'));
                TB.renderPagination(pagination, res.data.meta, (p) => { state.page = p; load(); (tbody.closest('.table-card') || tbody).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
                config.onData?.(res.data);
                TB.icons(tbody);
            } catch (error) {
                if (id !== requestId) return;
                tbody.innerHTML = wrap(TB.errorState(error.message));
                tbody.querySelector('[data-retry]')?.addEventListener('click', load);
                TB.icons(tbody);
                if (pagination) pagination.innerHTML = '';
            }
        }

        if (form) {
            const debounced = TB.debounce(() => { state.page = 1; load(); }, 350);
            form.addEventListener('input', (e) => { if (e.target.matches('input[type="search"], input[type="text"], input[type="number"]')) debounced(); });
            form.addEventListener('change', (e) => { if (e.target.matches('select, input[type="date"]')) { state.page = 1; load(); } });
            form.addEventListener('submit', (e) => { e.preventDefault(); state.page = 1; load(); });
            form.querySelector('[data-reset]')?.addEventListener('click', () => {
                form.reset();
                [...form.elements].forEach((el) => { if (el.tagName === 'SELECT') el.selectedIndex = 0; else if (el.type !== 'button') el.value = ''; });
                state.page = 1;
                load();
            });
        }

        // Row actions: <button data-action="view" data-id="5">
        tbody.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-action]');
            if (!btn || !config.actions?.[btn.dataset.action]) return;
            const item = state.data?.items?.find((i) => String(i.id) === btn.dataset.id);
            config.actions[btn.dataset.action](btn.dataset.id, item, btn);
        });

        load();
        return { reload: (resetPage = false) => { if (resetPage) state.page = 1; return load(); }, state };
    };

    /**
     * Icon-only action button (the text is kept for screen readers and as a tooltip).
     * tone: '' | 'primary' | 'success' | 'danger'
     */
    TB.iconBtn = (action, id, icon, label, tone = '') =>
        `<button class="icon-action ${tone}" type="button" data-action="${action}" data-id="${esc(id)}" title="${esc(label)}" aria-label="${esc(label)}"><i data-lucide="${icon}"></i></button>`;

    /** Table cell with a label that is shown when the table is stacked on small screens. */
    TB.td = (label, html, cls = '') => `<td data-label="${esc(label)}"${cls ? ` class="${cls}"` : ''}>${html}</td>`;

    /** Fills a <select> with options while keeping a first "All" option and the chosen value. */
    TB.fillSelect = function (select, options, { valueKey = 'id', labelKey = 'name' } = {}) {
        if (!select) return;
        const current = select.value || new URL(window.location.href).searchParams.get(select.name) || '';
        const first = select.options[0] ? select.options[0].outerHTML : '';
        select.innerHTML = first + options.map((o) => {
            const value = typeof o === 'object' ? o[valueKey] : o;
            const label = typeof o === 'object' ? o[labelKey] : TB.label(o);
            return `<option value="${esc(value)}">${esc(label)}</option>`;
        }).join('');
        select.value = current;
        if (select.value !== String(current)) select.selectedIndex = 0;
    };

    /** Removes ?view / ?action from the URL once handled. */
    TB.consumeParam = function (name) {
        const url = new URL(window.location.href);
        const value = url.searchParams.get(name);
        if (value !== null) { url.searchParams.delete(name); history.replaceState(null, '', url); }
        return value;
    };

    document.addEventListener('DOMContentLoaded', () => TB.icons());
})();
