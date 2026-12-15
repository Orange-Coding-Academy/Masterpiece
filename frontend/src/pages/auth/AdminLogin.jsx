import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Mail, ShieldCheck } from 'lucide-react'
import { API_URL } from '../../config'
import { getErrorMessage, getFieldErrors } from '../../utils'
import { LogoMark } from '../../components/Logo'
import PasswordInput from '../../components/PasswordInput'

// The login page of the administrator (separate from students and companies).
const AdminLogin = () => {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    document.body.className = 'page-admin-login'
    document.title = 'Admin login · TaskBridge'
  }, [])

  const handleLogin = async (e) => {
    e.preventDefault()
    setMessage('')
    setErrors({})

    if (!email || !password) {
      setErrors({
        email: email ? '' : 'Please enter your email address.',
        password: password ? '' : 'Please enter your password.',
      })
      return
    }

    setLoading(true)
    try {
      const result = await axios.post(API_URL + '/auth/admin/login', { email: email, password: password, remember: remember })
      localStorage.setItem('token', result.data.data.token)
      localStorage.setItem('user', JSON.stringify(result.data.data.user))
      localStorage.setItem('currency', result.data.data.user.currency || 'JOD')
      navigate('/admin')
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
    <main className='admin-login'>
      <div className='admin-login-card'>
        <div className='admin-login-brand'>
          <LogoMark />
          <span>
            Task<span className='accent'>Bridge</span>
          </span>
          <span className='admin-login-tag'>
            <ShieldCheck size={14} /> Admin
          </span>
        </div>
        <h1>Administrator sign in</h1>
        <p className='admin-login-sub'>Access the TaskBridge control panel.</p>

        <form className='auth-form' onSubmit={handleLogin}>
          {message && <div className='form-alert'>{message}</div>}

          <div className={errors.email ? 'field has-error' : 'field'}>
            <label className='label'>Email address</label>
            <div className='input-wrap'>
              <Mail size={18} />
              <input
                className='input'
                type='email'
                autoComplete='username'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <p className='field-error'>{errors.email}</p>
          </div>

          <div className={errors.password ? 'field has-error' : 'field'}>
            <label className='label'>Password</label>
            <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete='current-password' />
            <p className='field-error'>{errors.password}</p>
          </div>

          <label className='check'>
            <input type='checkbox' checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in
          </label>

          <button className='btn btn-primary btn-lg btn-block' type='submit' disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in to admin'} <ArrowRight size={18} />
          </button>
        </form>

        <Link to='/' className='admin-login-back'>
          <ArrowLeft size={16} /> Back to website
        </Link>
      </div>
    </main>
  )
}

export default AdminLogin
