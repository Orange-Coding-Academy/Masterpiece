/**
 * Admin overview (simple first version): KPIs, financial chart, tasks by category,
 * application activity, quick actions and recent activity.
 * Data: GET /api/admin/overview, /api/admin/dashboard/charts, /api/admin/dashboard/activities
 */
window.TB.onAdminReady(function () {
    'use strict';
    const { qs, qsa, api, esc, money, number, charts } = window.TB;
    const { COLORS } = charts;
    let range = '30d';

    /* ---------------- Header / welcome ---------------- */
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    qs('[data-welcome-date]').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    function trend(growth, { label = 'vs last month' } = {}) {
        if (!growth || growth.percent === null || growth.percent === undefined) {
            return `<span class="trend flat" title="No data for last month">${growth && growth.current ? `+${number(growth.current)} this month` : 'No change'}</span>`;
        }
        const p = growth.percent;
        const cls = p > 0 ? 'up' : p < 0 ? 'down' : 'flat';
        const icon = p > 0 ? 'trending-up' : p < 0 ? 'trending-down' : 'minus';
        return `<span class="trend ${cls}" title="${esc(label)}"><i data-lucide="${icon}"></i>${p > 0 ? '+' : ''}${p}%</span>`;
    }

    function kpi(el, { icon, label, value, sub, growth, spark, color }) {
        el.innerHTML = `
            <div class="kpi-top">
                <div><p class="kpi-label">${esc(label)}</p><p class="kpi-value">${value}</p></div>
                <span class="kpi-icon"><i data-lucide="${icon}"></i></span>
            </div>
            <div class="kpi-foot">
                <div><p class="kpi-sub">${sub}</p><div class="mt-8">${trend(growth)}</div></div>
                ${charts.sparkline(spark, { color })}
            </div>`;
    }

    async function loadOverview() {
        try {
            const { data } = await api.get('admin/overview');
            window.TB.currency = data.currency || window.TB.currency;
            const m = data.members, c = data.companies, t = data.tasks, a = data.applications, f = data.finance;

            qs('[data-greeting]').textContent = `${greeting}, ${data.admin.first_name || data.admin.name}.`;
            qs('[data-welcome-pills]').innerHTML = `
                <div class="welcome-pill lime"><span>Pending approvals</span><strong>${number(c.pending)}</strong></div>
                <div class="welcome-pill"><span>Payouts awaiting</span><strong>${number(f.outstanding_payouts_count)}</strong></div>
                <div class="welcome-pill"><span>Open tasks</span><strong>${number(t.open)}</strong></div>`;

            kpi(qs('[data-kpi="revenue"]'), {
                icon: 'badge-percent', label: 'Platform commission revenue', value: money(f.commission_revenue),
                sub: `From ${money(f.gross_received)} received`, growth: f.revenue_growth, spark: f.revenue_sparkline, color: COLORS.lime,
            });
            kpi(qs('[data-kpi="members"]'), {
                icon: 'graduation-cap', label: 'Total members', value: number(m.total),
                sub: `${number(m.active)} active · ${number(m.suspended)} suspended`, growth: m.growth, spark: m.sparkline, color: COLORS.purple,
            });
            kpi(qs('[data-kpi="companies"]'), {
                icon: 'building-2', label: 'Total companies', value: number(c.total),
                sub: `${number(c.active_approved)} active approved · ${number(c.pending)} pending`, growth: c.growth, spark: c.sparkline, color: COLORS.purple,
            });
            kpi(qs('[data-kpi="tasks"]'), {
                icon: 'clipboard-list', label: 'Total tasks', value: number(t.total),
                sub: `${number(t.open)} open · ${number(t.completed)} completed`, growth: t.growth, spark: t.sparkline, color: COLORS.purple,
            });

            const qa = (k, v) => { const el = qs(`[data-qa="${k}"]`); if (v > 0) { el.textContent = v; el.hidden = false; } };
            qa('pending', c.pending);
            qa('payouts', f.outstanding_payouts_count);

            window.TB.icons(document.querySelector('.admin-content'));
        } catch (error) {
            window.TB.toast.fromError(error, 'Could not load the overview.');
            qs('#kpis').innerHTML = `<div class="card" style="grid-column:1/-1">${window.TB.errorState(error.message)}</div>`;
            qs('#kpis [data-retry]')?.addEventListener('click', () => window.location.reload());
            window.TB.icons(qs('#kpis'));
        }
    }

    /* ---------------- Charts ---------------- */
    async function loadCharts() {
        try {
            const { data } = await api.get('admin/dashboard/charts', { range });
            const fin = data.financial;
            const sum = (arr) => arr.reduce((s, v) => s + Number(v), 0);
            qs('#fin-totals').innerHTML = `
                <div><span>Gross received</span><strong>${money(sum(fin.gross))}</strong></div>
                <div><span>Commission revenue</span><strong>${money(sum(fin.commission))}</strong></div>
                <div><span>Student payouts</span><strong>${money(sum(fin.payouts))}</strong></div>`;

            charts.render('chart-financial', {
                type: 'line',
                data: {
                    labels: data.labels,
                    datasets: [
                        { label: 'Gross payments received', data: fin.gross, borderColor: COLORS.midnight, backgroundColor: (c) => charts.gradient(c.chart.ctx, '#060C20'), fill: true, tension: 0.35, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4 },
                        { label: 'Platform commission', data: fin.commission, borderColor: COLORS.purple, backgroundColor: COLORS.purple, tension: 0.35, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 4 },
                        { label: 'Student payouts', data: fin.payouts, borderColor: COLORS.limeDark, backgroundColor: COLORS.limeDark, borderDash: [5, 4], tension: 0.35, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4 },
                    ],
                },
                options: {
                    interaction: { mode: 'index', intersect: false },
                    plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${money(ctx.parsed.y)}` } } },
                    scales: charts.axes(true),
                },
            });

            charts.render('chart-applications', {
                type: 'line',
                data: {
                    labels: data.labels,
                    datasets: [{ label: 'Applications', data: data.applications_over_time, borderColor: COLORS.purple, backgroundColor: (c) => charts.gradient(c.chart.ctx, '#8B5CF6'), fill: true, tension: 0.35, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4 }],
                },
                options: { plugins: { legend: { display: false } }, scales: charts.axes(false) },
            });
            charts.render('chart-categories', {
                type: 'bar',
                data: {
                    labels: data.tasks_by_category.labels,
                    datasets: [{ label: 'Tasks', data: data.tasks_by_category.values, backgroundColor: data.tasks_by_category.labels.map((_, i) => (i === 0 ? COLORS.midnight : COLORS.lilac)), borderRadius: 5, maxBarThickness: 16 }],
                },
                options: {
                    indexAxis: 'y',
                    plugins: { legend: { display: false } },
                    scales: { x: { beginAtZero: true, grid: { color: COLORS.grid }, ticks: { precision: 0 }, border: { display: false } }, y: { grid: { display: false }, border: { display: false } } },
                },
            });

        } catch (error) {
            window.TB.toast.fromError(error, 'Could not load chart data.');
        }
    }

    qsa('[data-range] button').forEach((btn) => btn.addEventListener('click', () => {
        if (btn.dataset.value === range) return;
        range = btn.dataset.value;
        qsa('[data-range] button').forEach((b) => { b.classList.toggle('active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
        loadCharts();
    }));

    /* ---------------- Activity ---------------- */
    const ACTIVITY = {
        member_registered: ['user-plus', ''], company_registered: ['building-2', 'dark'], task_published: ['clipboard-list', ''],
        application_submitted: ['file-text', ''], payment_received: ['wallet', 'lime'], payout_completed: ['hand-coins', 'success'],
    };
    async function loadActivity() {
        const list = qs('#activity-list');
        try {
            const { data } = await api.get('admin/dashboard/activities');
            list.innerHTML = data.length ? data.map((a) => {
                const [icon, tone] = ACTIVITY[a.type] || ['activity', ''];
                return `<li class="activity">
                    <span class="activity-icon ${tone}"><i data-lucide="${icon}"></i></span>
                    <div><a class="activity-title" href="${esc(a.page)}.html?view=${esc(a.ref)}">${esc(a.title)}</a><small>${esc(a.subtitle || '')}</small></div>
                    <time datetime="${esc(a.at)}" title="${esc(window.TB.dateTime(a.at))}">${esc(window.TB.timeAgo(a.at))}</time>
                </li>`;
            }).join('') : window.TB.emptyState('No activity yet', 'New registrations, tasks and payments will appear here.', 'activity');
            window.TB.icons(list);
        } catch (error) {
            list.innerHTML = window.TB.errorState(error.message);
            list.querySelector('[data-retry]')?.addEventListener('click', loadActivity);
            window.TB.icons(list);
        }
    }

    loadOverview();
    loadCharts();
    loadActivity();
});
