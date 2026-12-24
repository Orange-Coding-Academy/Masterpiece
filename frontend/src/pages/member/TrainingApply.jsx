import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, CalendarDays, CheckCircle2, Clock3, Paperclip, Send } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, getErrorMessage, getFieldErrors } from '../../utils'
import Avatar from '../../components/Avatar'
import LinksInput from '../../components/LinksInput'

/*
 * Apply for a training.
 * The student's information and portfolio come from the database and are sent with the application.
 * The student only writes why they want the training and adds links.
 */
const TrainingApply = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const token = localStorage.getItem('token')

  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [coverLetter, setCoverLetter] = useState('')
  const [links, setLinks] = useState([''])
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    const getForm = async () => {
      try {
        const result = await axios.get(API_URL + '/member/trainings/' + id + '/apply', {
          headers: { Authorization: `Bearer ${token}` },
        })
        setData(result.data.data)
      } catch (err) {
        setError(
          err.response && err.response.status === 404
            ? 'This training is not open for applications anymore.'
            : getErrorMessage(err),
        )
      }
    }
    getForm()
  }, [id])

  const sendApplication = async (e) => {
    e.preventDefault()
    setSending(true)
    setErrors({})
    setMessage('')
    try {
      await axios.post(
        API_URL + '/member/trainings/' + id + '/apply',
        { cover_letter: coverLetter, links: links },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      navigate('/member/applications?type=trainings&sent=1')
    } catch (err) {
      setErrors(getFieldErrors(err))
      setMessage(getErrorMessage(err))
    }
    setSending(false)
  }

  if (error) {
    return (
      <div className='card empty-box'>
        <p>{error}</p>
        <Link className='btn btn-primary' to='/trainings'>
          See other trainings
        </Link>
      </div>
    )
  }
  if (!data) return <p className='muted'>Loading the form...</p>

  const training = data.training
  const student = data.student
  const portfolio = data.portfolio

  return (
    <>
      <Link to={'/trainings/' + training.slug} className='back-link mb-16'>
        <ArrowLeft size={16} /> Back to the training
      </Link>

      <section className='card apply-task'>
        <div>
          <span className='badge'>{training.category || 'Training'}</span>{' '}
          <span className={'mode-tag ' + training.mode}>{training.mode_label}</span>
          <h2>{training.title}</h2>
          <p className='muted'>
            <Building2 size={14} /> {training.company_name} · <Clock3 size={14} /> {training.duration_weeks} weeks ·{' '}
            <CalendarDays size={14} /> apply by {formatDate(training.deadline)}
          </p>
        </div>
        <strong className='review-amount'>Free</strong>
      </section>

      {data.already_applied ? (
        <div className='card empty-box'>
          <CheckCircle2 size={28} />
          <p>You already applied to this training.</p>
          <Link className='btn btn-primary' to='/member/applications?type=trainings'>
            My training applications
          </Link>
        </div>
      ) : (
        <div className='review-layout'>
          <form className='card review-main' onSubmit={sendApplication}>
            <div className='card-head'>
              <div>
                <h2>Your application</h2>
                <p>Tell the company why you want this training.</p>
              </div>
            </div>
            <div className='card-body form-grid'>
              {message && <div className='form-alert'>{message}</div>}
              <div className={errors.cover_letter ? 'field has-error' : 'field'}>
                <label className='label'>Why do you want this training?</label>
                <textarea
                  className='textarea'
                  rows='7'
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder='What you study, what you already know and what you want to learn (at least 30 characters).'
                ></textarea>
                <p className='field-error'>{errors.cover_letter}</p>
              </div>
              <div className='field'>
                <label className='label'>
                  Links <span className='optional'>Optional: GitHub, Behance, LinkedIn...</span>
                </label>
                <LinksInput links={links} setLinks={setLinks} errors={errors} name='links' />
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
                    <dt>University</dt>
                    <dd>{student.university || '-'}</dd>
                  </div>
                  <div className='detail-item'>
                    <dt>Major</dt>
                    <dd>{student.major || '-'}</dd>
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
              </div>
            </section>
          </aside>
        </div>
      )}
    </>
  )
}

export default TrainingApply
