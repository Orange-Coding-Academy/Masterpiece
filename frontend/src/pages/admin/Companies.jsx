import axios from 'axios'
import { useEffect, useState } from 'react'
import { Ban, BadgeCheck, Building2, Check, CircleX, Eye, Hourglass, Pencil, Plus, X } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage, getFieldErrors } from '../../utils'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import ConfirmBox from '../../components/ConfirmBox'
import Pagination from '../../components/Pagination'
import Toast from '../../components/Toast'

const approvalNames = { pending: 'Pending review', approved: 'Approved', rejected: 'Rejected' }

const emptyForm = {
  company_name: '',
  company_industry: '',
  company_website: '',
  company_description: '',
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  approval_status: 'approved',
  status: 'active',
  password: '',
}

const Companies = () => {
  const token = localStorage.getItem('token')

  const [companies, setCompanies] = useState([])
  const [meta, setMeta] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [approval, setApproval] = useState('')
  const [status, setStatus] = useState('')

  const [details, setDetails] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [logo, setLogo] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [toast, setToast] = useState(null)

  const getCompanies = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/admin/companies', {
        headers: { Authorization: `Bearer ${token}` },
        params: { page: page, search: search, approval: approval, status: status },
      })
      setCompanies(result.data.data.items)
      setMeta(result.data.data.meta)
      setStats(result.data.data.stats)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getCompanies()
  }, [page, search, approval, status])

  const getCompany = async (id) => {
    const result = await axios.get(API_URL + '/admin/companies/' + id, {
      headers: { Authorization: `Bearer ${token}` },
    })
    return result.data.data
  }

  const openDetails = async (id) => {
    try {
      setDetails(await getCompany(id))
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  const openAddForm = () => {
    setEditId(null)
    setForm(emptyForm)
    setLogo(null)
    setErrors({})
    setFormOpen(true)
  }

  const openEditForm = async (id) => {
    try {
      const c = await getCompany(id)
      setForm({
        company_name: c.company_name || '',
        company_industry: c.industry || '',
        company_website: c.company_website || '',
        company_description: c.company_description || '',
        first_name: c.first_name || '',
        last_name: c.last_name || '',
        email: c.email || '',
        phone: c.phone || '',
        approval_status: c.approval_status,
        status: c.status,
        password: '',
      })
      setLogo(null)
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

  // The form has a file (the logo), so it is sent as FormData.
  const saveCompany = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})

    const data = new FormData()
    for (const key in form) {
      data.append(key, form[key])
    }
    if (logo) data.append('company_logo', logo)

    try {
      let result
      if (editId) {
        // PHP can read files only from POST requests, so we send POST with _method = PUT.
        data.append('_method', 'PUT')
        result = await axios.post(API_URL + '/admin/companies/' + editId, data, {
          headers: { Authorization: `Bearer ${token}` },
        })
      } else {
        result = await axios.post(API_URL + '/admin/companies', data, {
          headers: { Authorization: `Bearer ${token}` },
        })
      }
      setToast({ type: 'success', text: result.data.message })
      setFormOpen(false)
      getCompanies()
    } catch (err) {
      setErrors(getFieldErrors(err))
      if (!err.response || err.response.status !== 422) {
        setToast({ type: 'error', text: getErrorMessage(err) })
      }
    }
    setSaving(false)
  }

  // Runs the action in the confirm window: approve, reject, suspend or reactivate.
  const runConfirm = async () => {
    setSaving(true)
    try {
      let result
      if (confirm.type === 'approval') {
        result = await axios.patch(
          API_URL + '/admin/companies/' + confirm.company.id + '/approval',
          { approval_status: confirm.value },
          { headers: { Authorization: `Bearer ${token}` } },
        )
      } else {
        result = await axios.patch(
          API_URL + '/admin/companies/' + confirm.company.id + '/status',
          { status: confirm.value },
          { headers: { Authorization: `Bearer ${token}` } },
        )
      }
      setToast({ type: 'success', text: result.data.message })
      setConfirm(null)
      setDetails(null)
      getCompanies()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSaving(false)
  }

  // The texts of the confirm window.
  let confirmTitle = ''
  let confirmMessage = ''
  if (confirm) {
    const name = confirm.company.company_name
    if (confirm.value === 'approved') {
      confirmTitle = 'Approve ' + name + '?'
      confirmMessage = 'The company will be able to publish tasks right away.'
    } else if (confirm.value === 'rejected') {
      confirmTitle = 'Reject ' + name + '?'
      confirmMessage = 'The company will not be able to publish tasks.'
    } else if (confirm.value === 'suspended') {
      confirmTitle = 'Suspend ' + name + '?'
      confirmMessage = 'The company will be signed out and blocked until it is reactivated.'
    } else {
      confirmTitle = 'Reactivate ' + name + '?'
      confirmMessage = 'The company will be able to sign in again.'
    }
  }

  return (
    <>
      <div className='page-intro'>
        <p>All company accounts. Only approved and active companies can publish tasks.</p>
        <button className='btn btn-primary' type='button' onClick={openAddForm}>
          <Plus size={18} /> Add company
        </button>
      </div>

      <section className='stats'>
        <div className='stat dark'>
          <span className='stat-icon'>
            <Building2 size={20} />
          </span>
          <div>
            <p className='stat-label'>Total companies</p>
            <p className='stat-value'>{stats ? stats.total : '-'}</p>
          </div>
        </div>
        <div className='stat success'>
          <span className='stat-icon'>
            <BadgeCheck size={20} />
          </span>
          <div>
            <p className='stat-label'>Approved</p>
            <p className='stat-value'>{stats ? stats.approved : '-'}</p>
          </div>
        </div>
        <div className='stat warning'>
          <span className='stat-icon'>
            <Hourglass size={20} />
          </span>
          <div>
            <p className='stat-label'>Pending approval</p>
            <p className='stat-value'>{stats ? stats.pending : '-'}</p>
          </div>
        </div>
        <div className='stat danger'>
          <span className='stat-icon'>
            <CircleX size={20} />
          </span>
          <div>
            <p className='stat-label'>Rejected</p>
            <p className='stat-value'>{stats ? stats.rejected : '-'}</p>
          </div>
        </div>
      </section>

      <section className='card table-card'>
        <div className='toolbar'>
          <div className='toolbar-group' style={{ flex: 1 }}>
            <input
              className='input'
              type='search'
              placeholder='Search by company name or email...'
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
            <select
              className='select'
              value={approval}
              onChange={(e) => {
                setApproval(e.target.value)
                setPage(1)
              }}
            >
              <option value=''>All approvals</option>
              <option value='pending'>Pending</option>
              <option value='approved'>Approved</option>
              <option value='rejected'>Rejected</option>
            </select>
            <select
              className='select'
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}
            >
              <option value=''>All accounts</option>
              <option value='active'>Active</option>
              <option value='suspended'>Suspended</option>
            </select>
          </div>
        </div>

        <table className='data-table'>
          <thead>
            <tr>
              <th>Company</th>
              <th>Approval</th>
              <th>Account</th>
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
            {!loading && !error && companies.length === 0 && (
              <tr>
                <td colSpan='4' className='table-message'>
                  No companies found.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              companies.map((c) => (
                <tr key={c.id}>
                  <td data-label='Company'>
                    <div className='cell-main'>
                      <Avatar name={c.company_name} url={c.logo_url} square />
                      <div>
                        <strong>{c.company_name}</strong>
                        <div className='muted'>{c.email}</div>
                      </div>
                    </div>
                  </td>
                  <td data-label='Approval'>
                    <Badge status={c.approval_status} text={approvalNames[c.approval_status]} />
                  </td>
                  <td data-label='Account'>
                    <Badge status={c.status} />
                  </td>
                  <td data-label='Actions' className='text-right'>
                    <div className='row-actions'>
                      <button className='icon-action' type='button' title='View' onClick={() => openDetails(c.id)}>
                        <Eye size={17} />
                      </button>
                      <button className='icon-action' type='button' title='Edit' onClick={() => openEditForm(c.id)}>
                        <Pencil size={17} />
                      </button>
                      {c.approval_status === 'pending' && (
                        <>
                          <button
                            className='icon-action success'
                            type='button'
                            title='Approve'
                            onClick={() => setConfirm({ type: 'approval', value: 'approved', company: c })}
                          >
                            <Check size={17} />
                          </button>
                          <button
                            className='icon-action danger'
                            type='button'
                            title='Reject'
                            onClick={() => setConfirm({ type: 'approval', value: 'rejected', company: c })}
                          >
                            <X size={17} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <Pagination meta={meta} onChange={setPage} />
      </section>

      {details && (
        <Modal
          title='Company details'
          size='lg'
          onClose={() => setDetails(null)}
          footer={
            <>
              <button className='btn btn-ghost' type='button' style={{ marginRight: 'auto' }} onClick={() => setDetails(null)}>
                Close
              </button>
              {details.approval_status !== 'approved' && (
                <button
                  className='btn btn-primary'
                  type='button'
                  onClick={() => setConfirm({ type: 'approval', value: 'approved', company: details })}
                >
                  <Check size={16} /> Approve
                </button>
              )}
              {details.approval_status === 'pending' && (
                <button
                  className='btn btn-danger-soft'
                  type='button'
                  onClick={() => setConfirm({ type: 'approval', value: 'rejected', company: details })}
                >
                  <X size={16} /> Reject
                </button>
              )}
              {details.status === 'active' ? (
                <button
                  className='btn btn-outline'
                  type='button'
                  onClick={() => setConfirm({ type: 'status', value: 'suspended', company: details })}
                >
                  <Ban size={16} /> Suspend
                </button>
              ) : (
                <button
                  className='btn btn-outline'
                  type='button'
                  onClick={() => setConfirm({ type: 'status', value: 'active', company: details })}
                >
                  Reactivate
                </button>
              )}
              <button className='btn btn-dark' type='button' onClick={() => openEditForm(details.id)}>
                <Pencil size={16} /> Edit
              </button>
            </>
          }
        >
          <div className='detail-header'>
            <Avatar name={details.company_name} url={details.logo_url} size='xl' square />
            <div>
              <h3>{details.company_name}</h3>
              <p className='sub'>{details.industry || 'Industry not specified'}</p>
              <div className='badges'>
                <Badge status={details.approval_status} text={approvalNames[details.approval_status]} />
                <Badge status={details.status} />
              </div>
            </div>
          </div>

          <div className='mini-stats'>
            <div className='mini-stat'>
              <span>Tasks published</span>
              <strong>{details.tasks_count}</strong>
            </div>
            <div className='mini-stat'>
              <span>Completed tasks</span>
              <strong>{details.completed_tasks_count}</strong>
            </div>
            <div className='mini-stat'>
              <span>Applications received</span>
              <strong>{details.applications_received}</strong>
            </div>
            <div className='mini-stat dark'>
              <span>Total payments</span>
              <strong>{formatMoney(details.total_payments)}</strong>
            </div>
          </div>

          <dl className='detail-grid'>
            <div className='detail-item'>
              <dt>Representative</dt>
              <dd>{details.representative}</dd>
            </div>
            <div className='detail-item'>
              <dt>Email</dt>
              <dd>{details.email}</dd>
            </div>
            <div className='detail-item'>
              <dt>Phone</dt>
              <dd>{details.phone || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Website</dt>
              <dd>
                {details.company_website ? (
                  <a href={details.company_website} target='_blank'>
                    {details.company_website}
                  </a>
                ) : (
                  '-'
                )}
              </dd>
            </div>
            <div className='detail-item'>
              <dt>Registered</dt>
              <dd>{formatDate(details.created_at)}</dd>
            </div>
          </dl>

          <section className='detail-block'>
            <h4>Company description</h4>
            <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
              {details.company_description || '-'}
            </div>
          </section>
        </Modal>
      )}

      {formOpen && (
        <Modal
          title={editId ? 'Edit company' : 'Add company'}
          size='lg'
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button className='btn btn-outline' type='button' onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button className='btn btn-primary' type='submit' form='company-form' disabled={saving}>
                {saving ? 'Saving...' : editId ? 'Save changes' : 'Add company'}
              </button>
            </>
          }
        >
          <form id='company-form' className='form-grid cols-2' onSubmit={saveCompany}>
            <h4 className='form-section span-2'>Company</h4>
            <div className={errors.company_name ? 'field has-error' : 'field'}>
              <label className='label'>Company name</label>
              <input className='input' name='company_name' value={form.company_name} onChange={handleChange} />
              <p className='field-error'>{errors.company_name}</p>
            </div>
            <div className={errors.company_industry ? 'field has-error' : 'field'}>
              <label className='label'>Industry</label>
              <input
                className='input'
                name='company_industry'
                value={form.company_industry}
                onChange={handleChange}
                placeholder='Software, Marketing...'
              />
              <p className='field-error'>{errors.company_industry}</p>
            </div>
            <div className={errors.company_website ? 'field has-error' : 'field'}>
              <label className='label'>
                Website <span className='optional'>Optional</span>
              </label>
              <input
                className='input'
                name='company_website'
                value={form.company_website}
                onChange={handleChange}
                placeholder='https://'
              />
              <p className='field-error'>{errors.company_website}</p>
            </div>
            <div className={errors.company_logo ? 'field has-error' : 'field'}>
              <label className='label'>
                Logo <span className='optional'>Optional</span>
              </label>
              <input
                className='input'
                type='file'
                accept='image/png,image/jpeg,image/webp'
                onChange={(e) => setLogo(e.target.files[0])}
              />
              <p className='field-error'>{errors.company_logo}</p>
            </div>
            <div className={errors.company_description ? 'field span-2 has-error' : 'field span-2'}>
              <label className='label'>Description</label>
              <textarea
                className='textarea'
                rows='3'
                name='company_description'
                value={form.company_description}
                onChange={handleChange}
              ></textarea>
              <p className='field-error'>{errors.company_description}</p>
            </div>

            <h4 className='form-section span-2'>Representative</h4>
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
              <input className='input' name='phone' value={form.phone} onChange={handleChange} />
              <p className='field-error'>{errors.phone}</p>
            </div>

            <h4 className='form-section span-2'>Account</h4>
            <div className='field'>
              <label className='label'>Approval</label>
              <select className='select' name='approval_status' value={form.approval_status} onChange={handleChange}>
                <option value='approved'>Approved</option>
                <option value='pending'>Pending review</option>
                <option value='rejected'>Rejected</option>
              </select>
            </div>
            <div className='field'>
              <label className='label'>Account status</label>
              <select className='select' name='status' value={form.status} onChange={handleChange}>
                <option value='active'>Active</option>
                <option value='suspended'>Suspended</option>
              </select>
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

      {confirm && (
        <ConfirmBox
          title={confirmTitle}
          message={confirmMessage}
          confirmText='Yes, continue'
          danger={confirm.value === 'rejected' || confirm.value === 'suspended'}
          loading={saving}
          onConfirm={runConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default Companies
