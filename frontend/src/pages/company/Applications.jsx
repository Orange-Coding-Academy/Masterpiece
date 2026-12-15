import axios from 'axios'
import { useEffect, useState } from 'react'
import { Check, Eye, X } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatDateTime, formatMoney, getErrorMessage } from '../../utils'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import Toast from '../../components/Toast'

const tabs = [
  { value: '', label: 'All', countKey: 'all' },
  { value: 'pending', label: 'Pending', countKey: 'pending' },
  { value: 'accepted', label: 'Accepted', countKey: 'accepted' },
  { value: 'rejected', label: 'Rejected', countKey: 'rejected' },
]

const CompanyApplications = () => {
  const token = localStorage.getItem('token')

  const [applications, setApplications] = useState([])
  const [meta, setMeta] = useState(null)
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [details, setDetails] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const getApplications = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/company/applications', {
        headers: { Authorization: `Bearer ${token}` },
        params: { status: status, search: search, page: page, per_page: 9 },
      })
      setApplications(result.data.data.items)
      setMeta(result.data.data.meta)
      setCounts(result.data.data.counts)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getApplications()
  }, [status, search, page])

  const openDetails = async (id) => {
    try {
      const result = await axios.get(API_URL + '/company/applications/' + id, { headers: { Authorization: `Bearer ${token}` } })
      setDetails(result.data.data)
      setFeedback('')
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  // action = 'accept' or 'reject'
  const answer = async (action) => {
    setSaving(true)
    try {
      const result = await axios.post(
        API_URL + '/company/applications/' + details.id + '/' + action,
        { feedback: feedback },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setToast({ type: 'success', text: result.data.message })
      setDetails(null)
      getApplications()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSaving(false)
  }

  return (
    <>
      <div className='page-intro'>
        <p>
          Students who want to work on your tasks. Open an application to read it, then accept the student you want or reject it.
        </p>
      </div>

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
                {tab.label}
                <span className='tab-count'>{counts[tab.countKey] || 0}</span>
              </button>
            ))}
          </div>
          <input
            className='input'
            type='search'
            placeholder='Search by student or task...'
            style={{ maxWidth: 260 }}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
      </section>

      {loading && <p className='muted'>Loading...</p>}
      {!loading && error && <div className='form-alert'>{error}</div>}
      {!loading && !error && applications.length === 0 && <div className='card table-message'>No applications here yet.</div>}

      {!loading && !error && applications.length > 0 && (
        <div className='app-grid'>
          {applications.map((app) => (
            <article className='card app-card' key={app.id}>
              <div className='app-card-head'>
                <Avatar name={app.student_name} url={app.student_avatar_url} />
                <div>
                  <strong>{app.student_name}</strong>
                  <small className='muted'>{app.student_university || 'Student'}</small>
                </div>
                <Badge status={app.status} />
              </div>
              <p className='app-card-task'>
                Applied for <strong>{app.task_title}</strong>
              </p>
              <p className='app-card-text'>{app.cover_letter_preview || 'No cover letter.'}</p>
              <div className='app-card-foot'>
                <span className='muted'>
                  {formatDate(app.created_at)} · {formatMoney(app.task_budget)}
                </span>
                <button className='btn btn-outline btn-sm' type='button' onClick={() => openDetails(app.id)}>
                  <Eye size={15} /> View
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className='card mt-16'>
        <Pagination meta={meta} onChange={setPage} />
      </div>

      {details && (
        <Modal
          title='Application details'
          size='lg'
          onClose={() => setDetails(null)}
          footer={
            <>
              <button className='btn btn-ghost' type='button' style={{ marginRight: 'auto' }} onClick={() => setDetails(null)}>
                Close
              </button>
              {details.can_answer && (
                <>
                  <button className='btn btn-danger-soft' type='button' disabled={saving} onClick={() => answer('reject')}>
                    <X size={16} /> Reject
                  </button>
                  <button className='btn btn-primary' type='button' disabled={saving} onClick={() => answer('accept')}>
                    <Check size={16} /> Accept student
                  </button>
                </>
              )}
            </>
          }
        >
          <div className='detail-header'>
            <Avatar name={details.student.name} url={details.student.avatar_url} size='lg' />
            <div>
              <h3>{details.student.name}</h3>
              <p className='sub'>
                Applied for <strong>{details.task.title}</strong>
              </p>
              <div className='badges'>
                <Badge status={details.status} />
                <span className='badge'>Sent {formatDateTime(details.created_at)}</span>
              </div>
            </div>
          </div>

          <dl className='detail-grid'>
            <div className='detail-item'>
              <dt>Email</dt>
              <dd>{details.student.email}</dd>
            </div>
            <div className='detail-item'>
              <dt>Phone</dt>
              <dd>{details.student.phone || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>University</dt>
              <dd>{details.student.university || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Major</dt>
              <dd>{details.student.major || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Completed tasks on TaskBridge</dt>
              <dd>{details.student.completed_tasks}</dd>
            </div>
            <div className='detail-item'>
              <dt>Task budget</dt>
              <dd>{formatMoney(details.task.budget)}</dd>
            </div>
          </dl>

          <section className='detail-block'>
            <h4>Cover letter</h4>
            <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
              {details.cover_letter || '-'}
            </div>
          </section>
          <section className='detail-block'>
            <h4>Proposed solution</h4>
            <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
              {details.proposed_solution || '-'}
            </div>
          </section>

          {details.can_answer && (
            <div className='field mt-16'>
              <label className='label'>
                Message to the student <span className='optional'>Optional</span>
              </label>
              <textarea
                className='textarea'
                rows='3'
                placeholder='e.g. Welcome! Please send a first draft by Thursday.'
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
              ></textarea>
            </div>
          )}
          {!details.can_answer && details.company_feedback && (
            <section className='detail-block'>
              <h4>Your message</h4>
              <div className='detail-text'>{details.company_feedback}</div>
            </section>
          )}
        </Modal>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default CompanyApplications
