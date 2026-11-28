/**
 * Payments & payouts.
 * Every amount shown here comes from the backend — the browser never calculates money.
 *
 * Status labels:
 *   pending  → "Awaiting company"   (company has not paid)
 *   received → "Payout pending"     (company paid, student not yet paid)
 *   paid     → "Student paid"
 *   failed   → "Failed"
 */
window.TB.onAdminReady(function () {
    'use strict';
    const { qs, api, esc, toast, modal, badge, date, dateTime, money, number } = window.TB;

    const statusBadge = (s) => badge(s, { context: 'payment' });

    /* ---------------- Summary cards ---------------- */
    async function loadSummary() {
        try {
            const { data } = await api.get('admin/payments/summary');
            const c = data.cards;
            const card = (key, icon, label, value, sub) => {
                qs(`[data-fin="${key}"]`).innerHTML = `
                    <div class="kpi-top"><div><p class="kpi-label">${esc(label)}</p><p class="kpi-value">${value}</p></div><span class="kpi-icon"><i data-lucide="${icon}"></i></span></div>
                    <p class="kpi-sub">${sub}</p>`;
            };
            card('revenue', 'badge-percent', 'Platform commission revenue', money(c.commission_revenue), 'Only the commission is platform revenue');
            card('gross', 'arrow-down-to-line', 'Total gross payments received', money(c.gross_received), 'Transaction volume paid by companies');
            card('outstanding', 'hourglass', 'Outstanding student payouts', money(c.outstanding_payouts), `${number(c.outstanding_payouts_count)} payout(s) ready to process`);
            card('paid', 'hand-coins', 'Completed student payouts', money(c.payouts_completed), `${number(c.payouts_completed_count)} student(s) paid`);
            window.TB.icons(qs('#finance-cards'));
        } catch (error) {
            toast.fromError(error, 'Could not load the financial summary.');
        }
    }

    /* ---------------- Payment cards (5 per page) ---------------- */
    const amount = (label, value, cls = '') => `<div class="pay-amount ${cls}"><span>${label}</span><strong>${value}</strong></div>`;

    const list = window.TB.listPage({
        endpoint: 'admin/payments',
        tbody: '#payments-list',
        filters: '#payments-filters',
        pagination: '#payments-list-pagination',
        perPage: 5,
        emptyTitle: 'No payments found',
        emptyIcon: 'wallet',
        renderRow: (p) => `
            <article class="card pay-card">
                <div class="pay-info">
                    <strong class="pay-title" title="${esc(p.task_title)}">${esc(p.task_title || '—')}</strong>
                    <span class="pay-parties"><i data-lucide="building-2"></i>${esc(p.company_name || '—')}<i data-lucide="arrow-right"></i><i data-lucide="graduation-cap"></i>${esc(p.student_name || '—')}</span>
                </div>
                <div class="pay-amounts">
                    ${amount('Gross', money(p.gross_amount))}
                    ${amount(`Commission ${window.TB.percent(p.commission_percentage)}`, money(p.commission_amount), 'neg')}
                    ${amount('Student net', money(p.student_amount), 'net')}
                </div>
                <div class="pay-status">
                    ${statusBadge(p.status)}
                    <small class="muted">${p.paid_at ? 'Paid out' : p.received_at ? 'Received' : 'Created'} ${date(p.paid_at || p.received_at || p.created_at)}</small>
                </div>
                <div class="row-actions">
                    ${window.TB.iconBtn('view', p.id, 'eye', 'View payment')}
                    ${p.can_payout ? window.TB.iconBtn('payout', p.id, 'send', 'Pay student', 'primary') : ''}
                </div>
            </article>`,
        onData: (data) => window.TB.fillSelect(qs('#f-company'), data.filters.companies),
        actions: {
            view: (id) => openPayment(id),
            payout: (id) => openPayment(id, { payout: true }),
        },
    });

    function refreshAll() {
        list.reload();
        loadSummary();
    }

    /* ---------------- Details + actions ---------------- */
    async function openPayment(id, { payout = false } = {}) {
        const m = modal.open({ title: 'Payment details', size: 'lg' });
        m.setLoading('Loading payment…');
        let p;
        try {
            p = (await api.get(`admin/payments/${id}`)).data;
        } catch (error) {
            m.setBody(window.TB.errorState(error.message, false));
            m.setFooter('');
            return;
        }

        const companyStep = p.status === 'pending' ? ['Awaiting company payment', 'warning']
            : p.status === 'failed' ? ['Payment failed', 'danger'] : ['Received', 'success'];
        const payoutStep = p.status === 'paid' ? ['Paid to student', 'success']
            : p.status === 'received' ? ['Ready for payout', 'info'] : ['Not yet eligible', ''];

        m.setTitle(p.task?.title || 'Payment details');
        m.setBody(`
            <div class="grid-2 even" style="gap:20px">
                <div>
                    <div class="breakdown" aria-label="Financial breakdown">
                        <div class="breakdown-row"><span>Gross task amount</span><strong>${money(p.gross_amount)}</strong></div>
                        <div class="breakdown-row neg"><span>Platform commission (${window.TB.percent(p.commission_percentage)})</span><strong>− ${money(p.commission_amount)}</strong></div>
                        <div class="breakdown-row total"><span>Student net amount</span><strong>${money(p.student_amount)}</strong></div>
                    </div>
                    <p class="hint mt-8">Applied rule: ${p.applied_rule_name ? `<strong>${esc(p.applied_rule_name)}</strong> · ` : ''}${window.TB.percent(p.commission_percentage)} stored on this payment. Later rule changes never alter it.</p>
                    <div class="status-steps">
                        <div class="status-step"><span>Company payment</span>${badge(companyStep[0] === 'Received' ? 'approved' : p.status, { label: companyStep[0] })}<small>${p.received_at ? dateTime(p.received_at) : '—'}</small></div>
                        <div class="status-step"><span>Student payout</span>${badge(p.status === 'paid' ? 'paid' : p.status === 'received' ? 'received' : 'draft', { label: payoutStep[0] })}<small>${p.paid_at ? dateTime(p.paid_at) : '—'}</small></div>
                    </div>
                </div>
                <div>
                    ${window.TB.detailGrid([
                        ['Task', `${esc(p.task?.title)}<br><span class="muted">${esc(p.task?.category || 'Uncategorized')} · ${badge(p.task?.status)}</span>`, true],
                        ['Company', `${esc(p.company?.name)}<br><span class="muted">${esc(p.company?.email)}</span>`, true],
                        ['Student', `${esc(p.student?.name)}<br><span class="muted">${esc(p.student?.university || p.student?.email)}</span>`, true],
                        ['Created', dateTime(p.created_at)],
                        ['Last updated', dateTime(p.updated_at)],
                        ['Provider reference', p.stripe_payment_intent_id ? `<span class="mono">${esc(p.stripe_payment_intent_id)}</span>` : '<span class="muted">None (demo data)</span>', true],
                    ])}
                </div>
            </div>
            ${p.status === 'received' || p.status === 'pending' ? `<div class="demo-note"><i data-lucide="flask-conical"></i><span><strong>Demo mode:</strong> payouts and company payments here are simulated. The database is updated exactly as in a real flow, but no real money is transferred.</span></div>` : ''}`);

        const footer = ['<button class="btn btn-ghost" type="button" data-do="close" style="margin-right:auto">Close</button>'];
        if (p.can_confirm) footer.push('<button class="btn btn-outline" type="button" data-do="confirm"><i data-lucide="flask-conical"></i> Simulate company payment</button>');
        if (p.can_payout) footer.push('<button class="btn btn-primary" type="button" data-do="payout"><i data-lucide="send"></i> Pay Student</button>');
        if (p.status === 'paid') footer.push('<button class="btn btn-success-soft" type="button" disabled><i data-lucide="check"></i> Student paid</button>');
        m.setFooter(footer.join(''));

        m.footer.addEventListener('click', async (e) => {
            const btn = e.target.closest('[data-do]');
            if (!btn) return;
            if (btn.dataset.do === 'close') return m.close();
            if (btn.dataset.do === 'payout' && await confirmPayout(p)) m.close();
            if (btn.dataset.do === 'confirm' && await confirmReceived(p)) m.close();
        });

        if (payout && p.can_payout) {
            if (await confirmPayout(p)) m.close();
        }
    }

    function confirmPayout(p) {
        return modal.confirm({
            title: 'Pay student? (demo payout)',
            message: 'Please confirm the payout below. In Phase 1 this is a simulated payout: the payment is marked as paid, but no real money is transferred.',
            details: `
                <div class="breakdown" style="padding:14px">
                    <div class="breakdown-row"><span>Student</span><strong style="font-family:var(--font-body)">${esc(p.student?.name || p.student_name)}</strong></div>
                    <div class="breakdown-row"><span>Task</span><strong style="font-family:var(--font-body);text-align:right">${esc(p.task?.title || p.task_title)}</strong></div>
                    <div class="breakdown-row"><span>Gross amount</span><strong>${money(p.gross_amount)}</strong></div>
                    <div class="breakdown-row neg"><span>Platform commission</span><strong>− ${money(p.commission_amount)}</strong></div>
                    <div class="breakdown-row total"><span>Final student payout</span><strong>${money(p.student_amount)}</strong></div>
                </div>`,
            confirmText: 'Confirm payout',
            tone: 'success',
            icon: 'hand-coins',
            onConfirm: async () => {
                const res = await api.post(`admin/payments/${p.id}/payout`);
                toast.success(res.message, { title: 'Payout recorded' });
                refreshAll();
            },
        });
    }

    function confirmReceived(p) {
        return modal.confirm({
            title: 'Simulate company payment?',
            message: 'Demo only. In production this step is triggered by the payment provider after the company pays. The commission will be calculated by the server from the current active rules and stored on this payment.',
            confirmText: 'Mark as received',
            tone: 'warning',
            icon: 'flask-conical',
            onConfirm: async () => {
                const res = await api.post(`admin/payments/${p.id}/confirm-received`);
                toast.success(res.message);
                refreshAll();
            },
        });
    }

    loadSummary();
    const viewId = window.TB.consumeParam('view');
    if (viewId) openPayment(viewId);
});
