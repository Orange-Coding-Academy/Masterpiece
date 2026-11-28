/**
 * Toast notifications: TB.toast.success('Saved'), TB.toast.error(...), .info(), .warning()
 */
(function () {
    'use strict';

    const ICONS = { success: 'check', error: 'x', warning: 'alert-triangle', info: 'info' };
    const TITLES = { success: 'Success', error: 'Something went wrong', warning: 'Heads up', info: 'Info' };
    let region;

    function ensureRegion() {
        if (region) return region;
        region = document.createElement('div');
        region.className = 'toast-region';
        region.setAttribute('aria-live', 'polite');
        region.setAttribute('aria-atomic', 'false');
        document.body.appendChild(region);
        return region;
    }

    function show(type, message, { title, duration = 4800 } = {}) {
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.setAttribute('role', type === 'error' ? 'alert' : 'status');
        el.innerHTML = `
            <span class="toast-icon"><i data-lucide="${ICONS[type]}"></i></span>
            <div><div class="toast-title"></div><div class="toast-body"></div></div>
            <button class="toast-close" type="button" aria-label="Dismiss notification"><i data-lucide="x"></i></button>`;
        el.querySelector('.toast-title').textContent = title || TITLES[type];
        el.querySelector('.toast-body').textContent = message || '';
        ensureRegion().appendChild(el);
        window.TB.icons?.(el);

        requestAnimationFrame(() => el.classList.add('show'));

        let timer;
        const close = () => {
            clearTimeout(timer);
            el.classList.remove('show');
            setTimeout(() => el.remove(), 350);
        };
        el.querySelector('.toast-close').addEventListener('click', close);
        timer = setTimeout(close, duration);
        el.addEventListener('mouseenter', () => clearTimeout(timer));
        el.addEventListener('mouseleave', () => { timer = setTimeout(close, 2200); });
        return close;
    }

    window.TB = window.TB || {};
    window.TB.toast = {
        success: (m, o) => show('success', m, o),
        error: (m, o) => show('error', m, o),
        warning: (m, o) => show('warning', m, o),
        info: (m, o) => show('info', m, o),
        /** Shows the right toast for an ApiError (validation, network, server). */
        fromError(error, fallback = 'The request could not be completed.') {
            if (!error) return show('error', fallback);
            if (error.status === 0) return show('error', error.message, { title: 'Network error' });
            if (error.status === 422) return show('warning', error.message === 'Validation failed.' ? 'Please check the highlighted fields.' : error.message, { title: 'Validation error' });
            if (error.status === 409) return show('warning', error.message, { title: 'Action not allowed' });
            return show('error', error.message || fallback);
        },
    };
})();
