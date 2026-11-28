/**
 * Chart.js theme + small helpers shared by the overview and payments pages.
 * All datasets come from the API; nothing is hard-coded here.
 */
(function () {
    'use strict';
    const TB = (window.TB = window.TB || {});

    const COLORS = {
        midnight: '#060C20', slate: '#1B2032', purple: '#8B5CF6', purpleDeep: '#6D3FE0', lilac: '#D9CCFF',
        lime: '#D7FF64', limeDark: '#8DB51C', muted: '#858BA0', grid: '#EEF0F5', text: '#60667A',
        warning: '#F5A524', danger: '#E5484D', softWarn: '#FFC15E',
    };
    const STATUS_COLORS = {
        draft: '#C6CAD8', open: COLORS.purple, in_progress: COLORS.lilac, submitted: COLORS.softWarn,
        revision_requested: COLORS.warning, completed: COLORS.limeDark, cancelled: '#FF8A8A',
        approved: COLORS.limeDark, pending: COLORS.softWarn, rejected: '#FF8A8A', accepted: COLORS.limeDark,
    };

    if (window.Chart) {
        const d = window.Chart.defaults;
        d.font.family = getComputedStyle(document.body).fontFamily;
        d.font.size = 12;
        d.color = COLORS.text;
        d.plugins.legend.labels.usePointStyle = true;
        d.plugins.legend.labels.boxWidth = 8;
        d.plugins.legend.labels.boxHeight = 8;
        d.plugins.tooltip.backgroundColor = COLORS.midnight;
        d.plugins.tooltip.padding = 10;
        d.plugins.tooltip.cornerRadius = 8;
        d.plugins.tooltip.titleFont = { weight: '600' };
        d.maintainAspectRatio = false;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) d.animation = false;
    }

    const registry = {};

    /** Creates (or replaces) a chart on a canvas id. */
    function render(id, config) {
        const canvas = document.getElementById(id);
        if (!canvas || !window.Chart) return null;
        if (registry[id]) registry[id].destroy();
        registry[id] = new window.Chart(canvas, config);
        return registry[id];
    }

    function gradient(ctx, color) {
        const g = ctx.createLinearGradient(0, 0, 0, ctx.canvas.clientHeight || 280);
        g.addColorStop(0, color + '55');
        g.addColorStop(1, color + '00');
        return g;
    }

    const axes = (money) => ({
        x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 }, border: { display: false } },
        y: {
            beginAtZero: true, grid: { color: COLORS.grid }, border: { display: false },
            ticks: { precision: 0, callback: (v) => (money ? TB.money(v, { compact: true }).replace(TB.currency + ' ', '') : v) },
        },
    });

    /** Tiny inline SVG sparkline from an array of numbers. */
    function sparkline(values, { color = COLORS.purple, fill = true } = {}) {
        const w = 96, h = 34, pad = 3;
        if (!values || !values.length) return '';
        const max = Math.max(...values, 1), min = Math.min(...values, 0);
        const step = (w - pad * 2) / Math.max(values.length - 1, 1);
        const pts = values.map((v, i) => [pad + i * step, h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2)]);
        const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
        const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${h} L${pts[0][0].toFixed(1)} ${h} Z`;
        return `<svg class="sparkline" viewBox="0 0 ${w} ${h}" aria-hidden="true">
            ${fill ? `<path d="${area}" fill="${color}" opacity=".14"/>` : ''}
            <path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="2.6" fill="${color}"/></svg>`;
    }

    TB.charts = { COLORS, STATUS_COLORS, render, gradient, axes, sparkline };
})();
