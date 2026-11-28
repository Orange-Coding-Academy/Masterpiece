/**
 * Tasks monitoring: list with search / company / category / status / budget / deadline filters
 * and a full details modal (skill IDs are resolved to names by the API).
 */
window.TB.onAdminReady(function () {
    'use strict';
    const { qs, api, esc, modal, badge, date, money, number, iconBtn, td } = window.TB;

    window.TB.listPage({
        endpoint: 'admin/tasks',
        tbody: '#tasks-table',
        filters: '#tasks-filters',
        pagination: '#tasks-table-pagination',
        columns: 7,
        emptyTitle: 'No tasks found',
        emptyIcon: 'clipboard-list',
        renderRow: (t) => `
            <tr>
                ${td('Task', `<span class="cell-title" title="${esc(t.title)}">${esc(t.title)}</span>`)}
                ${td('Company', esc(t.company_name || '—'))}
                ${td('Budget', `<span class="money">${money(t.budget)}</span>`, 'text-right')}
                ${td('Applications', number(t.applications_count))}
                ${td('Assigned student', t.assigned_student ? esc(t.assigned_student) : '<span class="muted">Not assigned</span>')}
                ${td('Status', badge(t.status))}
                ${td('Actions', `<div class="row-actions">${iconBtn('view', t.id, 'eye', 'View task')}</div>`, 'text-right')}
            </tr>`,
        onData: (data) => {
            Object.entries(data.stats).forEach(([k, v]) => { const el = qs(`[data-stat="${k}"] [data-value]`); if (el) el.textContent = number(v); });
            window.TB.fillSelect(qs('#f-company'), data.filters.companies);
            window.TB.fillSelect(qs('#f-status'), data.filters.statuses);
        },
        actions: { view: (id) => openTask(id) },
    });

    const chips = (items, tone = '') => (items && items.length
        ? `<div class="chip-list">${items.map((i) => `<span class="chip ${tone}">${esc(typeof i === 'object' ? i.name : i)}</span>`).join('')}</div>`
        : '<span class="muted">—</span>');

    async function openTask(id) {
        const m = modal.open({ title: 'Task details', size: 'lg' });
        m.setLoading('Loading task…');
        try {
            const { data: t } = await api.get(`admin/tasks/${id}`);
            m.setTitle(t.title);
            m.setBody(`
                <div class="badges" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">
                    ${badge(t.status)}
                    ${t.payment ? badge(t.payment.status, { context: 'payment' }) : '<span class="badge no-dot">No payment yet</span>'}
                    <span class="badge no-dot">${esc(t.category || 'Uncategorized')}</span>
                </div>
                <div class="mini-stats">
                    <div class="mini-stat dark"><span>Budget</span><strong>${money(t.budget)}</strong></div>
                    <div class="mini-stat"><span>Applications</span><strong>${number(t.applications_count)}</strong></div>
                    <div class="mini-stat"><span>Estimated days</span><strong>${t.estimated_days ?? '—'}</strong></div>
                    <div class="mini-stat"><span>Deadline</span><strong style="font-size:16px">${date(t.deadline)}</strong></div>
                </div>
                ${window.TB.detailGrid([
                    ['Company', t.company ? `${esc(t.company.name)}<br><span class="muted">${esc(t.company.email)}</span>` : ''],
                    ['Assigned student', t.student ? `${esc(t.student.name)}<br><span class="muted">${esc(t.student.university || t.student.email)}</span>` : '<span class="muted">Not assigned yet</span>'],
                    ['Payment status', t.payment ? `${badge(t.payment.status, { context: 'payment' })} <span class="muted">· student receives ${money(t.payment.student_amount)}</span>` : '<span class="muted">No payment record</span>'],
                    ['Created', date(t.created_at)],
                    ['Required skills', chips(t.required_skills, 'purple'), true],
                    ['Required tools', chips(t.required_tools)],
                    ['Programming languages', chips(t.programming_languages)],
                ])}
                ${window.TB.textBlock('Description', t.description)}
                ${window.TB.textBlock('Requirements', t.requirements)}
                ${window.TB.textBlock('Expected deliverables', t.expected_deliverables)}
                ${window.TB.textBlock('Workflow instructions', t.workflow_instructions)}
                ${t.coding_example ? `<section class="detail-block"><h4>Coding example</h4><pre class="code-block">${esc(t.coding_example)}</pre></section>` : ''}
                ${t.submission_description ? window.TB.textBlock('Submission', t.submission_description) : ''}
                ${t.revision_feedback ? window.TB.textBlock('Revision feedback', t.revision_feedback) : ''}`);
            m.setFooter(`
                ${t.payment ? `<a class="btn btn-outline" href="${'payments.html?view=' + t.payment.id}"><i data-lucide="wallet"></i> View payment</a>` : ''}
                <a class="btn btn-outline" href="${'applications.html?task_id=' + t.id}"><i data-lucide="file-text"></i> View applications</a>
                <button class="btn btn-dark" type="button" data-close-modal>Close</button>`);
            m.footer.querySelector('[data-close-modal]').addEventListener('click', m.close);
        } catch (error) {
            m.setBody(window.TB.errorState(error.message, false));
            m.setFooter('');
        }
    }

    const viewId = window.TB.consumeParam('view');
    if (viewId) openTask(viewId);
});
