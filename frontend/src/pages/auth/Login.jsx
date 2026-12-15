import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Mail } from 'lucide-react'
import { API_URL } from '../../config'
import { getErrorMessage, getFieldErrors, homePageFor } from '../../utils'
import AuthShell from '../../layouts/AuthShell'
import PasswordInput from '../../components/PasswordInput'

// Login page for students and companies. (Admins use /admin/login.)
const Login = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // The page to open after login, e.g. /login?next=/member/apply/5
  const next = searchParams.get('next')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    document.title = 'Login · TaskBridge'
    // Already logged in? Go to the home page of the user.
    const savedUser = localStorage.getItem('user')
    if (localStorage.getItem('token') && savedUser) {
      navigate(homePageFor(JSON.parse(savedUser)))
    }
  }, [])

  const handleLogin = async (e) => {
    e.preventDefault()
    setMessage('')
    setErrors({})

    // Check the fields before sending.
    if (!email || !password) {
      setErrors({
        email: email ? '' : 'Please enter your email address.',
        password: password ? '' : 'Please enter your password.',
      })
      return
    }

    setLoading(true)
    try {
      const result = await axios.post(API_URL + '/auth/login', { email: email, password: password, remember: remember })
      const user = result.data.data.user
      // Save the token and the user in the browser.
      localStorage.setItem('token', result.data.data.token)
      localStorage.setItem('user', JSON.stringify(user))
      localStorage.setItem('currency', user.currency || 'JOD')
      if (next && next.startsWith('/') && user.role === 'member') {
        navigate(next)
      } else {
        navigate(homePageFor(user))
      }
    } catch (err) {
      setErrors(getFieldErrors(err))
      if (err.response && err.response.status === 429) {
        setMessage('Too many login attempts. Please wait a minute and try again.')
      } else if (!err.response || err.response.status !== 422) {
        setMessage(getErrorMessage(err))
      }
    }
    setLoading(false)
  }

  return (
    <AuthShell
      kicker='Welcome back'
      title='Your next opportunity is waiting.'
      text='Sign in to continue building your bridge. Companies publish new tasks every week.'
    >
      <div className='auth-head'>
        <h1>Welcome Back</h1>
        <p>Sign in to your TaskBridge account.</p>
      </div>

      <form className='auth-form' onSubmit={handleLogin}>
        {message && <div className='form-alert'>{message}</div>}

        <div className={errors.email ? 'field has-error' : 'field'}>
          <label className='label'>Email address</label>
          <div className='input-wrap'>
            <Mail size={18} />
            <input
              className='input'
              type='email'
              placeholder='you@example.com'
              autoComplete='email'
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <p className='field-error'>{errors.email}</p>
        </div>

        <div className={errors.password ? 'field has-error' : 'field'}>
          <label className='label'>Password</label>
          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder='Your password'
            autoComplete='current-password'
          />
          <p className='field-error'>{errors.password}</p>
        </div>

        <div className='auth-row'>
          <label className='check'>
            <input type='checkbox' checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in
          </label>
        </div>

        <button className='btn btn-dark btn-lg btn-block' type='submit' disabled={loading}>
          {loading ? 'Signing in...' : 'Login'} <ArrowRight size={18} />
        </button>
      </form>

      <p className='auth-foot'>
        New to TaskBridge? <Link to={next ? '/register/student' : '/register'}>Create an account</Link>
      </p>
    </AuthShell>
  )
}

export default Login
