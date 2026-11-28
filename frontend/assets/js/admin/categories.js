/**
 * Categories CRUD: list, create/edit modal, safe delete.
 */
window.TB.onAdminReady(function () {
    'use strict';
    const { qs, api, esc, toast, modal, badge, number, forms, iconBtn, td } = window.TB;

    const setStats = (stats) => Object.entries(stats).forEach(([k, v]) => {
        const el = qs(`[data-stat="${k}"] [data-value]`);
        if (el) el.textContent = number(v);
    });

    const list = window.TB.listPage({
        endpoint: 'admin/categories',
        tbody: '#categories-table',
        filters: '#categories-filters',
        pagination: '#categories-table-pagination',
        columns: 4,
        emptyTitle: 'No categories found',
        emptyIcon: 'layers',
        renderRow: (c) => `
            <tr>
                ${td('Category', `<span class="cell-title">${esc(c.name)}</span><small class="muted cell-sub">${esc(c.description || 'No description')}</small>`)}
                ${td('Tasks', number(c.tasks_count))}
                ${td('Status', badge(c.is_active ? 'active' : 'inactive'))}
                ${td('Actions', `<div class="row-actions">
                    ${iconBtn('edit', c.id, 'pencil', 'Edit category')}
                    ${iconBtn('delete', c.id, 'trash-2', 'Delete category', 'danger')}
                </div>`, 'text-right')}
            </tr>`,
        onData: (data) => setStats(data.stats),
        actions: {
            edit: (id) => openForm(id),
            delete: (id, item) => remove(item),
        },
    });

    async function openForm(id = null) {
        const editing = !!id;
        const m = modal.open({ title: editing ? 'Edit category' : 'Add category', subtitle: 'The slug is generated automatically from the name.' });
        let category = { name: '', description: '', is_active: true };
        if (editing) {
            m.setLoading();
            try { category = (await api.get(`admin/categories/${id}`)).data; } catch (error) { m.setBody(window.TB.errorState(error.message, false)); return; }
        }

        m.setBody(`
            <form id="category-form" class="form-grid" novalidate>
                <div class="form-alert" data-form-alert hidden></div>
                <div class="field">
                    <label class="label" for="cat-name">Name</label>
                    <input class="input" id="cat-name" name="name" maxlength="255" required value="${esc(category.name)}" autofocus>
                    <p class="field-error"></p>
                </div>
                <div class="field">
                    <label class="label" for="cat-description">Description <span class="optional">Optional</span></label>
                    <textarea class="textarea" id="cat-description" name="description" maxlength="1000">${esc(category.description || '')}</textarea>
                    <p class="field-error"></p>
                </div>
                <div class="field">
                    <label class="switch"><input type="checkbox" name="is_active" ${category.is_active ? 'checked' : ''}><span class="track"></span> Active — visible to companies when they publish tasks</label>
                    <p class="field-error" data-error-for="is_active"></p>
                </div>
                ${editing ? `<p class="hint">Current slug: <span class="mono">${esc(category.slug)}</span> · Used by ${number(category.tasks_count)} task(s)</p>` : ''}
            </form>`);
        m.setFooter(`<button class="btn btn-outline" type="button" data-cancel>Cancel</button>
                     <button class="btn btn-primary" type="submit" form="category-form"><span>${editing ? 'Save changes' : 'Create category'}</span></button>`);
        m.footer.querySelector('[data-cancel]').addEventListener('click', m.close);

        const form = qs('#category-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            forms.clearErrors(form);
            const btn = m.footer.querySelector('[type="submit"]');
            const payload = { name: form.elements.namedItem('name').value.trim(), description: form.description.value.trim() || null, is_active: form.is_active.checked };
            if (!payload.name) return forms.showErrors(form, { name: ['The category name is required.'] });

            window.TB.setLoading(btn, true);
            try {
                const res = editing ? await api.put(`admin/categories/${id}`, payload) : await api.post('admin/categories', payload);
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
        if (item.tasks_count > 0) {
            // The backend also blocks this (409); we explain it up front.
            modal.confirm({
                title: 'This category is in use',
                message: `"${item.name}" is used by ${item.tasks_count} task(s), so it cannot be deleted. Deactivate it instead to hide it from new tasks.`,
                confirmText: item.is_active ? 'Deactivate category' : 'OK',
                tone: 'warning',
                onConfirm: item.is_active ? async () => {
                    const res = await api.put(`admin/categories/${item.id}`, { name: item.name, description: item.description, is_active: false });
                    toast.success('Category deactivated.');
                    list.reload();
                    return res;
                } : null,
            });
            return;
        }
        modal.confirm({
            title: `Delete "${item.name}"?`,
            message: 'This category is not used by any task and will be permanently deleted.',
            confirmText: 'Delete category',
            tone: 'danger',
            icon: 'trash-2',
            onConfirm: async () => {
                const res = await api.delete(`admin/categories/${item.id}`);
                toast.success(res.message);
                list.reload();
            },
        });
    }

    qs('[data-create]').addEventListener('click', () => openForm());
    if (window.TB.consumeParam('action') === 'create') openForm();
});
