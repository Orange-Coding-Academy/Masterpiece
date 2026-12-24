import axios from 'axios'
import { useEffect, useState } from 'react'
import { CheckCircle2, ClipboardList, DoorOpen, Eye, FileText, Lock, LockOpen, Trash2 } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, getErrorMessage } from '../../utils'
import Badge from '../../components/Badge'
import ConfirmBox from '../../components/ConfirmBox'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import Toast from '../../components/Toast'

// Every training opportunity from the companies. The admin can close, open or delete one.
const Trainings = () => {
  const token = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  const [trainings, setTrainings] = useState([])
  const [meta, setMeta] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [details, setDetails] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const getTrainings = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/admin/trainings', {
        headers: headers,
        params: { page: page, search: search, status: status },
      })
      setTrainings(result.data.data.items)
      setMeta(result.data.data.meta)
      setStats(result.data.data.stats)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getTrainings()
  }, [page, search, status])

  const openDetails = async (id) => {
    try {
      const result = await axios.get(API_URL + '/admin/trainings/' + id, { headers: headers })
      setDetails(result.data.data)
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  const changeStatus = async (training) => {
    const newStatus = training.status === 'open' ? 'closed' : 'open'
    try {
      const result = await axios.patch(
        API_URL + '/admin/trainings/' + training.id + '/status',
        { status: newStatus },
        { headers: headers },
      )
      setToast({ type: 'success', text: result.data.message })
      getTrainings()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  const removeTraining = async () => {
    setSaving(true)
    try {
      const result = await axios.delete(API_URL + '/admin/trainings/' + deleting.id, { headers: headers })
      setToast({ type: 'success', text: result.data.message })
      setDetails(null)
      getTrainings()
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
          Training opportunities posted by companies. They are shown to students right away; you can close or delete one if
          needed.
        </p>
      </div>

      <section className='stats'>
        <div className='stat dark'>
          <span className='stat-icon'>
            <ClipboardList size={20} />
          </span>
          <div>
            <p className='stat-label'>Trainings</p>
            <p className='stat-value'>{stats ? stats.total : '-'}</p>
          </div>
        </div>
        <div className='stat'>
          <span className='stat-icon'>
            <DoorOpen size={20} />
          </span>
          <div>
            <p className='stat-label'>Open now</p>
            <p className='stat-value'>{stats ? stats.open : '-'}</p>
          </div>
        </div>
        <div className='stat warning'>
          <span className='stat-icon'>
            <FileText size={20} />
          </span>
          <div>
            <p className='stat-label'>Applications</p>
            <p className='stat-value'>{stats ? stats.applications : '-'}</p>
          </div>
        </div>
        <div className='stat success'>
          <span className='stat-icon'>
            <CheckCircle2 size={20} />
          </span>
          <div>
            <p className='stat-label'>Students finished</p>
            <p className='stat-value'>{stats ? stats.completed : '-'}</p>
          </div>
        </div>
      </section>

      <section className='card table-card'>
        <div className='toolbar'>
          <div className='toolbar-group' style={{ flex: 1 }}>
            <input
              className='input'
              type='search'
              placeholder='Search by training or company...'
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
              <option value='open'>Open</option>
              <option value='closed'>Closed</option>
            </select>
          </div>
        </div>

        <table className='data-table'>
          <thead>
            <tr>
              <th>Training</th>
              <th>Company</th>
              <th>Applicants</th>
              <th>Seats</th>
              <th>Apply by</th>
              <th>Status</th>
              <th className='text-right'>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan='7' className='table-message'>
                  Loading...
                </td>
              </tr>
            )}
            {!loading && error && (
              <tr>
                <td colSpan='7' className='table-message error'>
                  {error}
                </td>
              </tr>
            )}
            {!loading && !error && trainings.length === 0 && (
              <tr>
                <td colSpan='7' className='table-message'>
                  No trainings found.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              trainings.map((training) => (
                <tr key={training.id}>
                  <td data-label='Training'>
                    <span className='cell-title'>{training.title}</span>
                    <small className='muted cell-sub'>
                      {training.mode_label} · {training.duration_weeks} weeks
                    </small>
                  </td>
                  <td data-label='Company'>{training.company_name}</td>
                  <td data-label='Applicants'>{training.applications_count}</td>
                  <td data-label='Seats'>
                    {training.seats - training.seats_left} / {training.seats}
                  </td>
                  <td data-label='Apply by'>{formatDate(training.deadline)}</td>
                  <td data-label='Status'>
                    <Badge status={training.status === 'open' && training.is_expired ? 'closed' : training.status} />
                  </td>
                  <td data-label='Actions' className='text-right'>
                    <div className='row-actions'>
                      <button className='icon-action' type='button' title='View' onClick={() => openDetails(training.id)}>
                        <Eye size={17} />
                      </button>
                      <button
                        className='icon-action'
                        type='button'
                        title={training.status === 'open' ? 'Close' : 'Open again'}
                        onClick={() => changeStatus(training)}
                      >
                        {training.status === 'open' ? <Lock size={17} /> : <LockOpen size={17} />}
                      </button>
                      <button className='icon-action danger' type='button' title='Delete' onClick={() => setDeleting(training)}>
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

      {details && (
        <Modal
          title={details.title}
          size='lg'
          onClose={() => setDetails(null)}
          footer={
            <button className='btn btn-dark' type='button' onClick={() => setDetails(null)}>
              Close
            </button>
          }
        >
          <dl className='detail-grid'>
            <div className='detail-item'>
              <dt>Company</dt>
              <dd>
                {details.company_name}
                <small className='muted cell-sub'>{details.company_email}</small>
              </dd>
            </div>
            <div className='detail-item'>
              <dt>Category</dt>
              <dd>{details.category || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Where</dt>
              <dd>
                {details.mode_label}
                {details.location ? ' · ' + details.location : ''}
              </dd>
            </div>
            <div className='detail-item'>
              <dt>Duration</dt>
              <dd>{details.duration_weeks} weeks</dd>
            </div>
            <div className='detail-item'>
              <dt>Starts</dt>
              <dd>{formatDate(details.start_date)}</dd>
            </div>
            <div className='detail-item'>
              <dt>Apply by</dt>
              <dd>{formatDate(details.deadline)}</dd>
            </div>
          </dl>
          <section className='detail-block'>
            <h4>Description</h4>
            <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
              {details.description}
            </div>
          </section>
          <section className='detail-block'>
            <h4>Applicants ({details.applications.length})</h4>
            {details.applications.length === 0 && <p className='muted'>No applications yet.</p>}
            <ul className='simple-list'>
              {details.applications.map((a) => (
                <li key={a.id}>
                  <span>
                    <strong>{a.student_name}</strong> <small className='muted'>{a.student_university}</small>
                  </span>
                  <Badge status={a.status} text={a.status_label} />
                </li>
              ))}
            </ul>
          </section>
        </Modal>
      )}

      {deleting && (
        <ConfirmBox
          title={'Delete "' + deleting.title + '"?'}
          message='The training and all its applications will be deleted, and the company will be told. This cannot be undone.'
          confirmText='Delete training'
          danger
          loading={saving}
          onConfirm={removeTraining}
          onCancel={() => setDeleting(null)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default Trainings
