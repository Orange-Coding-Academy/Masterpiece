import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Building2, CalendarDays, Eye, Info, Send } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage, statusHelp } from '../../utils'
import Badge from '../../components/Badge'
import Countdown, { deadlineState } from '../../components/Countdown'
import Pagination from '../../components/Pagination'
import SendWorkModal from '../../components/SendWorkModal'
import Toast from '../../components/Toast'

const tabs = [
  { value: '', label: 'All active', countKey: 'all' },
  { value: 'in_progress', label: 'To do', countKey: 'in_progress' },
  { value: 'changes_requested', label: 'Need changes', countKey: 'changes_requested' },
  { value: 'under_review', label: 'Sent, waiting', countKey: 'under_review' },
]

// "My tasks": the tasks the company gave to this student.
const MyTasks = () => {
  const token = localStorage.getItem('token')
  const [tasks, setTasks] = useState([])
  const [meta, setMeta] = useState(null)
  const [counts, setCounts] = useState({})
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sendTask, setSendTask] = useState(null)
  const [toast, setToast] = useState(null)

  const getTasks = async () => {
    setLoading(true)
    try {
      const result = await axios.get(API_URL + '/member/tasks', {
        headers: { Authorization: `Bearer ${token}` },
        params: { status: status, page: page },
      })
      setTasks(result.data.data.items)
      setMeta(result.data.data.meta)
      setCounts(result.data.data.counts)
      setError('')
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getTasks()
  }, [status, page])

  const afterSend = (text) => {
    setSendTask(null)
    setToast({ type: 'success', text: text })
    getTasks()
  }

  return (
    <>
      <div className='page-intro'>
        <p>
          The tasks companies gave you. Open a task to read it, then press Send when your work is ready. Green border = more than
          a day left, orange = less than a day, red card = the company wants changes.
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
                {tab.label} <span className='tab-count'>{counts[tab.countKey] || 0}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {loading && <p className='muted'>Loading...</p>}
      {!loading && error && <div className='form-alert'>{error}</div>}
      {!loading && !error && tasks.length === 0 && (
        <div className='card empty-box'>
          <p>You have no active tasks here.</p>
          <Link className='btn btn-primary' to='/member/find'>
            Find a task
          </Link>
        </div>
      )}

      <div className='my-task-grid'>
        {tasks.map((task) => {
          // The border color shows how much time is left.
          const timeState = task.status === 'under_review' ? 'sent' : deadlineState(task.ends_at)
          return (
            <article
              key={task.id}
              className={'my-task time-' + timeState + (task.status === 'changes_requested' ? ' needs-changes' : '')}
            >
              {task.status === 'changes_requested' && (
                <div className='task-alert'>
                  <AlertTriangle size={16} /> The company asked for changes
                </div>
              )}
              <div className='my-task-top'>
                <Badge status={task.status} text={task.status_label} />
                <span className='money'>{formatMoney(task.budget)}</span>
              </div>
              <h3>{task.title}</h3>
              <p className='task-company'>
                <Building2 size={14} /> {task.company_name}
              </p>
              {task.revision_feedback && <p className='task-feedback'>{task.revision_feedback}</p>}
              <p className='status-help'>
                <Info size={15} /> {statusHelp[task.status]}
              </p>
              <div className='task-time'>
                <span>
                  <CalendarDays size={14} /> {formatDate(task.deadline)}
                </span>
                {task.status === 'under_review' ? (
                  <span className='countdown sent'>Sent, waiting for review</span>
                ) : (
                  <Countdown endsAt={task.ends_at} />
                )}
              </div>
              <div className='task-actions'>
                <Link className='btn btn-outline btn-sm' to={'/member/tasks/' + task.id}>
                  <Eye size={15} /> View
                </Link>
                {task.can_send && (
                  <button className='btn btn-primary btn-sm' type='button' onClick={() => setSendTask(task)}>
                    <Send size={15} /> Send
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

      {sendTask && <SendWorkModal task={sendTask} onClose={() => setSendTask(null)} onSent={afterSend} />}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default MyTasks
