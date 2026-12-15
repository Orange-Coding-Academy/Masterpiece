import axios from 'axios'
import { useEffect, useState } from 'react'
import { CheckCircle2, ClipboardList, DoorOpen, Eye, Loader, Send } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatLabel, formatMoney, getErrorMessage } from '../../utils'
import Badge from '../../components/Badge'
import FileList from '../../components/FileList'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import Toast from '../../components/Toast'

const Tasks = () => {
  const token = localStorage.getItem('token')

  const [tasks, setTasks] = useState([])
  const [meta, setMeta] = useState(null)
  const [stats, setStats] = useState(null)
  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('newest')
  const [details, setDetails] = useState(null)
  const [toast, setToast] = useState(null)

  const getTasks = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/admin/tasks', {
        headers: { Authorization: `Bearer ${token}` },
        params: { page: page, search: search, company_id: companyId, status: status, sort: sort },
      })
      setTasks(result.data.data.items)
      setMeta(result.data.data.meta)
      setStats(result.data.data.stats)
      setCompanies(result.data.data.filters.companies)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getTasks()
  }, [page, search, companyId, status, sort])

  const openDetails = async (id) => {
    try {
      const result = await axios.get(API_URL + '/admin/tasks/' + id, { headers: { Authorization: `Bearer ${token}` } })
      setDetails(result.data.data)
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  return (
    <>
      <div className='page-intro'>
        <p>Every task published by companies. Companies create and manage their tasks; administrators follow them here.</p>
      </div>

      <section className='stats'>
        <div className='stat dark'>
          <span className='stat-icon'>
            <ClipboardList size={20} />
          </span>
          <div>
            <p className='stat-label'>Total tasks</p>
            <p className='stat-value'>{stats ? stats.total : '-'}</p>
          </div>
        </div>
        <div className='stat'>
          <span className='stat-icon'>
            <DoorOpen size={20} />
          </span>
          <div>
            <p className='stat-label'>Open</p>
            <p className='stat-value'>{stats ? stats.open : '-'}</p>
          </div>
        </div>
        <div className='stat'>
          <span className='stat-icon'>
            <Loader size={20} />
          </span>
          <div>
            <p className='stat-label'>In progress</p>
            <p className='stat-value'>{stats ? stats.in_progress : '-'}</p>
          </div>
        </div>
        <div className='stat warning'>
          <span className='stat-icon'>
            <Send size={20} />
          </span>
          <div>
            <p className='stat-label'>Under review</p>
            <p className='stat-value'>{stats ? stats.under_review : '-'}</p>
          </div>
        </div>
        <div className='stat success'>
          <span className='stat-icon'>
            <CheckCircle2 size={20} />
          </span>
          <div>
            <p className='stat-label'>Completed</p>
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
              placeholder='Search by task title...'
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
              <option value='draft'>Draft</option>
              <option value='open'>Open</option>
              <option value='in_progress'>In progress</option>
              <option value='under_review'>Under review</option>
              <option value='changes_requested'>Changes requested</option>
              <option value='awaiting_admin_approval'>Awaiting admin approval</option>
              <option value='completed'>Completed</option>
              <option value='cancelled'>Cancelled</option>
            </select>
            <select className='select' value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value='newest'>Newest first</option>
              <option value='oldest'>Oldest first</option>
              <option value='budget_high'>Budget: high to low</option>
              <option value='budget_low'>Budget: low to high</option>
            </select>
          </div>
        </div>

        <table className='data-table'>
          <thead>
            <tr>
              <th>Task</th>
              <th>Company</th>
              <th className='text-right'>Budget</th>
              <th>Applications</th>
              <th>Student</th>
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
            {!loading && !error && tasks.length === 0 && (
              <tr>
                <td colSpan='7' className='table-message'>
                  No tasks found.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              tasks.map((t) => (
                <tr key={t.id}>
                  <td data-label='Task'>
                    <span className='cell-title'>{t.title}</span>
                  </td>
                  <td data-label='Company'>{t.company_name || '-'}</td>
                  <td data-label='Budget' className='text-right'>
                    <span className='money'>{formatMoney(t.budget)}</span>
                  </td>
                  <td data-label='Applications'>{t.applications_count}</td>
                  <td data-label='Student'>{t.assigned_student || <span className='muted'>Not assigned</span>}</td>
                  <td data-label='Status'>
                    <Badge status={t.status} />
                  </td>
                  <td data-label='Actions' className='text-right'>
                    <div className='row-actions'>
                      <button className='icon-action' type='button' title='View' onClick={() => openDetails(t.id)}>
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
          title={details.title}
          size='lg'
          onClose={() => setDetails(null)}
          footer={
            <button className='btn btn-dark' type='button' onClick={() => setDetails(null)}>
              Close
            </button>
          }
        >
          <div className='badges' style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
            <Badge status={details.status} />
            <span className='badge'>{details.category || 'Uncategorized'}</span>
          </div>

          <div className='mini-stats'>
            <div className='mini-stat dark'>
              <span>Budget</span>
              <strong>{formatMoney(details.budget)}</strong>
            </div>
            <div className='mini-stat'>
              <span>Applications</span>
              <strong>{details.applications_count}</strong>
            </div>
            <div className='mini-stat'>
              <span>Estimated days</span>
              <strong>{details.estimated_days || '-'}</strong>
            </div>
            <div className='mini-stat'>
              <span>Deadline</span>
              <strong style={{ fontSize: 16 }}>{formatDate(details.deadline)}</strong>
            </div>
          </div>

          <dl className='detail-grid'>
            <div className='detail-item'>
              <dt>Company</dt>
              <dd>{details.company ? details.company.name : '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Assigned student</dt>
              <dd>{details.student ? details.student.name : <span className='muted'>Not assigned yet</span>}</dd>
            </div>
            <div className='detail-item'>
              <dt>Payment</dt>
              <dd>{details.payment ? formatLabel(details.payment.status) : <span className='muted'>No payment yet</span>}</dd>
            </div>
            <div className='detail-item'>
              <dt>Created</dt>
              <dd>{formatDate(details.created_at)}</dd>
            </div>
            <div className='detail-item wide'>
              <dt>Required skills</dt>
              <dd>
                <div className='chip-list'>
                  {details.required_skills.map((s) => (
                    <span className='chip purple' key={s.name}>
                      {s.name}
                    </span>
                  ))}
                </div>
              </dd>
            </div>
            <div className='detail-item'>
              <dt>Required tools</dt>
              <dd>{details.required_tools.length > 0 ? details.required_tools.join(', ') : '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Programming languages</dt>
              <dd>{details.programming_languages.length > 0 ? details.programming_languages.join(', ') : '-'}</dd>
            </div>
          </dl>

          <section className='detail-block'>
            <h4>Description</h4>
            <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
              {details.description}
            </div>
          </section>
          <section className='detail-block'>
            <h4>Requirements</h4>
            <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
              {details.requirements || '-'}
            </div>
          </section>
          <section className='detail-block'>
            <h4>Expected deliverables</h4>
            <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
              {details.expected_deliverables || '-'}
            </div>
          </section>
          {details.workflow_instructions && (
            <section className='detail-block'>
              <h4>Workflow instructions</h4>
              <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                {details.workflow_instructions}
              </div>
            </section>
          )}
          {details.coding_example && (
            <section className='detail-block'>
              <h4>Coding example</h4>
              <pre className='code-block'>{details.coding_example}</pre>
            </section>
          )}
          {details.submission_description && (
            <section className='detail-block'>
              <h4>Student's work</h4>
              <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                {details.submission_description}
              </div>
              <FileList link={details.submission_link} files={details.submission_files} />
            </section>
          )}
        </Modal>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default Tasks
