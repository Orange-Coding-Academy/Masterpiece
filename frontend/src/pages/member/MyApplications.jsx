import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Building2, ExternalLink, Info, Pencil, Trash2 } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage, getFieldErrors, statusHelp } from '../../utils'
import Badge from '../../components/Badge'
import ConfirmBox from '../../components/ConfirmBox'
import LinksInput from '../../components/LinksInput'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import Toast from '../../components/Toast'
import TrainingApplications from './TrainingApplications'

const tabs = [
  { value: '', label: 'All', countKey: 'all' },
  { value: 'pending', label: 'Waiting for answer', countKey: 'pending' },
  { value: 'accepted', label: 'Accepted', countKey: 'accepted' },
  { value: 'rejected', label: 'Rejected', countKey: 'rejected' },
]

const MyApplications = () => {
  const token = localStorage.getItem('token')
  const [searchParams, setSearchParams] = useSearchParams()
  // Two kinds of applications: tasks and trainings (?type=trainings)
  const type = searchParams.get('type') === 'trainings' ? 'trainings' : 'tasks'
  const [applications, setApplications] = useState([])
  const [meta, setMeta] = useState(null)
  const [counts, setCounts] = useState({})
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [editing, setEditing] = useState(null)
  const [coverLetter, setCoverLetter] = useState('')
  const [solution, setSolution] = useState('')
  const [links, setLinks] = useState([])
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [toast, setToast] = useState(
    searchParams.get('sent') ? { type: 'success', text: 'Your application was sent to the company.' } : null,
  )

  const getApplications = async () => {
    setLoading(true)
    try {
      const result = await axios.get(API_URL + '/member/applications', {
        headers: { Authorization: `Bearer ${token}` },
        params: { status: status, page: page },
      })
      setApplications(result.data.data.items)
      setMeta(result.data.data.meta)
      setCounts(result.data.data.counts)
      setError('')
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    if (type === 'tasks') getApplications()
  }, [status, page, type])

  const openEdit = (application) => {
    setEditing(application)
    setCoverLetter(application.cover_letter || '')
    setSolution(application.proposed_solution || '')
    setLinks(application.extra_links.length > 0 ? application.extra_links : [''])
    setErrors({})
  }

  const saveEdit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      const result = await axios.put(
        API_URL + '/member/applications/' + editing.id,
        { cover_letter: coverLetter, proposed_solution: solution, extra_links: links },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setToast({ type: 'success', text: result.data.message })
      setEditing(null)
      getApplications()
    } catch (err) {
      setErrors(getFieldErrors(err))
      if (!err.response || err.response.status !== 422) setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSaving(false)
  }

  const deleteApplication = async () => {
    setSaving(true)
    try {
      const result = await axios.delete(API_URL + '/member/applications/' + deleting.id, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setToast({ type: 'success', text: result.data.message })
      getApplications()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setDeleting(null)
    setSaving(false)
  }

  return (
    <>
      <div className='page-intro'>
        <p>
          {type === 'tasks'
            ? "Every application you sent and the company's answer. While the company has not answered, you can still edit or delete it."
            : 'Your applications for training opportunities. When a company accepts you, its email shows here so you can contact them.'}
        </p>
        <Link className='btn btn-primary' to={type === 'tasks' ? '/member/find' : '/trainings'}>
          {type === 'tasks' ? 'Find tasks' : 'Find trainings'}
        </Link>
      </div>

      <div className='type-switch'>
        <button type='button' className={type === 'tasks' ? 'active' : ''} onClick={() => setSearchParams({})}>
          Tasks
        </button>
        <button
          type='button'
          className={type === 'trainings' ? 'active' : ''}
          onClick={() => setSearchParams({ type: 'trainings' })}
        >
          Trainings
        </button>
      </div>

      {type === 'trainings' && <TrainingApplications setToast={setToast} />}

      {type === 'tasks' && (
        <>
          <section className='card'>
            <div className='toolbar'>
              <div className='tabs'>
                {tabs.map((tab) => (
                  <button
                    key={tab.value}
                    type='button'
                    className={status === tab.value ? 'tab active' : 'tab'}
                    onClick={() => {
                      setStatus(tab.value)
                      setPage(1)
                    }}
                  >
                    {tab.label} <span className='tab-count'>{counts[tab.countKey] || 0}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {loading && <p className='muted'>Loading...</p>}
          {!loading && error && <div className='form-alert'>{error}</div>}
          {!loading && !error && applications.length === 0 && (
            <div className='card empty-box'>
              <p>No applications here yet.</p>
              <Link className='btn btn-primary' to='/member/find'>
                Find a task
              </Link>
            </div>
          )}

          <div className='my-app-list'>
            {applications.map((application) => (
              <article key={application.id} className={'card my-app status-' + application.status}>
                <div className='my-app-head'>
                  <div>
                    <h3>{application.task ? application.task.title : 'Deleted task'}</h3>
                    <p className='muted'>
                      <Building2 size={14} /> {application.task && application.task.company_name} · sent{' '}
                      {formatDate(application.created_at)}
                      {application.task && ' · ' + formatMoney(application.task.budget)}
                    </p>
                  </div>
                  <Badge status={application.status} />
                </div>
                {statusHelp[application.status] && (
                  <p className={'status-help ' + application.status}>
                    <Info size={15} /> {statusHelp[application.status]}
                  </p>
                )}
                <p className='my-app-text'>{application.cover_letter}</p>
                {application.company_feedback && (
                  <div className='company-reply'>
                    <strong>Company reply:</strong> {application.company_feedback}
                  </div>
                )}
                {application.extra_links.length > 0 && (
                  <div className='chip-list'>
                    {application.extra_links.map((link) => (
                      <a key={link} className='chip' href={link} target='_blank' rel='noreferrer'>
                        {link.replace('https://', '')} <ExternalLink size={12} />
                      </a>
                    ))}
                  </div>
                )}
                <div className='my-app-actions'>
                  {application.task && application.task.status === 'open' && (
                    <Link className='btn btn-ghost btn-sm' to={'/member/find/' + application.task.slug}>
                      View task
                    </Link>
                  )}
                  {application.status === 'accepted' && application.task && (
                    <Link className='btn btn-dark btn-sm' to={'/member/tasks/' + application.task.id}>
                      Go to the task
                    </Link>
                  )}
                  {application.can_edit && (
                    <>
                      <button className='btn btn-outline btn-sm' type='button' onClick={() => openEdit(application)}>
                        <Pencil size={14} /> Edit
                      </button>
                      <button className='btn btn-danger-soft btn-sm' type='button' onClick={() => setDeleting(application)}>
                        <Trash2 size={14} /> Delete
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className='card mt-16'>
            <Pagination meta={meta} onChange={setPage} />
          </div>
        </>
      )}

      {editing && (
        <Modal
          title='Edit application'
          size='lg'
          onClose={() => setEditing(null)}
          footer={
            <>
              <button className='btn btn-outline' type='button' onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button className='btn btn-primary' type='submit' form='edit-app-form' disabled={saving}>
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </>
          }
        >
          <form id='edit-app-form' className='form-grid' onSubmit={saveEdit}>
            <p className='hint'>The company gets a notification when you save the changes.</p>
            <div className={errors.cover_letter ? 'field has-error' : 'field'}>
              <label className='label'>Cover letter</label>
              <textarea
                className='textarea'
                rows='5'
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
              ></textarea>
              <p className='field-error'>{errors.cover_letter}</p>
            </div>
            <div className={errors.proposed_solution ? 'field has-error' : 'field'}>
              <label className='label'>How will you solve the task?</label>
              <textarea className='textarea' rows='5' value={solution} onChange={(e) => setSolution(e.target.value)}></textarea>
              <p className='field-error'>{errors.proposed_solution}</p>
            </div>
            <div className='field'>
              <label className='label'>Extra links</label>
              <LinksInput links={links} setLinks={setLinks} errors={errors} />
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <ConfirmBox
          title='Delete this application?'
          message={
            'Your application for "' +
            (deleting.task ? deleting.task.title : '') +
            '" will be deleted and the company will be told.'
          }
          confirmText='Delete application'
          danger
          loading={saving}
          onConfirm={deleteApplication}
          onCancel={() => setDeleting(null)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default MyApplications
