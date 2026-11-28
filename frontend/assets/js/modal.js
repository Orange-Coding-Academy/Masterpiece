/**
 * Reusable modal + confirmation dialog (replaces window.alert/confirm/prompt).
 *
 *   const m = TB.modal.open({ title, subtitle, size: 'lg', body: html, footer: html });
 *   m.setBody(html); m.close();
 *
 *   const ok = await TB.modal.confirm({ title, message, confirmText, tone: 'danger',
 *                                       onConfirm: async () => { ... } });
 */
(function () {
    'use strict';

    const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const stack = [];

    function open({ title = '', subtitle = '', size = '', body = '', footer = '', onClose, dismissible = true } = {}) {
        const previousFocus = document.activeElement;
        const root = document.createElement('div');
        root.className = 'modal-root';
        const titleId = 'modal-title-' + Math.random().toString(36).slice(2, 8);
        root.innerHTML = `
            <div class="modal-overlay" data-close></div>
            <div class="modal ${size ? 'size-' + size : ''}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
                <div class="modal-header">
                    <div><h2 id="${titleId}"></h2><div class="modal-sub"></div></div>
                    <button type="button" class="modal-close" data-close aria-label="Close dialog"><i data-lucide="x"></i></button>
                </div>
                <div class="modal-body"></div>
                <div class="modal-footer"></div>
            </div>`;
        root.querySelector('h2').textContent = title;
        const sub = root.querySelector('.modal-sub');
        subtitle ? (sub.textContent = subtitle) : sub.remove();

        const bodyEl = root.querySelector('.modal-body');
        const footerEl = root.querySelector('.modal-footer');
        const modalEl = root.querySelector('.modal');

        let closed = false;
        const api = {
            el: modalEl,
            body: bodyEl,
            footer: footerEl,
            setTitle(t) { root.querySelector('h2').textContent = t; },
            setBody(html) { bodyEl.innerHTML = html; window.TB.icons?.(bodyEl); },
            setFooter(html) { footerEl.innerHTML = html; footerEl.hidden = !html; window.TB.icons?.(footerEl); },
            setLoading(text = 'Loading…') { api.setBody(`<div class="modal-loading"><div class="spinner"></div><span>${window.TB.esc(text)}</span></div>`); },
            close() {
                if (closed) return;
                closed = true;
                root.classList.remove('open');
                document.removeEventListener('keydown', onKey);
                stack.splice(stack.indexOf(api), 1);
                setTimeout(() => {
                    root.remove();
                    if (!stack.length) document.body.style.overflow = '';
                    if (previousFocus && previousFocus.focus) previousFocus.focus();
                }, 250);
                onClose?.();
            },
        };

        api.setBody(body);
        api.setFooter(footer);

        function onKey(e) {
            if (stack[stack.length - 1] !== api) return;
            if (e.key === 'Escape' && dismissible) { e.preventDefault(); api.close(); }
            if (e.key === 'Tab') {
                // Keep keyboard focus inside the dialog.
                const items = [...modalEl.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
                if (!items.length) return;
                const first = items[0], last = items[items.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        }

        root.addEventListener('click', (e) => { if (dismissible && e.target.closest('[data-close]')) api.close(); });
        document.addEventListener('keydown', onKey);
        document.body.appendChild(root);
        document.body.style.overflow = 'hidden';
        stack.push(api);
        window.TB.icons?.(root);
        requestAnimationFrame(() => {
            root.classList.add('open');
            const target = modalEl.querySelector('[autofocus]') || modalEl.querySelector('.modal-body ' + FOCUSABLE) || modalEl.querySelector('.modal-close');
            target?.focus();
        });
        return api;
    }

    const TONE_ICONS = { danger: 'alert-triangle', success: 'check-circle-2', warning: 'alert-circle', info: 'info' };

    function confirm({ title, message, details = '', confirmText = 'Confirm', cancelText = 'Cancel', tone = 'info', icon, onConfirm } = {}) {
        return new Promise((resolve) => {
            const esc = window.TB.esc;
            let settled = false;
            const btnClass = tone === 'danger' ? 'btn-danger' : tone === 'success' ? 'btn-primary' : 'btn-dark';
            const m = open({
                size: 'sm',
                title: '',
                body: `
                    <div class="confirm-body">
                        <div class="confirm-icon ${tone}"><i data-lucide="${icon || TONE_ICONS[tone] || 'info'}"></i></div>
                        <div>
                            <h3>${esc(title)}</h3>
                            <p>${esc(message)}</p>
                            ${details ? `<div class="confirm-extra">${details}</div>` : ''}
                            <div class="form-alert mt-16" data-confirm-error hidden></div>
                        </div>
                    </div>`,
                footer: `
                    <button type="button" class="btn btn-outline" data-cancel>${esc(cancelText)}</button>
                    <button type="button" class="btn ${btnClass}" data-confirm><span>${esc(confirmText)}</span></button>`,
                onClose: () => { if (!settled) { settled = true; resolve(false); } },
            });
            m.el.querySelector('.modal-header').remove();
            m.el.setAttribute('aria-label', title);

            const confirmBtn = m.footer.querySelector('[data-confirm]');
            m.footer.querySelector('[data-cancel]').addEventListener('click', () => m.close());
            confirmBtn.addEventListener('click', async () => {
                if (!onConfirm) { settled = true; resolve(true); m.close(); return; }
                const errorBox = m.body.querySelector('[data-confirm-error]');
                errorBox.hidden = true;
                confirmBtn.classList.add('is-loading');
                try {
                    await onConfirm();
                    settled = true;
                    resolve(true);
                    m.close();
                } catch (error) {
                    confirmBtn.classList.remove('is-loading');
                    errorBox.textContent = error?.message || 'The action could not be completed.';
                    errorBox.hidden = false;
                }
            });
            setTimeout(() => confirmBtn.focus(), 60);
        });
    }

    window.TB = window.TB || {};
    window.TB.modal = { open, confirm };
})();
