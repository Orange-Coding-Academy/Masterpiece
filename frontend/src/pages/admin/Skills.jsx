import axios from 'axios'
import { useEffect, useState } from 'react'
import { Pencil, Plus, PlusCircle, Sparkles, Trash2 } from 'lucide-react'
import { API_URL } from '../../config'
import { getErrorMessage, getFieldErrors } from '../../utils'
import Modal from '../../components/Modal'
import ConfirmBox from '../../components/ConfirmBox'
import Pagination from '../../components/Pagination'
import Toast from '../../components/Toast'

const Skills = () => {
  const token = localStorage.getItem('token')

  const [skills, setSkills] = useState([])
  const [groups, setGroups] = useState([])
  const [meta, setMeta] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState({ name: '', category: '' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [deleteItem, setDeleteItem] = useState(null)
  const [toast, setToast] = useState(null)

  const getSkills = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/admin/skills', {
        headers: { Authorization: `Bearer ${token}` },
        params: { page: page, per_page: 12, search: search, category: group },
      })
      setSkills(result.data.data.items)
      setMeta(result.data.data.meta)
      setStats(result.data.data.stats)
      setGroups(result.data.data.filters.categories)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getSkills()
  }, [page, search, group])

  const openAddForm = () => {
    setEditId(null)
    setForm({ name: '', category: '' })
    setErrors({})
    setFormOpen(true)
  }

  const openEditForm = (skill) => {
    setEditId(skill.id)
    setForm({ name: skill.name, category: skill.category || '' })
    setErrors({})
    setFormOpen(true)
  }

  const saveSkill = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      let result
      if (editId) {
        result = await axios.put(API_URL + '/admin/skills/' + editId, form, { headers: { Authorization: `Bearer ${token}` } })
      } else {
        result = await axios.post(API_URL + '/admin/skills', form, { headers: { Authorization: `Bearer ${token}` } })
      }
      setToast({ type: 'success', text: result.data.message })
      setFormOpen(false)
      getSkills()
    } catch (err) {
      setErrors(getFieldErrors(err))
      if (!err.response || err.response.status !== 422) setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSaving(false)
  }

  const deleteSkill = async () => {
    setSaving(true)
    try {
      const result = await axios.delete(API_URL + '/admin/skills/' + deleteItem.id, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setToast({ type: 'success', text: result.data.message })
      getSkills()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setDeleteItem(null)
    setSaving(false)
  }

  return (
    <>
      <div className='page-intro'>
        <p>The skills used in student portfolios and task requirements.</p>
        <button className='btn btn-primary' type='button' onClick={openAddForm}>
          <Plus size={18} /> Add skill
        </button>
      </div>

      <section className='stats'>
        <div className='stat dark'>
          <span className='stat-icon'>
            <Sparkles size={20} />
          </span>
          <div>
            <p className='stat-label'>Total skills</p>
            <p className='stat-value'>{stats ? stats.total : '-'}</p>
          </div>
        </div>
        <div className='stat lime'>
          <span className='stat-icon'>
            <PlusCircle size={20} />
          </span>
          <div>
            <p className='stat-label'>Added this month</p>
            <p className='stat-value'>{stats ? stats.new_this_month : '-'}</p>
          </div>
        </div>
      </section>

      <section className='card table-card'>
        <div className='toolbar'>
          <div className='toolbar-group' style={{ flex: 1 }}>
            <input
              className='input'
              type='search'
              placeholder='Search skills by name...'
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
            <select
              className='select'
              value={group}
              onChange={(e) => {
                setGroup(e.target.value)
                setPage(1)
              }}
            >
              <option value=''>All groups</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <table className='data-table'>
          <thead>
            <tr>
              <th>Skill</th>
              <th>Group</th>
              <th className='text-right'>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan='3' className='table-message'>
                  Loading...
                </td>
              </tr>
            )}
            {!loading && error && (
              <tr>
                <td colSpan='3' className='table-message error'>
                  {error}
                </td>
              </tr>
            )}
            {!loading && !error && skills.length === 0 && (
              <tr>
                <td colSpan='3' className='table-message'>
                  No skills found.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              skills.map((s) => (
                <tr key={s.id}>
                  <td data-label='Skill'>
                    <span className='cell-title'>{s.name}</span>
                  </td>
                  <td data-label='Group'>{s.category || <span className='muted'>-</span>}</td>
                  <td data-label='Actions' className='text-right'>
                    <div className='row-actions'>
                      <button className='icon-action' type='button' title='Edit' onClick={() => openEditForm(s)}>
                        <Pencil size={17} />
                      </button>
                      <button className='icon-action danger' type='button' title='Delete' onClick={() => setDeleteItem(s)}>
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
          title={editId ? 'Edit skill' : 'Add skill'}
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button className='btn btn-outline' type='button' onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button className='btn btn-primary' type='submit' form='skill-form' disabled={saving}>
                {saving ? 'Saving...' : editId ? 'Save changes' : 'Create skill'}
              </button>
            </>
          }
        >
          <form id='skill-form' className='form-grid' onSubmit={saveSkill}>
            <div className={errors.name ? 'field has-error' : 'field'}>
              <label className='label'>Name</label>
              <input className='input' value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <p className='field-error'>{errors.name}</p>
            </div>
            <div className={errors.category ? 'field has-error' : 'field'}>
              <label className='label'>
                Group <span className='optional'>Optional</span>
              </label>
              <input
                className='input'
                list='skill-groups'
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
              <datalist id='skill-groups'>
                {groups.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
              <p className='hint'>Groups related skills, for example "Design" or "Programming".</p>
              <p className='field-error'>{errors.category}</p>
            </div>
          </form>
        </Modal>
      )}

      {deleteItem && (
        <ConfirmBox
          title={'Delete "' + deleteItem.name + '"?'}
          message='Skills that are still used by tasks or student portfolios cannot be deleted.'
          confirmText='Delete skill'
          danger
          loading={saving}
          onConfirm={deleteSkill}
          onCancel={() => setDeleteItem(null)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default Skills
