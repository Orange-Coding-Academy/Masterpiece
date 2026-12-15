import axios from 'axios'
import { useEffect, useState } from 'react'
import { Eye, Pencil, Plus, UserCheck, UserX, Users, UserPlus } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage, getFieldErrors } from '../../utils'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import ConfirmBox from '../../components/ConfirmBox'
import Pagination from '../../components/Pagination'
import Toast from '../../components/Toast'

// The empty form, used when adding a new member.
const emptyForm = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  university: '',
  major: '',
  graduation_year: '',
  bio: '',
  status: 'active',
  password: '',
}

const Members = () => {
  const token = localStorage.getItem('token')

  // The list
  const [members, setMembers] = useState([])
  const [meta, setMeta] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('newest')

  // Windows
  const [details, setDetails] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [statusChange, setStatusChange] = useState(null)
  const [toast, setToast] = useState(null)

  const getMembers = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/admin/members', {
        headers: { Authorization: `Bearer ${token}` },
        params: { page: page, search: search, status: status, sort: sort },
      })
      setMembers(result.data.data.items)
      setMeta(result.data.data.meta)
      setStats(result.data.data.stats)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getMembers()
  }, [page, search, status, sort])

  // Open one member's details.
  const openDetails = async (id) => {
    try {
      const result = await axios.get(API_URL + '/admin/members/' + id, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setDetails(result.data.data)
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  // Open the empty form to add a member.
  const openAddForm = () => {
    setEditId(null)
    setForm(emptyForm)
    setErrors({})
    setFormOpen(true)
  }

  // Open the form with the member's information to edit it.
  const openEditForm = async (id) => {
    try {
      const result = await axios.get(API_URL + '/admin/members/' + id, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const m = result.data.data
      setForm({
        first_name: m.first_name || '',
        last_name: m.last_name || '',
        email: m.email || '',
        phone: m.phone || '',
        university: m.university || '',
        major: m.major || '',
        graduation_year: m.graduation_year || '',
        bio: m.bio || '',
        status: m.status,
        password: '',
      })
      setEditId(id)
      setErrors({})
      setDetails(null)
      setFormOpen(true)
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  // Send the form: POST to add, PUT to edit.
  const saveMember = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      let result
      if (editId) {
        result = await axios.put(API_URL + '/admin/members/' + editId, form, {
          headers: { Authorization: `Bearer ${token}` },
        })
      } else {
        result = await axios.post(API_URL + '/admin/members', form, {
          headers: { Authorization: `Bearer ${token}` },
        })
      }
      setToast({ type: 'success', text: result.data.message })
      setFormOpen(false)
      getMembers()
    } catch (err) {
      setErrors(getFieldErrors(err))
      if (!err.response || err.response.status !== 422) {
        setToast({ type: 'error', text: getErrorMessage(err) })
      }
    }
    setSaving(false)
  }

  // Suspend or reactivate after the confirm window.
  const changeStatus = async () => {
    setSaving(true)
    try {
      const result = await axios.patch(
        API_URL + '/admin/members/' + statusChange.member.id + '/status',
        { status: statusChange.status },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setToast({ type: 'success', text: result.data.message })
      setStatusChange(null)
      setDetails(null)
      getMembers()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSaving(false)
  }

  return (
    <>
      <div className='page-intro'>
        <p>Students and recent graduates on TaskBridge. Members are never deleted; suspend an account to block access.</p>
        <button className='btn btn-primary' type='button' onClick={openAddForm}>
          <Plus size={18} /> Add member
        </button>
      </div>

      <section className='stats'>
        <div className='stat dark'>
          <span className='stat-icon'>
            <Users size={20} />
          </span>
          <div>
            <p className='stat-label'>Total members</p>
            <p className='stat-value'>{stats ? stats.total : '-'}</p>
          </div>
        </div>
        <div className='stat success'>
          <span className='stat-icon'>
            <UserCheck size={20} />
          </span>
          <div>
            <p className='stat-label'>Active members</p>
            <p className='stat-value'>{stats ? stats.active : '-'}</p>
          </div>
        </div>
        <div className='stat danger'>
          <span className='stat-icon'>
            <UserX size={20} />
          </span>
          <div>
            <p className='stat-label'>Suspended members</p>
            <p className='stat-value'>{stats ? stats.suspended : '-'}</p>
          </div>
        </div>
        <div className='stat lime'>
          <span className='stat-icon'>
            <UserPlus size={20} />
          </span>
          <div>
            <p className='stat-label'>New this month</p>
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
              placeholder='Search by name or email...'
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
              <option value='suspended'>Suspended</option>
            </select>
            <select className='select' value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value='newest'>Newest first</option>
              <option value='oldest'>Oldest first</option>
              <option value='name'>Name A-Z</option>
            </select>
          </div>
        </div>

        <table className='data-table'>
          <thead>
            <tr>
              <th>Member</th>
              <th>Email</th>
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
            {!loading && !error && members.length === 0 && (
              <tr>
                <td colSpan='4' className='table-message'>
                  No members found.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              members.map((m) => (
                <tr key={m.id}>
                  <td data-label='Member'>
                    <div className='cell-main'>
                      <Avatar name={m.full_name} url={m.avatar_url} />
                      <strong>{m.full_name}</strong>
                    </div>
                  </td>
                  <td data-label='Email'>{m.email}</td>
                  <td data-label='Status'>
                    <Badge status={m.status} />
                  </td>
                  <td data-label='Actions' className='text-right'>
                    <div className='row-actions'>
                      <button className='icon-action' type='button' title='View' onClick={() => openDetails(m.id)}>
                        <Eye size={17} />
                      </button>
                      <button className='icon-action' type='button' title='Edit' onClick={() => openEditForm(m.id)}>
                        <Pencil size={17} />
                      </button>
                      {m.status === 'active' ? (
                        <button
                          className='icon-action danger'
                          type='button'
                          title='Suspend'
                          onClick={() => setStatusChange({ member: m, status: 'suspended' })}
                        >
                          <UserX size={17} />
                        </button>
                      ) : (
                        <button
                          className='icon-action success'
                          type='button'
                          title='Reactivate'
                          onClick={() => setStatusChange({ member: m, status: 'active' })}
                        >
                          <UserCheck size={17} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <Pagination meta={meta} onChange={setPage} />
      </section>

      {/* Member details */}
      {details && (
        <Modal
          title='Member details'
          size='lg'
          onClose={() => setDetails(null)}
          footer={
            <>
              <button className='btn btn-outline' type='button' onClick={() => setDetails(null)}>
                Close
              </button>
              <button className='btn btn-primary' type='button' onClick={() => openEditForm(details.id)}>
                <Pencil size={16} /> Edit member
              </button>
            </>
          }
        >
          <div className='detail-header'>
            <Avatar name={details.full_name} url={details.avatar_url} size='xl' />
            <div>
              <h3>{details.full_name}</h3>
              <p className='sub'>{details.email}</p>
              <div className='badges'>
                <Badge status={details.status} />
                <span className='badge'>Member since {formatDate(details.created_at)}</span>
              </div>
            </div>
          </div>

          <div className='mini-stats'>
            <div className='mini-stat'>
              <span>Applications</span>
              <strong>{details.applications_count}</strong>
            </div>
            <div className='mini-stat'>
              <span>Assigned tasks</span>
              <strong>{details.assigned_tasks_count}</strong>
            </div>
            <div className='mini-stat'>
              <span>Completed tasks</span>
              <strong>{details.completed_tasks_count}</strong>
            </div>
            <div className='mini-stat dark'>
              <span>Total earnings</span>
              <strong>{formatMoney(details.total_earnings)}</strong>
            </div>
          </div>

          <dl className='detail-grid'>
            <div className='detail-item'>
              <dt>Phone</dt>
              <dd>{details.phone || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>University</dt>
              <dd>{details.university || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Major</dt>
              <dd>{details.major || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Graduation year</dt>
              <dd>{details.graduation_year || '-'}</dd>
            </div>
            <div className='detail-item wide'>
              <dt>Bio</dt>
              <dd>{details.bio || '-'}</dd>
            </div>
          </dl>

          <section className='detail-block'>
            <h4>Skills</h4>
            {details.skills.length === 0 && <p className='muted'>No skills added yet.</p>}
            <div className='chip-list'>
              {details.skills.map((s) => (
                <span className='chip purple' key={s.name}>
                  {s.name}
                </span>
              ))}
            </div>
          </section>

          <section className='detail-block'>
            <h4>Recent assigned tasks</h4>
            {details.recent_tasks.length === 0 && <p className='muted'>No assigned tasks yet.</p>}
            <div className='project-list'>
              {details.recent_tasks.map((t) => (
                <div className='project-item' key={t.id}>
                  <strong>{t.title}</strong>
                  <Badge status={t.status} />
                </div>
              ))}
            </div>
          </section>
        </Modal>
      )}

      {/* Add / edit form */}
      {formOpen && (
        <Modal
          title={editId ? 'Edit member' : 'Add member'}
          size='lg'
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button className='btn btn-outline' type='button' onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button className='btn btn-primary' type='submit' form='member-form' disabled={saving}>
                {saving ? 'Saving...' : editId ? 'Save changes' : 'Add member'}
              </button>
            </>
          }
        >
          <form id='member-form' className='form-grid cols-2' onSubmit={saveMember}>
            <div className={errors.first_name ? 'field has-error' : 'field'}>
              <label className='label'>First name</label>
              <input className='input' name='first_name' value={form.first_name} onChange={handleChange} />
              <p className='field-error'>{errors.first_name}</p>
            </div>
            <div className={errors.last_name ? 'field has-error' : 'field'}>
              <label className='label'>Last name</label>
              <input className='input' name='last_name' value={form.last_name} onChange={handleChange} />
              <p className='field-error'>{errors.last_name}</p>
            </div>
            <div className={errors.email ? 'field has-error' : 'field'}>
              <label className='label'>Email</label>
              <input className='input' type='email' name='email' value={form.email} onChange={handleChange} />
              <p className='field-error'>{errors.email}</p>
            </div>
            <div className={errors.phone ? 'field has-error' : 'field'}>
              <label className='label'>Phone</label>
              <input className='input' name='phone' value={form.phone} onChange={handleChange} placeholder='07XXXXXXXX' />
              <p className='field-error'>{errors.phone}</p>
            </div>
            <div className={errors.university ? 'field has-error' : 'field'}>
              <label className='label'>
                University <span className='optional'>Optional</span>
              </label>
              <input className='input' name='university' value={form.university} onChange={handleChange} />
              <p className='field-error'>{errors.university}</p>
            </div>
            <div className={errors.major ? 'field has-error' : 'field'}>
              <label className='label'>
                Major <span className='optional'>Optional</span>
              </label>
              <input className='input' name='major' value={form.major} onChange={handleChange} />
              <p className='field-error'>{errors.major}</p>
            </div>
            <div className={errors.graduation_year ? 'field has-error' : 'field'}>
              <label className='label'>
                Graduation year <span className='optional'>Optional</span>
              </label>
              <input
                className='input'
                type='number'
                name='graduation_year'
                value={form.graduation_year}
                onChange={handleChange}
              />
              <p className='field-error'>{errors.graduation_year}</p>
            </div>
            <div className={errors.status ? 'field has-error' : 'field'}>
              <label className='label'>Account status</label>
              <select className='select' name='status' value={form.status} onChange={handleChange}>
                <option value='active'>Active</option>
                <option value='suspended'>Suspended</option>
              </select>
              <p className='field-error'>{errors.status}</p>
            </div>
            <div className={errors.bio ? 'field span-2 has-error' : 'field span-2'}>
              <label className='label'>
                Bio <span className='optional'>Optional</span>
              </label>
              <textarea className='textarea' rows='3' name='bio' value={form.bio} onChange={handleChange}></textarea>
              <p className='field-error'>{errors.bio}</p>
            </div>
            <div className={errors.password ? 'field span-2 has-error' : 'field span-2'}>
              <label className='label'>
                Password {editId && <span className='optional'>Leave empty to keep the current password</span>}
              </label>
              <input
                className='input'
                type='password'
                name='password'
                value={form.password}
                onChange={handleChange}
                autoComplete='new-password'
              />
              <p className='hint'>At least 8 characters with letters and numbers.</p>
              <p className='field-error'>{errors.password}</p>
            </div>
          </form>
        </Modal>
      )}

      {statusChange && (
        <ConfirmBox
          title={statusChange.status === 'suspended' ? 'Suspend member?' : 'Reactivate member?'}
          message={
            statusChange.status === 'suspended'
              ? statusChange.member.full_name + ' will be signed out and will not be able to log in.'
              : statusChange.member.full_name + ' will be able to log in again.'
          }
          confirmText={statusChange.status === 'suspended' ? 'Suspend member' : 'Reactivate member'}
          danger={statusChange.status === 'suspended'}
          loading={saving}
          onConfirm={changeStatus}
          onCancel={() => setStatusChange(null)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default Members
