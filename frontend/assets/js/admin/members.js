/**
 * Members management: list, search/filter, details modal, suspend / reactivate.
 */
window.TB.onAdminReady(function () {
    'use strict';
    const { qs, api, esc, toast, modal, badge, avatar, date, money, number, iconBtn, td } = window.TB;

    function setStats(stats) {
        Object.entries(stats).forEach(([k, v]) => {
            const el = qs(`[data-stat="${k}"] [data-value]`);
            if (el) el.textContent = number(v);
        });
    }

    const list = window.TB.listPage({
        endpoint: 'admin/members',
        tbody: '#members-table',
        filters: '#members-filters',
        pagination: '#members-table-pagination',
        columns: 3,
        emptyTitle: 'No members found',
        emptyIcon: 'users',
        renderRow: (m) => `
            <tr>
                ${td('Member', `<div class="cell-main">${avatar(m.full_name, m.avatar_url)}<strong>${esc(m.full_name)}</strong></div>`)}
                ${td('Status', badge(m.status))}
                ${td('Actions', `<div class="row-actions">
                    ${iconBtn('view', m.id, 'eye', 'View member')}
                    ${m.status === 'active'
                        ? iconBtn('suspend', m.id, 'user-x', 'Suspend member', 'danger')
                        : iconBtn('reactivate', m.id, 'user-check', 'Reactivate member', 'success')}
                </div>`, 'text-right')}
            </tr>`,
        onData: (data) => setStats(data.stats),
        actions: {
            view: (id) => openMember(id),
            suspend: (id, item) => changeStatus(id, item, 'suspended'),
            reactivate: (id, item) => changeStatus(id, item, 'active'),
        },
    });

    async function openMember(id) {
        const m = modal.open({ title: 'Member details', size: 'lg' });
        m.setLoading('Loading member…');
        try {
            const { data: d } = await api.get(`admin/members/${id}`);
            const projects = d.portfolio?.completed_projects || [];
            m.setBody(`
                <div class="detail-header">
                    ${avatar(d.full_name, d.avatar_url, { size: 'xl' })}
                    <div><h3>${esc(d.full_name)}</h3><p class="sub">${esc(d.email)}</p>
                    <div class="badges">${badge(d.status)}<span class="badge no-dot">Member since ${date(d.created_at)}</span></div></div>
                </div>
                <div class="mini-stats">
                    <div class="mini-stat"><span>Applications</span><strong>${number(d.applications_count)}</strong></div>
                    <div class="mini-stat"><span>Assigned tasks</span><strong>${number(d.assigned_tasks_count)}</strong></div>
                    <div class="mini-stat"><span>Completed tasks</span><strong>${number(d.completed_tasks_count)}</strong></div>
                    <div class="mini-stat dark"><span>Total earnings</span><strong>${money(d.total_earnings)}</strong></div>
                </div>
                ${window.TB.detailGrid([
                    ['Phone', esc(d.phone)],
                    ['University', esc(d.university)],
                    ['Major', esc(d.major)],
                    ['Graduation year', esc(d.graduation_year)],
                    ['Pending payouts', money(d.pending_earnings)],
                    ['Account status', badge(d.status)],
                    ['Bio', window.TB.multiline(d.bio), true],
                ])}
                <section class="detail-block"><h4>Skills</h4>
                    ${d.skills.length ? `<div class="chip-list">${d.skills.map((s) => `<span class="chip purple">${esc(s.name)}</span>`).join('')}</div>` : '<p class="muted">No skills added yet.</p>'}
                </section>
                <section class="detail-block"><h4>Portfolio</h4>
                    ${d.portfolio ? `
                        ${d.portfolio.professional_summary ? `<div class="detail-text">${window.TB.multiline(d.portfolio.professional_summary)}</div>` : ''}
                        ${projects.length ? `<div class="project-list mt-8">${projects.map((p) => `<div class="project-item"><div><strong>${esc(p.title)}</strong>${p.description ? `<br><span class="muted">${esc(p.description)}</span>` : ''}</div><span class="muted">${esc(p.year || '')}</span></div>`).join('')}</div>` : ''}
                    ` : '<p class="muted">This member has not created a portfolio yet.</p>'}
                </section>
                <section class="detail-block"><h4>Recent assigned tasks</h4>
                    ${d.recent_tasks.length ? `<div class="project-list">${d.recent_tasks.map((t) => `<div class="project-item"><strong>${esc(t.title)}</strong><span>${badge(t.status)}</span></div>`).join('')}</div>` : '<p class="muted">No assigned tasks yet.</p>'}
                </section>`);
            m.setFooter(`
                <button class="btn btn-outline" type="button" data-close-modal>Close</button>
                ${d.status === 'active'
                    ? '<button class="btn btn-danger" type="button" data-modal-action="suspend"><i data-lucide="user-x"></i> Suspend member</button>'
                    : '<button class="btn btn-primary" type="button" data-modal-action="reactivate"><i data-lucide="user-check"></i> Reactivate member</button>'}`);
            m.footer.querySelector('[data-close-modal]').addEventListener('click', m.close);
            m.footer.querySelector('[data-modal-action]').addEventListener('click', async (e) => {
                const ok = await changeStatus(d.id, d, e.currentTarget.dataset.modalAction === 'suspend' ? 'suspended' : 'active');
                if (ok) m.close();
            });
        } catch (error) {
            m.setBody(window.TB.errorState(error.message, false));
            m.setFooter('');
        }
    }

    function changeStatus(id, item, status) {
        const name = item?.full_name || 'this member';
        const suspending = status === 'suspended';
        return modal.confirm({
            title: suspending ? 'Suspend member?' : 'Reactivate member?',
            message: suspending
                ? `${name} will be signed out immediately and will not be able to log in until the account is reactivated.`
                : `${name} will be able to log in and use TaskBridge again.`,
            confirmText: suspending ? 'Suspend member' : 'Reactivate member',
            tone: suspending ? 'danger' : 'success',
            icon: suspending ? 'user-x' : 'user-check',
            onConfirm: async () => {
                const res = await api.patch(`admin/members/${id}/status`, { status });
                toast.success(res.message);
                setStats(res.data.stats);
                list.reload();
            },
        });
    }

    // Deep link from the overview page: /admin/members?view=12
    const viewId = window.TB.consumeParam('view');
    if (viewId) openMember(viewId);
});
