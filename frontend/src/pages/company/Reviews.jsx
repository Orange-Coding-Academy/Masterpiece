import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDateTime, formatMoney, getErrorMessage, scoreColor } from '../../utils'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Pagination from '../../components/Pagination'

const tabs = [
  { value: 'under_review', label: 'Under review' },
  { value: 'changes_requested', label: 'Changes requested' },
  { value: 'awaiting_admin_approval', label: 'Paid · awaiting admin' },
  { value: 'completed', label: 'Completed' },
]

// The list of work that students sent.
const CompanyReviews = () => {
  const token = localStorage.getItem('token')
  const [tasks, setTasks] = useState([])
  const [meta, setMeta] = useState(null)
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('under_review')
  const [page, setPage] = useState(1)

  useEffect(() => {
    const getReviews = async () => {
      setLoading(true)
      setError('')
      try {
        const result = await axios.get(API_URL + '/company/reviews', {
          headers: { Authorization: `Bearer ${token}` },
          params: { status: status, page: page },
        })
        setTasks(result.data.data.items)
        setMeta(result.data.data.meta)
        setCounts(result.data.data.counts)
      } catch (err) {
        setError(getErrorMessage(err))
      }
      setLoading(false)
    }
    getReviews()
  }, [status, page])

  return (
    <>
      <div className='page-intro'>
        <p>
          Work that students sent for your tasks. Open a task to check it with the AI review, then approve and pay, or ask the
          student for changes.
        </p>
      </div>

      <section className='card table-card'>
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
                <span className='tab-count'>{counts[tab.value] || 0}</span>
              </button>
            ))}
          </div>
        </div>

        <table className='data-table'>
          <thead>
            <tr>
              <th>Task</th>
              <th>Student</th>
              <th className='text-right'>Amount</th>
              <th>AI match</th>
              <th>Status</th>
              <th className='text-right'>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan='6' className='table-message'>
                  Loading...
                </td>
              </tr>
            )}
            {!loading && error && (
              <tr>
                <td colSpan='6' className='table-message error'>
                  {error}
                </td>
              </tr>
            )}
            {!loading && !error && tasks.length === 0 && (
              <tr>
                <td colSpan='6' className='table-message'>
                  Nothing here. When a student sends work, it will appear here.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              tasks.map((task) => (
                <tr key={task.id}>
                  <td data-label='Task'>
                    <span className='cell-title'>{task.title}</span>
                    <small className='muted cell-sub'>Sent {formatDateTime(task.submitted_at)}</small>
                  </td>
                  <td data-label='Student'>
                    <div className='cell-main'>
                      <Avatar name={task.student_name} url={task.student_avatar_url} size='sm' />
                      <span>{task.student_name}</span>
                    </div>
                  </td>
                  <td data-label='Amount' className='text-right'>
                    <span className='money'>{formatMoney(task.budget)}</span>
                  </td>
                  <td data-label='AI match'>
                    {task.ai_score === null ? (
                      <span className='muted'>Not checked</span>
                    ) : (
                      <span className={'score-chip ' + scoreColor(task.ai_score)}>{task.ai_score}%</span>
                    )}
                  </td>
                  <td data-label='Status'>
                    <Badge status={task.status} text={task.status_label} />
                  </td>
                  <td data-label='Actions' className='text-right'>
                    <Link className='btn btn-outline btn-sm' to={'/company/reviews/' + task.id}>
                      <Eye size={15} /> {task.status === 'under_review' ? 'Review' : 'View'}
                    </Link>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <Pagination meta={meta} onChange={setPage} />
      </section>
    </>
  )
}

export default CompanyReviews
