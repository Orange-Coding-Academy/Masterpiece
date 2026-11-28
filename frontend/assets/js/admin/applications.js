/**
 * Applications monitoring (read-only for administrators).
 */
window.TB.onAdminReady(function () {
    'use strict';
    const { qs, api, esc, modal, badge, date, dateTime, money, number, avatar, iconBtn, td } = window.TB;

    window.TB.listPage({
        endpoint: 'admin/applications',
        tbody: '#applications-table',
        filters: '#applications-filters',
        pagination: '#applications-table-pagination',
        columns: 4,
        emptyTitle: 'No applications found',
        emptyIcon: 'file-text',
        renderRow: (a) => `
            <tr>
                ${td('Student', `<div class="cell-main">${avatar(a.student_name, a.student_avatar_url)}<strong>${esc(a.student_name || 'Unknown')}</strong></div>`)}
                ${td('Task', `<span class="cell-title" title="${esc(a.task_title)}">${esc(a.task_title || '—')}</span>`)}
                ${td('Status', badge(a.status))}
                ${td('Actions', `<div class="row-actions">${iconBtn('view', a.id, 'eye', 'View application')}</div>`, 'text-right')}
            </tr>`,
        onData: (data) => {
            Object.entries(data.stats).forEach(([k, v]) => { const el = qs(`[data-stat="${k}"] [data-value]`); if (el) el.textContent = number(v); });
            window.TB.fillSelect(qs('#f-company'), data.filters.companies);
            window.TB.fillSelect(qs('#f-task'), data.filters.tasks, { labelKey: 'title' });
            window.TB.fillSelect(qs('#f-status'), data.filters.statuses);
        },
        actions: { view: (id) => openApplication(id) },
    });

    async function openApplication(id) {
        const m = modal.open({ title: 'Application details', size: 'lg' });
        m.setLoading('Loading application…');
        try {
            const { data: a } = await api.get(`admin/applications/${id}`);
            const s = a.student || {}, t = a.task || {}, c = a.company || {};
            m.setBody(`
                <div class="detail-header">
                    ${avatar(s.name, s.avatar_url, { size: 'lg' })}
                    <div><h3>${esc(s.name || 'Unknown student')}</h3><p class="sub">applied to <strong>${esc(t.title || '—')}</strong></p>
                    <div class="badges">${badge(a.status)}<span class="badge no-dot">Submitted ${dateTime(a.created_at)}</span></div></div>
                </div>
                ${window.TB.detailGrid([
                    ['Student email', s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : ''],
                    ['Student phone', esc(s.phone)],
                    ['University', esc(s.university)],
                    ['Major', esc(s.major)],
                    ['Task', `${esc(t.title)}<br><span class="muted">${esc(t.category || 'Uncategorized')} · ${money(t.budget)}</span>`],
                    ['Task status', badge(t.status)],
                    ['Company', `${esc(c.name)}<br><span class="muted">${esc(c.industry || '')}</span>`],
                    ['Task deadline', date(t.deadline)],
                ])}
                ${window.TB.textBlock('Cover letter', a.cover_letter)}
                ${window.TB.textBlock('Proposed solution', a.proposed_solution)}
                ${window.TB.textBlock('Company feedback', a.company_feedback)}
                <p class="hint mt-16"><i data-lucide="info" style="width:14px;height:14px;display:inline-block;vertical-align:-2px"></i> Accepting or rejecting applications is done by the company.</p>`);
            m.setFooter(`
                <a class="btn btn-outline" href="${'tasks.html?view=' + t.id}"><i data-lucide="clipboard-list"></i> View task</a>
                <button class="btn btn-dark" type="button" data-close-modal>Close</button>`);
            m.footer.querySelector('[data-close-modal]').addEventListener('click', m.close);
        } catch (error) {
            m.setBody(window.TB.errorState(error.message, false));
            m.setFooter('');
        }
    }

    const viewId = window.TB.consumeParam('view');
    if (viewId) openApplication(viewId);
});
