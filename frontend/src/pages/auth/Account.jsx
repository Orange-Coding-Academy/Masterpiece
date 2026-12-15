import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, Circle, CircleX, Home, LogOut, Sparkles } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, getErrorMessage } from '../../utils'
import AuthShell from '../../layouts/AuthShell'

// The account page of students (and of companies that were rejected).
const Account = () => {
  const navigate = useNavigate()
  const token = localStorage.getItem('token')
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'My account · TaskBridge'
    if (!token) {
      navigate('/login')
      return
    }
    const getUser = async () => {
      try {
        const result = await axios.get(API_URL + '/auth/me', { headers: { Authorization: `Bearer ${token}` } })
        const me = result.data.data
        // Admins and approved/pending companies have their own dashboards.
        if (me.role === 'admin') navigate('/admin')
        else if (me.role === 'company' && me.approval_status !== 'rejected') navigate('/company')
        else if (me.role === 'member') navigate('/member')
        else setUser(me)
      } catch (err) {
        if (err.response && err.response.status === 401) navigate('/login')
        setError(getErrorMessage(err))
      }
    }
    getUser()
  }, [])

  const logout = async () => {
    try {
      await axios.post(API_URL + '/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } })
    } catch (err) {
      // we sign out anyway
    }
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  const rejected = user && user.role === 'company'

  return (
    <AuthShell
      width='wide'
      kicker='Your account'
      title='Every journey starts with one step.'
      text='Here is where your TaskBridge account stands today.'
    >
      {!user && !error && <p className='muted'>Loading your account...</p>}
      {error && <div className='form-alert'>{error}</div>}

      {user && (
        <article className='status-card'>
          <div className={rejected ? 'status-hero rejected' : 'status-hero'}>
            <div className='status-icon'>{rejected ? <CircleX size={26} /> : <Sparkles size={26} />}</div>
            {rejected ? (
              <>
                <h1>Registration not approved</h1>
                <p>
                  Your company registration was not approved, so this account cannot publish tasks. Please contact support if you
                  think this is a mistake.
                </p>
              </>
            ) : (
              <>
                <h1>Welcome to TaskBridge, {user.first_name || user.full_name}!</h1>
                <p>Your student account is active. Browsing and applying to tasks from your student dashboard is coming soon.</p>
              </>
            )}
          </div>

          <div className='status-body'>
            <dl className='status-meta'>
              <div>
                <dt>Name</dt>
                <dd>{user.full_name}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>{rejected ? 'Company' : 'University'}</dt>
                <dd>{rejected ? user.company_name : user.university || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Member since</dt>
                <dd>{formatDate(user.created_at)}</dd>
              </div>
            </dl>

            {!rejected && (
              <ol className='timeline'>
                <li className='done'>
                  <span className='dot'>
                    <Check size={14} />
                  </span>
                  <div>
                    <strong>Account created</strong>
                    <span className='muted'>Completed</span>
                  </div>
                </li>
                <li className='current'>
                  <span className='dot'>
                    <ArrowRight size={14} />
                  </span>
                  <div>
                    <strong>Complete your portfolio</strong>
                    <span className='muted'>Next step</span>
                  </div>
                </li>
                <li>
                  <span className='dot'>
                    <Circle size={14} />
                  </span>
                  <div>
                    <strong>Apply to your first task</strong>
                    <span className='muted'>Coming up</span>
                  </div>
                </li>
                <li>
                  <span className='dot'>
                    <Circle size={14} />
                  </span>
                  <div>
                    <strong>Get paid & grow</strong>
                    <span className='muted'>Coming up</span>
                  </div>
                </li>
              </ol>
            )}

            <div className='status-actions'>
              <Link className='btn btn-outline' to='/'>
                <Home size={16} /> Back to Home
              </Link>
              <button className='btn btn-dark' type='button' onClick={logout}>
                <LogOut size={16} /> Logout
              </button>
            </div>
          </div>
        </article>
      )}
    </AuthShell>
  )
}

export default Account
