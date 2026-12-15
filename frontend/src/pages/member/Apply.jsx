import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, CalendarDays, CheckCircle2, Paperclip, Send } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage, getFieldErrors } from '../../utils'
import Avatar from '../../components/Avatar'
import LinksInput from '../../components/LinksInput'

/*
 * The application form.
 * The student's information and portfolio come from the database and are sent with the application.
 * The student only writes the cover letter, how they will solve the task and extra links.
 */
const Apply = () => {
  const { taskId } = useParams()
  const navigate = useNavigate()
  const token = localStorage.getItem('token')

  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [coverLetter, setCoverLetter] = useState('')
  const [solution, setSolution] = useState('')
  const [links, setLinks] = useState([''])
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    const getForm = async () => {
      try {
        const result = await axios.get(API_URL + '/member/apply/' + taskId, { headers: { Authorization: `Bearer ${token}` } })
        setData(result.data.data)
      } catch (err) {
        setError(getErrorMessage(err))
      }
    }
    getForm()
  }, [taskId])

  const sendApplication = async (e) => {
    e.preventDefault()
    setSending(true)
    setErrors({})
    setMessage('')
    try {
      await axios.post(
        API_URL + '/member/applications',
        {
          task_id: taskId,
          cover_letter: coverLetter,
          proposed_solution: solution,
          extra_links: links,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      navigate('/member/applications?sent=1')
    } catch (err) {
      setErrors(getFieldErrors(err))
      setMessage(getErrorMessage(err))
    }
    setSending(false)
  }

  if (error) {
    return (
      <div className='card empty-box'>
        <p>{error === 'Not found.' || error.includes('found') ? 'This task is not open for applications anymore.' : error}</p>
        <Link className='btn btn-primary' to='/member/find'>
          Find other tasks
        </Link>
      </div>
    )
  }
  if (!data) return <p className='muted'>Loading the form...</p>

  const task = data.task
  const student = data.student
  const portfolio = data.portfolio

  return (
    <>
      <Link to={'/member/find/' + task.slug} className='back-link mb-16'>
        <ArrowLeft size={16} /> Back to the task
      </Link>

      <section className='card apply-task'>
        <div>
          <span className='badge'>{task.category}</span>
          <h2>{task.title}</h2>
          <p className='muted'>
            <Building2 size={14} /> {task.company_name} · <CalendarDays size={14} /> deadline {formatDate(task.deadline)}
          </p>
        </div>
        <strong className='review-amount'>{formatMoney(task.budget)}</strong>
      </section>

      {data.already_applied ? (
        <div className='card empty-box'>
          <CheckCircle2 size={28} />
          <p>You already applied to this task. You can edit your application while it is pending.</p>
          <Link className='btn btn-primary' to='/member/applications'>
            My applications
          </Link>
        </div>
      ) : (
        <div className='review-layout'>
          <form className='card review-main' onSubmit={sendApplication}>
            <div className='card-head'>
              <div>
                <h2>Your application</h2>
                <p>Tell the company why you are the right student for this task.</p>
              </div>
            </div>
            <div className='card-body form-grid'>
              {message && <div className='form-alert'>{message}</div>}
              <div className={errors.cover_letter ? 'field has-error' : 'field'}>
                <label className='label'>Cover letter</label>
                <textarea
                  className='textarea'
                  rows='5'
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder='Introduce yourself and your experience with this kind of work (at least 30 characters).'
                ></textarea>
                <p className='field-error'>{errors.cover_letter}</p>
              </div>
              <div className={errors.proposed_solution ? 'field has-error' : 'field'}>
                <label className='label'>How will you solve the task?</label>
                <textarea
                  className='textarea'
                  rows='6'
                  value={solution}
                  onChange={(e) => setSolution(e.target.value)}
                  placeholder='Explain your steps, the tools you will use and when you will deliver.'
                ></textarea>
                <p className='field-error'>{errors.proposed_solution}</p>
              </div>
              <div className='field'>
                <label className='label'>
                  Extra links <span className='optional'>Optional: GitHub, Behance, a demo...</span>
                </label>
                <LinksInput links={links} setLinks={setLinks} errors={errors} />
              </div>
              <div className='form-actions'>
                <button className='btn btn-primary btn-lg' type='submit' disabled={sending}>
                  <Send size={16} /> {sending ? 'Sending...' : 'Send application'}
                </button>
              </div>
            </div>
          </form>

          <aside className='review-side'>
            <section className='card'>
              <div className='card-head'>
                <div>
                  <h2>Sent with your application</h2>
                  <p>From your profile. Edit it in your profile page.</p>
                </div>
              </div>
              <div className='card-body'>
                <div className='detail-header' style={{ marginBottom: 12 }}>
                  <Avatar name={student.name} url={student.avatar_url} size='lg' />
                  <div>
                    <h3>{student.name}</h3>
                    <p className='sub'>{student.email}</p>
                  </div>
                </div>
                <dl className='detail-grid'>
                  <div className='detail-item'>
                    <dt>Phone</dt>
                    <dd>{student.phone || '-'}</dd>
                  </div>
                  <div className='detail-item'>
                    <dt>University</dt>
                    <dd>{student.university || '-'}</dd>
                  </div>
                  <div className='detail-item'>
                    <dt>Major</dt>
                    <dd>{student.major || '-'}</dd>
                  </div>
                  <div className='detail-item'>
                    <dt>Graduation</dt>
                    <dd>{student.graduation_year || '-'}</dd>
                  </div>
                </dl>
              </div>
            </section>
            <section className='card attached-portfolio'>
              <div className='card-body'>
                <p className='attached-label'>
                  <Paperclip size={14} /> Portfolio attached
                </p>
                <strong>{portfolio.headline || 'My portfolio'}</strong>
                <p className='muted'>
                  {portfolio.projects.length} projects · {portfolio.skills.length} skills
                </p>
                <div className='chip-list mt-8'>
                  {portfolio.skills.slice(0, 8).map((skill) => (
                    <span className='chip purple' key={skill}>
                      {skill}
                    </span>
                  ))}
                </div>
                <a className='btn btn-ghost btn-sm mt-8' href={'/portfolio/' + portfolio.slug} target='_blank' rel='noreferrer'>
                  See what the company sees
                </a>
              </div>
            </section>
          </aside>
        </div>
      )}
    </>
  )
}

export default Apply
