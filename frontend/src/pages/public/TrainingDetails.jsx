import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Clock3, Globe, MapPin, Send, Users } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, getErrorMessage } from '../../utils'
import Avatar from '../../components/Avatar'

// One training. The "Apply" button needs the student to be logged in.
const TrainingDetails = () => {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [training, setTraining] = useState(null)
  const [error, setError] = useState('')

  const savedUser = localStorage.getItem('user')
  const user = localStorage.getItem('token') && savedUser ? JSON.parse(savedUser) : null

  useEffect(() => {
    const getTraining = async () => {
      try {
        const result = await axios.get(API_URL + '/trainings/' + slug)
        setTraining(result.data.data)
        document.title = result.data.data.title + ' · TaskBridge'
      } catch (err) {
        setError(err.response && err.response.status === 404 ? 'This training is not open anymore.' : getErrorMessage(err))
      }
    }
    getTraining()
  }, [slug])

  const apply = () => {
    const formPage = '/member/trainings/apply/' + training.id
    // Not logged in: go to the login page, then come back to the form.
    navigate(user ? formPage : '/login?next=' + formPage)
  }

  if (error) {
    return (
      <div className='container-narrow'>
        <div className='card empty-box'>
          <p>{error}</p>
          <Link className='btn btn-primary' to='/trainings'>
            See all trainings
          </Link>
        </div>
      </div>
    )
  }
  if (!training)
    return (
      <div className='container-narrow'>
        <p className='muted'>Loading...</p>
      </div>
    )

  const full = training.seats_left === 0

  return (
    <div className='container-narrow'>
      <Link to='/trainings' className='back-link mb-16'>
        <ArrowLeft size={16} /> All trainings
      </Link>

      <section className='card public-detail-head'>
        <div className='public-detail-company'>
          <Avatar name={training.company_name} url={training.company_logo_url} size='lg' square />
          <div>
            <span className='badge'>{training.category || 'Training'}</span>{' '}
            <span className={'mode-tag ' + training.mode}>{training.mode_label}</span>
            <h1>{training.title}</h1>
            <p className='muted'>{training.company_name} · Free training</p>
          </div>
        </div>
        <div className='public-detail-facts'>
          <div>
            <span>
              <Clock3 size={14} /> Duration
            </span>
            <strong>{training.duration_weeks} weeks</strong>
          </div>
          <div>
            <span>
              <CalendarDays size={14} /> Starts
            </span>
            <strong>{formatDate(training.start_date)}</strong>
          </div>
          <div>
            <span>
              <Users size={14} /> Seats left
            </span>
            <strong>
              {training.seats_left} of {training.seats}
            </strong>
          </div>
          <div>
            <span>
              <MapPin size={14} /> Where
            </span>
            <strong>{training.location || 'Online'}</strong>
          </div>
        </div>
        <p className='hint'>Apply by {formatDate(training.deadline)}</p>
        {(!user || user.role === 'member') && (
          <button className='btn btn-primary btn-lg' type='button' onClick={apply} disabled={full}>
            <Send size={16} /> {full ? 'All seats are taken' : user ? 'Apply for this training' : 'Log in to apply'}
          </button>
        )}
        {user && user.role !== 'member' && <p className='hint'>Only student accounts can apply for trainings.</p>}
      </section>

      <div className='review-layout'>
        <section className='card review-main'>
          <div className='card-body'>
            <section className='detail-block'>
              <h4>About the training</h4>
              <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                {training.description}
              </div>
            </section>
            {training.what_you_will_learn && (
              <section className='detail-block'>
                <h4>What you will learn</h4>
                <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                  {training.what_you_will_learn}
                </div>
              </section>
            )}
            {training.requirements && (
              <section className='detail-block'>
                <h4>Who can apply</h4>
                <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                  {training.requirements}
                </div>
              </section>
            )}
          </div>
        </section>
        <aside className='review-side'>
          {training.skills.length > 0 && (
            <section className='card'>
              <div className='card-head'>
                <div>
                  <h2>Skills you will use</h2>
                </div>
              </div>
              <div className='card-body'>
                <div className='chip-list'>
                  {training.skills.map((s) => (
                    <span className='chip purple' key={s}>
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </section>
          )}
          {training.company && (
            <section className='card'>
              <div className='card-head'>
                <div>
                  <h2>About {training.company.name}</h2>
                  <p>{training.company.industry}</p>
                </div>
              </div>
              <div className='card-body'>
                <p>{training.company.description}</p>
                {training.company.website && (
                  <a className='btn btn-ghost btn-sm mt-8' href={training.company.website} target='_blank' rel='noreferrer'>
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

export default TrainingDetails
