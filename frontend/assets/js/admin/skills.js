/**
 * Skills CRUD: list, create/edit modal, delete blocked while referenced by tasks or portfolios.
 */
window.TB.onAdminReady(function () {
    'use strict';
    const { qs, api, esc, toast, modal, number, forms, iconBtn, td } = window.TB;

    const setStats = (stats) => Object.entries(stats).forEach(([k, v]) => {
        const el = qs(`[data-stat="${k}"] [data-value]`);
        if (el) el.textContent = number(v);
    });

    const list = window.TB.listPage({
        endpoint: 'admin/skills',
        tbody: '#skills-table',
        filters: '#skills-filters',
        pagination: '#skills-table-pagination',
        perPage: 12,
        columns: 2,
        emptyTitle: 'No skills found',
        emptyIcon: 'sparkles',
        renderRow: (s) => `
            <tr>
                ${td('Skill', `<span class="cell-title">${esc(s.name)}</span>`)}
                ${td('Actions', `<div class="row-actions">
                    ${iconBtn('edit', s.id, 'pencil', 'Edit skill')}
                    ${iconBtn('delete', s.id, 'trash-2', 'Delete skill', 'danger')}
                </div>`, 'text-right')}
            </tr>`,
        onData: (data) => {
            setStats(data.stats);
            // Suggestions for the optional "skill category" field in the form.
            qs('#skill-categories').innerHTML = data.filters.categories.map((c) => `<option value="${esc(c)}">`).join('');
        },
        actions: {
            edit: (id) => openForm(id),
            delete: (id, item) => remove(item),
        },
    });

    async function openForm(id = null) {
        const editing = !!id;
        const m = modal.open({ title: editing ? 'Edit skill' : 'Add skill', subtitle: 'The slug is generated automatically from the name.', size: 'sm' });
        let skill = { name: '', category: '' };
        if (editing) {
            m.setLoading();
            try { skill = (await api.get(`admin/skills/${id}`)).data; } catch (error) { m.setBody(window.TB.errorState(error.message, false)); return; }
        }

        m.setBody(`
            <form id="skill-form" class="form-grid" novalidate>
                <div class="form-alert" data-form-alert hidden></div>
                <div class="field">
                    <label class="label" for="skill-name">Skill name</label>
                    <input class="input" id="skill-name" name="name" maxlength="255" required value="${esc(skill.name)}" placeholder="e.g. Laravel" autofocus>
                    <p class="field-error"></p>
                </div>
                <div class="field">
                    <label class="label" for="skill-category">Skill category <span class="optional">Optional</span></label>
                    <input class="input" id="skill-category" name="category" maxlength="100" list="skill-categories" value="${esc(skill.category || '')}" placeholder="e.g. Development">
                    <p class="hint">Groups related skills. Not the same as a task category.</p>
                    <p class="field-error"></p>
                </div>
                ${editing && skill.references ? `<p class="hint">Used by ${number(skill.references.tasks)} task(s) and ${number(skill.references.portfolios)} portfolio(s). Renaming keeps those references valid.</p>` : ''}
            </form>`);
        m.setFooter(`<button class="btn btn-outline" type="button" data-cancel>Cancel</button>
                     <button class="btn btn-primary" type="submit" form="skill-form"><span>${editing ? 'Save changes' : 'Create skill'}</span></button>`);
        m.footer.querySelector('[data-cancel]').addEventListener('click', m.close);

        const form = qs('#skill-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            forms.clearErrors(form);
            const btn = m.footer.querySelector('[type="submit"]');
            const payload = { name: form.elements.namedItem('name').value.trim(), category: form.category.value.trim() || null };
            if (!payload.name) return forms.showErrors(form, { name: ['The skill name is required.'] });

            window.TB.setLoading(btn, true);
            try {
                const res = editing ? await api.put(`admin/skills/${id}`, payload) : await api.post('admin/skills', payload);
                toast.success(res.message);
                m.close();
                list.reload(!editing);
            } catch (error) {
                window.TB.setLoading(btn, false);
                if (error.status === 422) forms.showErrors(form, error.errors);
                else toast.fromError(error);
            }
        });
    }

    function remove(item) {
        modal.confirm({
            title: `Delete "${item.name}"?`,
            message: 'Skills that are still used by tasks or student portfolios cannot be deleted. If it is unused, it will be removed permanently.',
            confirmText: 'Delete skill',
            tone: 'danger',
            icon: 'trash-2',
            onConfirm: async () => {
                const res = await api.delete(`admin/skills/${item.id}`);
                toast.success(res.message);
                list.reload();
            },
        });
    }

    qs('[data-create]').addEventListener('click', () => openForm());
    if (window.TB.consumeParam('action') === 'create') openForm();
});
