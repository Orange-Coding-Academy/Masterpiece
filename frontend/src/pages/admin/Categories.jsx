import axios from 'axios'
import { useEffect, useState } from 'react'
import { Eye, EyeOff, Layers, Pencil, Plus, Trash2 } from 'lucide-react'
import { API_URL } from '../../config'
import { getErrorMessage, getFieldErrors } from '../../utils'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import ConfirmBox from '../../components/ConfirmBox'
import Pagination from '../../components/Pagination'
import Toast from '../../components/Toast'

const Categories = () => {
  const token = localStorage.getItem('token')

  const [categories, setCategories] = useState([])
  const [meta, setMeta] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState({ name: '', description: '', is_active: true })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [deleteItem, setDeleteItem] = useState(null)
  const [toast, setToast] = useState(null)

  const getCategories = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/admin/categories', {
        headers: { Authorization: `Bearer ${token}` },
        params: { page: page, search: search, status: status },
      })
      setCategories(result.data.data.items)
      setMeta(result.data.data.meta)
      setStats(result.data.data.stats)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getCategories()
  }, [page, search, status])

  const openAddForm = () => {
    setEditId(null)
    setForm({ name: '', description: '', is_active: true })
    setErrors({})
    setFormOpen(true)
  }

  const openEditForm = (category) => {
    setEditId(category.id)
    setForm({ name: category.name, description: category.description || '', is_active: category.is_active })
    setErrors({})
    setFormOpen(true)
  }

  const saveCategory = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      let result
      if (editId) {
        result = await axios.put(API_URL + '/admin/categories/' + editId, form, { headers: { Authorization: `Bearer ${token}` } })
      } else {
        result = await axios.post(API_URL + '/admin/categories', form, { headers: { Authorization: `Bearer ${token}` } })
      }
      setToast({ type: 'success', text: result.data.message })
      setFormOpen(false)
      getCategories()
    } catch (err) {
      setErrors(getFieldErrors(err))
      if (!err.response || err.response.status !== 422) setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSaving(false)
  }

  // A category that is used by tasks cannot be deleted (the API refuses it).
  const deleteCategory = async () => {
    setSaving(true)
    try {
      const result = await axios.delete(API_URL + '/admin/categories/' + deleteItem.id, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setToast({ type: 'success', text: result.data.message })
      getCategories()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setDeleteItem(null)
    setSaving(false)
  }

  return (
    <>
      <div className='page-intro'>
        <p>
          Task categories that companies choose when they publish a task. Categories in use cannot be deleted, so deactivate them
          instead.
        </p>
        <button className='btn btn-primary' type='button' onClick={openAddForm}>
          <Plus size={18} /> Add category
        </button>
      </div>

      <section className='stats'>
        <div className='stat dark'>
          <span className='stat-icon'>
            <Layers size={20} />
          </span>
          <div>
            <p className='stat-label'>Total categories</p>
            <p className='stat-value'>{stats ? stats.total : '-'}</p>
          </div>
        </div>
        <div className='stat success'>
          <span className='stat-icon'>
            <Eye size={20} />
          </span>
          <div>
            <p className='stat-label'>Active</p>
            <p className='stat-value'>{stats ? stats.active : '-'}</p>
          </div>
        </div>
        <div className='stat'>
          <span className='stat-icon'>
            <EyeOff size={20} />
          </span>
          <div>
            <p className='stat-label'>Inactive</p>
            <p className='stat-value'>{stats ? stats.inactive : '-'}</p>
          </div>
        </div>
      </section>

      <section className='card table-card'>
        <div className='toolbar'>
          <div className='toolbar-group' style={{ flex: 1 }}>
            <input
              className='input'
              type='search'
              placeholder='Search categories...'
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
            <select
              className='select'
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}
            >
              <option value=''>All statuses</option>
              <option value='active'>Active</option>
              <option value='inactive'>Inactive</option>
            </select>
          </div>
        </div>

        <table className='data-table'>
          <thead>
            <tr>
              <th>Category</th>
              <th>Tasks</th>
              <th>Status</th>
              <th className='text-right'>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan='4' className='table-message'>
                  Loading...
                </td>
              </tr>
            )}
            {!loading && error && (
              <tr>
                <td colSpan='4' className='table-message error'>
                  {error}
                </td>
              </tr>
            )}
            {!loading && !error && categories.length === 0 && (
              <tr>
                <td colSpan='4' className='table-message'>
                  No categories found.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              categories.map((c) => (
                <tr key={c.id}>
                  <td data-label='Category'>
                    <span className='cell-title'>{c.name}</span>
                    <small className='muted cell-sub'>{c.description || 'No description'}</small>
                  </td>
                  <td data-label='Tasks'>{c.tasks_count}</td>
                  <td data-label='Status'>
                    <Badge status={c.is_active ? 'active' : 'inactive'} />
                  </td>
                  <td data-label='Actions' className='text-right'>
                    <div className='row-actions'>
                      <button className='icon-action' type='button' title='Edit' onClick={() => openEditForm(c)}>
                        <Pencil size={17} />
                      </button>
                      <button className='icon-action danger' type='button' title='Delete' onClick={() => setDeleteItem(c)}>
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <Pagination meta={meta} onChange={setPage} />
      </section>

      {formOpen && (
        <Modal
          title={editId ? 'Edit category' : 'Add category'}
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button className='btn btn-outline' type='button' onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button className='btn btn-primary' type='submit' form='category-form' disabled={saving}>
                {saving ? 'Saving...' : editId ? 'Save changes' : 'Create category'}
              </button>
            </>
          }
        >
          <form id='category-form' className='form-grid' onSubmit={saveCategory}>
            <div className={errors.name ? 'field has-error' : 'field'}>
              <label className='label'>Name</label>
              <input className='input' value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <p className='field-error'>{errors.name}</p>
            </div>
            <div className={errors.description ? 'field has-error' : 'field'}>
              <label className='label'>
                Description <span className='optional'>Optional</span>
              </label>
              <textarea
                className='textarea'
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              ></textarea>
              <p className='field-error'>{errors.description}</p>
            </div>
            <div className='field'>
              <label className='switch'>
                <input
                  type='checkbox'
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                />
                <span className='track'></span> Active: companies can choose it when they publish tasks
              </label>
            </div>
          </form>
        </Modal>
      )}

      {deleteItem && (
        <ConfirmBox
          title={'Delete "' + deleteItem.name + '"?'}
          message={
            deleteItem.tasks_count > 0
              ? 'This category is used by ' +
                deleteItem.tasks_count +
                ' task(s), so it cannot be deleted. Edit it and turn off "Active" instead.'
              : 'This category will be deleted permanently.'
          }
          confirmText='Delete category'
          danger
          loading={saving}
          onConfirm={deleteCategory}
          onCancel={() => setDeleteItem(null)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default Categories
