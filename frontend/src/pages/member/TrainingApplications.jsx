import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Clock3, ExternalLink, Info, Mail, Trash2 } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, getErrorMessage } from '../../utils'
import Badge from '../../components/Badge'
import ConfirmBox from '../../components/ConfirmBox'
import Pagination from '../../components/Pagination'

const tabs = [
  { value: '', label: 'All', countKey: 'all' },
  { value: 'pending', label: 'Waiting for answer', countKey: 'pending' },
  { value: 'accepted', label: 'Accepted', countKey: 'accepted' },
  { value: 'completed', label: 'Completed', countKey: 'completed' },
  { value: 'rejected', label: 'Not selected', countKey: 'rejected' },
]

// What each status means for the student.
const help = {
  pending: 'The company has not answered yet. You can still delete it.',
  accepted: 'You are in! Contact the company by email to start.',
  completed: 'You finished this training. It is in your portfolio.',
  rejected: 'The company chose other students this time. Try another training.',
}

// The student's training applications (a tab of "My applications").
const TrainingApplications = ({ setToast }) => {
  const token = localStorage.getItem('token')
  const [applications, setApplications] = useState([])
  const [meta, setMeta] = useState(null)
  const [counts, setCounts] = useState({})
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(null)
  const [saving, setSaving] = useState(false)

  const getApplications = async () => {
    setLoading(true)
    try {
      const result = await axios.get(API_URL + '/member/training-applications', {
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
    getApplications()
  }, [status, page])

  const deleteApplication = async () => {
    setSaving(true)
    try {
      const result = await axios.delete(API_URL + '/member/training-applications/' + deleting.id, {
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
          <p>No training applications here yet.</p>
          <Link className='btn btn-primary' to='/trainings'>
            Find a training
          </Link>
        </div>
      )}

      <div className='my-app-list'>
        {applications.map((application) => {
          const training = application.training
          return (
            <article key={application.id} className={'card my-app status-' + application.status}>
              <div className='my-app-head'>
                <div>
                  <h3>{training ? training.title : 'Deleted training'}</h3>
                  <p className='muted'>
                    <Building2 size={14} /> {training && training.company_name} · <Clock3 size={14} />{' '}
                    {training && training.duration_weeks + ' weeks'} · sent {formatDate(application.created_at)}
                  </p>
                </div>
                <Badge status={application.status} text={application.status_label} />
              </div>
              <p className={'status-help ' + application.status}>
                <Info size={15} /> {help[application.status]}
              </p>
              <p className='my-app-text'>{application.cover_letter}</p>
              {application.company_note && (
                <div className='company-reply'>
                  <strong>Company note:</strong> {application.company_note}
                </div>
              )}
              {application.links.length > 0 && (
                <div className='chip-list'>
                  {application.links.map((link) => (
                    <a key={link} className='chip' href={link} target='_blank' rel='noreferrer'>
                      {link.replace('https://', '')} <ExternalLink size={12} />
                    </a>
                  ))}
                </div>
              )}
              <div className='my-app-actions'>
                {application.company_email && (
                  <a className='btn btn-dark btn-sm' href={'mailto:' + application.company_email}>
                    <Mail size={14} /> {application.company_email}
                  </a>
                )}
                {application.status === 'completed' && (
                  <Link className='btn btn-outline btn-sm' to='/member/portfolio'>
                    See it in my portfolio
                  </Link>
                )}
                {training && training.status === 'open' && application.status === 'pending' && (
                  <Link className='btn btn-ghost btn-sm' to={'/trainings/' + training.slug}>
                    View training
                  </Link>
                )}
                {application.can_delete && (
                  <button className='btn btn-danger-soft btn-sm' type='button' onClick={() => setDeleting(application)}>
                    <Trash2 size={14} /> Delete
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>

      <div className='card mt-16'>
        <Pagination meta={meta} onChange={setPage} />
      </div>

      {deleting && (
        <ConfirmBox
          title='Delete this application?'
          message={
            'Your application for "' +
            (deleting.training ? deleting.training.title : '') +
            '" will be deleted and the company will be told.'
          }
          confirmText='Delete application'
          danger
          loading={saving}
          onConfirm={deleteApplication}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}

export default TrainingApplications
