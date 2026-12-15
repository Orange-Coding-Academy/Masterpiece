import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { API_URL } from '../../config'
import { getErrorMessage, getFieldErrors } from '../../utils'
import AuthShell from '../../layouts/AuthShell'
import PasswordInput from '../../components/PasswordInput'

const RegisterStudent = () => {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    university: '',
    major: '',
    graduation_year: '',
    password: '',
    password_confirmation: '',
  })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    document.title = 'Student registration · TaskBridge'
  }, [])

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setMessage('')
    if (form.password !== form.password_confirmation) {
      setErrors({ password_confirmation: 'The passwords do not match.' })
      return
    }
    setErrors({})
    setLoading(true)
    try {
      const result = await axios.post(API_URL + '/auth/register', { ...form, role: 'member' })
      localStorage.setItem('token', result.data.data.token)
      localStorage.setItem('user', JSON.stringify(result.data.data.user))
      navigate('/member?welcome=1')
    } catch (err) {
      setErrors(getFieldErrors(err))
      setMessage(getErrorMessage(err))
    }
    setLoading(false)
  }

  return (
    <AuthShell
      width='wide'
      kicker='For students & graduates'
      title='Start building experience today.'
      text='Create a free account, discover tasks from real companies and get paid for the work you complete.'
    >
      <div className='auth-head'>
        <p className='step-label'>Student / Recent graduate</p>
        <h1>Create your student account</h1>
        <p>It takes less than a minute. No approval needed.</p>
      </div>

      <form className='auth-form' onSubmit={handleRegister}>
        {message && <div className='form-alert'>{message}</div>}

        <div className='form-grid cols-2'>
          <div className={errors.first_name ? 'field has-error' : 'field'}>
            <label className='label'>First name</label>
            <input className='input' name='first_name' value={form.first_name} onChange={handleChange} />
            <p className='field-error'>{errors.first_name}</p>
          </div>
          <div className={errors.last_name ? 'field has-error' : 'field'}>
            <label className='label'>Last name</label>
            <input className='input' name='last_name' value={form.last_name} onChange={handleChange} />
            <p className='field-error'>{errors.last_name}</p>
          </div>
          <div className={errors.email ? 'field has-error' : 'field'}>
            <label className='label'>Email address</label>
            <input
              className='input'
              type='email'
              name='email'
              placeholder='you@example.com'
              value={form.email}
              onChange={handleChange}
            />
            <p className='field-error'>{errors.email}</p>
          </div>
          <div className={errors.phone ? 'field has-error' : 'field'}>
            <label className='label'>Phone number</label>
            <input className='input' name='phone' placeholder='+962 7X XXX XXXX' value={form.phone} onChange={handleChange} />
            <p className='field-error'>{errors.phone}</p>
          </div>
        </div>

        <p className='form-section-title'>Education (optional)</p>
        <div className='form-grid cols-2'>
          <div className={errors.university ? 'field span-2 has-error' : 'field span-2'}>
            <label className='label'>University</label>
            <input
              className='input'
              name='university'
              placeholder='e.g. University of Jordan'
              value={form.university}
              onChange={handleChange}
            />
            <p className='field-error'>{errors.university}</p>
          </div>
          <div className={errors.major ? 'field has-error' : 'field'}>
            <label className='label'>Major</label>
            <input
              className='input'
              name='major'
              placeholder='e.g. Computer Science'
              value={form.major}
              onChange={handleChange}
            />
            <p className='field-error'>{errors.major}</p>
          </div>
          <div className={errors.graduation_year ? 'field has-error' : 'field'}>
            <label className='label'>Graduation year</label>
            <input className='input' type='number' name='graduation_year' value={form.graduation_year} onChange={handleChange} />
            <p className='field-error'>{errors.graduation_year}</p>
          </div>
        </div>

        <p className='form-section-title'>Security</p>
        <div className='form-grid cols-2'>
          <div className={errors.password ? 'field has-error' : 'field'}>
            <label className='label'>Password</label>
            <PasswordInput
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete='new-password'
            />
            <p className='hint'>At least 8 characters with letters and numbers.</p>
            <p className='field-error'>{errors.password}</p>
          </div>
          <div className={errors.password_confirmation ? 'field has-error' : 'field'}>
            <label className='label'>Confirm password</label>
            <PasswordInput
              value={form.password_confirmation}
              onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })}
              autoComplete='new-password'
            />
            <p className='field-error'>{errors.password_confirmation}</p>
          </div>
        </div>

        <button className='btn btn-primary btn-lg btn-block' type='submit' disabled={loading}>
          {loading ? 'Creating account...' : 'Create student account'} <ArrowRight size={18} />
        </button>
      </form>

      <p className='auth-foot'>
        Already have an account? <Link to='/login'>Login</Link> · <Link to='/register/company'>Register a company instead</Link>
      </p>
    </AuthShell>
  )
}

export default RegisterStudent
