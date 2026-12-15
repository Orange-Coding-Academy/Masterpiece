import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Clock3, Globe, Send, Users } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage } from '../../utils'
import Avatar from '../../components/Avatar'

// One open task. The "Apply" button needs the student to be logged in.
const TaskDetails = () => {
  const { slug } = useParams()
  const navigate = useNavigate()
  const allTasksLink = useLocation().pathname.startsWith('/member') ? '/member/find' : '/tasks'
  const [task, setTask] = useState(null)
  const [error, setError] = useState('')

  const savedUser = localStorage.getItem('user')
  const user = localStorage.getItem('token') && savedUser ? JSON.parse(savedUser) : null

  useEffect(() => {
    const getTask = async () => {
      try {
        const result = await axios.get(API_URL + '/tasks/' + slug)
        setTask(result.data.data)
        document.title = result.data.data.title + ' · TaskBridge'
      } catch (err) {
        setError(err.response && err.response.status === 404 ? 'This task is not open anymore.' : getErrorMessage(err))
      }
    }
    getTask()
  }, [slug])

  const apply = () => {
    if (!user) {
      // Not logged in: go to the login page, then come back to the form.
      navigate('/login?next=/member/apply/' + task.id)
      return
    }
    navigate('/member/apply/' + task.id)
  }

  if (error) {
    return (
      <div className='container-narrow'>
        <div className='card empty-box'>
          <p>{error}</p>
          <Link className='btn btn-primary' to={allTasksLink}>
            See all tasks
          </Link>
        </div>
      </div>
    )
  }
  if (!task)
    return (
      <div className='container-narrow'>
        <p className='muted'>Loading...</p>
      </div>
    )

  return (
    <div className='container-narrow'>
      <Link to={allTasksLink} className='back-link mb-16'>
        <ArrowLeft size={16} /> All tasks
      </Link>

      <section className='card public-detail-head'>
        <div className='public-detail-company'>
          <Avatar name={task.company_name} url={task.company_logo_url} size='lg' square />
          <div>
            <span className='badge'>{task.category}</span>
            <h1>{task.title}</h1>
            <p className='muted'>{task.company_name}</p>
          </div>
        </div>
        <div className='public-detail-facts'>
          <div>
            <span>Budget</span>
            <strong>{formatMoney(task.budget)}</strong>
          </div>
          <div>
            <span>
              <CalendarDays size={14} /> Deadline
            </span>
            <strong>{formatDate(task.deadline)}</strong>
          </div>
          <div>
            <span>
              <Clock3 size={14} /> Estimated
            </span>
            <strong>{task.estimated_days ? task.estimated_days + ' days' : '-'}</strong>
          </div>
          <div>
            <span>
              <Users size={14} /> Applicants
            </span>
            <strong>{task.applications_count}</strong>
          </div>
        </div>
        {(!user || user.role === 'member') && (
          <button className='btn btn-primary btn-lg' type='button' onClick={apply}>
            <Send size={16} /> {user ? 'Apply for this task' : 'Log in to apply'}
          </button>
        )}
        {user && user.role !== 'member' && <p className='hint'>Only student accounts can apply for tasks.</p>}
      </section>

      <div className='review-layout'>
        <section className='card review-main'>
          <div className='card-body'>
            <section className='detail-block'>
              <h4>Description</h4>
              <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                {task.description}
              </div>
            </section>
            <section className='detail-block'>
              <h4>Requirements</h4>
              <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                {task.requirements || '-'}
              </div>
            </section>
            <section className='detail-block'>
              <h4>Expected deliverables</h4>
              <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                {task.expected_deliverables || '-'}
              </div>
            </section>
            {task.workflow_instructions && (
              <section className='detail-block'>
                <h4>How the company works</h4>
                <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                  {task.workflow_instructions}
                </div>
              </section>
            )}
          </div>
        </section>
        <aside className='review-side'>
          <section className='card'>
            <div className='card-head'>
              <div>
                <h2>Skills needed</h2>
              </div>
            </div>
            <div className='card-body'>
              <div className='chip-list'>
                {task.required_skills.map((s) => (
                  <span className='chip purple' key={s}>
                    {s}
                  </span>
                ))}
                {task.programming_languages.map((s) => (
                  <span className='chip' key={'lang-' + s}>
                    {s}
                  </span>
                ))}
                {task.required_tools.map((s) => (
                  <span className='chip' key={'tool-' + s}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </section>
          {task.company && (
            <section className='card'>
              <div className='card-head'>
                <div>
                  <h2>About {task.company.name}</h2>
                  <p>{task.company.industry}</p>
                </div>
              </div>
              <div className='card-body'>
                <p>{task.company.description}</p>
                {task.company.website && (
                  <a className='btn btn-ghost btn-sm mt-8' href={task.company.website} target='_blank' rel='noreferrer'>
                    <Globe size={14} /> Website
                  </a>
                )}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}

export default TaskDetails
