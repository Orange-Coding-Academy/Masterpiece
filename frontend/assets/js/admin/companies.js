/**
 * Companies management: list, filters, details modal, approve / reject, suspend / reactivate.
 */
window.TB.onAdminReady(function () {
    'use strict';
    const { qs, api, esc, toast, modal, badge, avatar, date, money, number, iconBtn, td } = window.TB;

    const setStats = (stats) => Object.entries(stats).forEach(([k, v]) => {
        const el = qs(`[data-stat="${k}"] [data-value]`);
        if (el) el.textContent = number(v);
    });

    const approvalLabel = (s) => ({ pending: 'Pending review', approved: 'Approved', rejected: 'Rejected' }[s] || s);

    const list = window.TB.listPage({
        endpoint: 'admin/companies',
        tbody: '#companies-table',
        filters: '#companies-filters',
        pagination: '#companies-table-pagination',
        columns: 4,
        emptyTitle: 'No companies found',
        emptyIcon: 'building-2',
        renderRow: (c) => `
            <tr>
                ${td('Company', `<div class="cell-main">${avatar(c.company_name, c.logo_url, { square: true })}<strong>${esc(c.company_name)}</strong></div>`)}
                ${td('Approval', badge(c.approval_status, { label: approvalLabel(c.approval_status) }))}
                ${td('Account', badge(c.status))}
                ${td('Actions', `<div class="row-actions">
                    ${iconBtn('view', c.id, 'eye', 'View company')}
                    ${c.approval_status === 'pending'
                        ? iconBtn('approve', c.id, 'check', 'Approve company', 'success') + iconBtn('reject', c.id, 'x', 'Reject company', 'danger')
                        : ''}
                </div>`, 'text-right')}
            </tr>`,
        onData: (data) => setStats(data.stats),
        actions: {
            view: (id) => openCompany(id),
            approve: (id, item) => decide(id, item, 'approved'),
            reject: (id, item) => decide(id, item, 'rejected'),
        },
    });

    async function openCompany(id) {
        const m = modal.open({ title: 'Company details', size: 'lg' });
        m.setLoading('Loading company…');
        try {
            const { data: c } = await api.get(`admin/companies/${id}`);
            const website = c.company_website ? `<a href="${esc(c.company_website)}" target="_blank" rel="noopener noreferrer">${esc(c.company_website)}</a>` : '';
            m.setBody(`
                <div class="detail-header">
                    ${avatar(c.company_name, c.logo_url, { size: 'xl', square: true })}
                    <div><h3>${esc(c.company_name)}</h3><p class="sub">${esc(c.industry || 'Industry not specified')}</p>
                    <div class="badges">${badge(c.approval_status, { label: approvalLabel(c.approval_status) })}${badge(c.status)}</div></div>
                </div>
                <div class="mini-stats">
                    <div class="mini-stat"><span>Tasks published</span><strong>${number(c.tasks_count)}</strong></div>
                    <div class="mini-stat"><span>Completed tasks</span><strong>${number(c.completed_tasks_count)}</strong></div>
                    <div class="mini-stat"><span>Applications received</span><strong>${number(c.applications_received)}</strong></div>
                    <div class="mini-stat dark"><span>Total payments made</span><strong>${money(c.total_payments)}</strong></div>
                </div>
                ${window.TB.detailGrid([
                    ['Representative', esc(c.representative)],
                    ['Email', `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`],
                    ['Phone', esc(c.phone)],
                    ['Website', website],
                    ['Registered', date(c.created_at)],
                    ['Approval status', badge(c.approval_status, { label: approvalLabel(c.approval_status) })],
                ])}
                ${window.TB.textBlock('Company description', c.company_description)}`);

            const actions = [];
            if (c.approval_status !== 'approved') actions.push('<button class="btn btn-primary" type="button" data-do="approve"><i data-lucide="check"></i> Approve</button>');
            if (c.approval_status === 'pending') actions.push('<button class="btn btn-danger-soft" type="button" data-do="reject"><i data-lucide="x"></i> Reject</button>');
            actions.push(c.status === 'active'
                ? '<button class="btn btn-outline" type="button" data-do="suspend"><i data-lucide="ban"></i> Suspend account</button>'
                : '<button class="btn btn-outline" type="button" data-do="reactivate"><i data-lucide="rotate-ccw"></i> Reactivate account</button>');
            m.setFooter(`<button class="btn btn-ghost" type="button" data-do="close" style="margin-right:auto">Close</button>${actions.join('')}`);

            m.footer.addEventListener('click', async (e) => {
                const btn = e.target.closest('[data-do]');
                if (!btn) return;
                const action = btn.dataset.do;
                if (action === 'close') return m.close();
                const ok = action === 'approve' ? await decide(c.id, c, 'approved')
                    : action === 'reject' ? await decide(c.id, c, 'rejected')
                    : await accountStatus(c.id, c, action === 'suspend' ? 'suspended' : 'active');
                if (ok) m.close();
            });
        } catch (error) {
            m.setBody(window.TB.errorState(error.message, false));
            m.setFooter('');
        }
    }

    function decide(id, item, approval) {
        const name = item?.company_name || 'this company';
        const approving = approval === 'approved';
        return modal.confirm({
            title: approving ? `Approve ${name}?` : `Reject ${name}?`,
            message: approving
                ? 'The company will immediately be able to publish tasks on TaskBridge.'
                : 'The company will not be able to publish tasks. It will see a rejection message when it signs in.',
            confirmText: approving ? 'Approve company' : 'Reject company',
            tone: approving ? 'success' : 'danger',
            icon: approving ? 'badge-check' : 'circle-x',
            onConfirm: async () => {
                const res = await api.patch(`admin/companies/${id}/approval`, { approval_status: approval });
                toast.success(res.message);
                setStats(res.data.stats);
                list.reload();
            },
        });
    }

    function accountStatus(id, item, status) {
        const suspending = status === 'suspended';
        return modal.confirm({
            title: suspending ? 'Suspend company account?' : 'Reactivate company account?',
            message: suspending
                ? `${item.company_name} will be signed out and blocked until reactivated. Its approval status is not changed.`
                : `${item.company_name} will be able to sign in again.`,
            confirmText: suspending ? 'Suspend account' : 'Reactivate account',
            tone: suspending ? 'danger' : 'success',
            onConfirm: async () => {
                const res = await api.patch(`admin/companies/${id}/status`, { status });
                toast.success(res.message);
                setStats(res.data.stats);
                list.reload();
            },
        });
    }

    const viewId = window.TB.consumeParam('view');
    if (viewId) openCompany(viewId);
});
