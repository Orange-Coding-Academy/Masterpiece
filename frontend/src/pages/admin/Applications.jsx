import axios from 'axios'
import { useEffect, useState } from 'react'
import { CheckCircle2, CircleX, Eye, FileText, Hourglass } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatDateTime, formatMoney, getErrorMessage } from '../../utils'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import Toast from '../../components/Toast'

const Applications = () => {
  const token = localStorage.getItem('token')

  const [applications, setApplications] = useState([])
  const [meta, setMeta] = useState(null)
  const [stats, setStats] = useState(null)
  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [status, setStatus] = useState('')
  const [details, setDetails] = useState(null)
  const [toast, setToast] = useState(null)

  const getApplications = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/admin/applications', {
        headers: { Authorization: `Bearer ${token}` },
        params: { page: page, search: search, company_id: companyId, status: status },
      })
      setApplications(result.data.data.items)
      setMeta(result.data.data.meta)
      setStats(result.data.data.stats)
      setCompanies(result.data.data.filters.companies)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getApplications()
  }, [page, search, companyId, status])

  const openDetails = async (id) => {
    try {
      const result = await axios.get(API_URL + '/admin/applications/' + id, { headers: { Authorization: `Bearer ${token}` } })
      setDetails(result.data.data)
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  return (
    <>
      <div className='page-intro'>
        <p>Applications sent by students. Companies decide who to accept; administrators follow the process here.</p>
      </div>

      <section className='stats'>
        <div className='stat dark'>
          <span className='stat-icon'>
            <FileText size={20} />
          </span>
          <div>
            <p className='stat-label'>Total applications</p>
            <p className='stat-value'>{stats ? stats.total : '-'}</p>
          </div>
        </div>
        <div className='stat warning'>
          <span className='stat-icon'>
            <Hourglass size={20} />
          </span>
          <div>
            <p className='stat-label'>Pending</p>
            <p className='stat-value'>{stats ? stats.pending : '-'}</p>
          </div>
        </div>
        <div className='stat success'>
          <span className='stat-icon'>
            <CheckCircle2 size={20} />
          </span>
          <div>
            <p className='stat-label'>Accepted</p>
            <p className='stat-value'>{stats ? stats.accepted : '-'}</p>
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
              placeholder='Search by student name or task title...'
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
            <select
              className='select'
              value={companyId}
              onChange={(e) => {
                setCompanyId(e.target.value)
                setPage(1)
              }}
            >
              <option value=''>All companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              className='select'
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}
            >
              <option value=''>All statuses</option>
              <option value='pending'>Pending</option>
              <option value='accepted'>Accepted</option>
              <option value='rejected'>Rejected</option>
            </select>
          </div>
        </div>

        <table className='data-table'>
          <thead>
            <tr>
              <th>Student</th>
              <th>Task</th>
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
            {!loading && !error && applications.length === 0 && (
              <tr>
                <td colSpan='4' className='table-message'>
                  No applications found.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              applications.map((a) => (
                <tr key={a.id}>
                  <td data-label='Student'>
                    <div className='cell-main'>
                      <Avatar name={a.student_name} url={a.student_avatar_url} />
                      <strong>{a.student_name || 'Unknown'}</strong>
                    </div>
                  </td>
                  <td data-label='Task'>
                    <span className='cell-title'>{a.task_title || '-'}</span>
                  </td>
                  <td data-label='Status'>
                    <Badge status={a.status} />
                  </td>
                  <td data-label='Actions' className='text-right'>
                    <div className='row-actions'>
                      <button className='icon-action' type='button' title='View' onClick={() => openDetails(a.id)}>
                        <Eye size={17} />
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
          title='Application details'
          size='lg'
          onClose={() => setDetails(null)}
          footer={
            <button className='btn btn-dark' type='button' onClick={() => setDetails(null)}>
              Close
            </button>
          }
        >
          <div className='detail-header'>
            <Avatar name={details.student.name} url={details.student.avatar_url} size='lg' />
            <div>
              <h3>{details.student.name}</h3>
              <p className='sub'>
                applied to <strong>{details.task.title}</strong>
              </p>
              <div className='badges'>
                <Badge status={details.status} />
                <span className='badge'>Sent {formatDateTime(details.created_at)}</span>
              </div>
            </div>
          </div>

          <dl className='detail-grid'>
            <div className='detail-item'>
              <dt>Student email</dt>
              <dd>{details.student.email || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Student phone</dt>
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
              <dt>Task</dt>
              <dd>
                {details.task.title}
                <br />
                <span className='muted'>{formatMoney(details.task.budget)}</span>
              </dd>
            </div>
            <div className='detail-item'>
              <dt>Task status</dt>
              <dd>
                <Badge status={details.task.status} />
              </dd>
            </div>
            <div className='detail-item'>
              <dt>Company</dt>
              <dd>{details.company ? details.company.name : '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Task deadline</dt>
              <dd>{formatDate(details.task.deadline)}</dd>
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
          {details.company_feedback && (
            <section className='detail-block'>
              <h4>Company feedback</h4>
              <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                {details.company_feedback}
              </div>
            </section>
          )}
        </Modal>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default Applications
