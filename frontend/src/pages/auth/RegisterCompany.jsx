import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, BadgePercent, Image } from 'lucide-react'
import { API_URL } from '../../config'
import { formatMoney, getErrorMessage, getFieldErrors } from '../../utils'
import AuthShell from '../../layouts/AuthShell'
import PasswordInput from '../../components/PasswordInput'

const industries = [
  'Software Development',
  'Marketing & Advertising',
  'E-commerce',
  'Financial Technology',
  'Education Technology',
  'Healthcare',
  'Design Agency',
  'Data & Analytics',
  'Tourism & Hospitality',
]

const RegisterCompany = () => {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    company_name: '',
    company_industry: '',
    company_website: '',
    company_description: '',
    password: '',
    password_confirmation: '',
  })
  const [logo, setLogo] = useState(null)
  const [agree, setAgree] = useState(false)
  const [commission, setCommission] = useState(null)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  // The commission rules come from the database.
  useEffect(() => {
    document.title = 'Company registration · TaskBridge'
    const getCommission = async () => {
      try {
        const result = await axios.get(API_URL + '/commission-rules')
        setCommission(result.data.data)
      } catch (err) {
        console.log(err)
      }
    }
    getCommission()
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

    // The form has a file (the logo), so we send FormData.
    const data = new FormData()
    for (const key in form) {
      data.append(key, form[key])
    }
    data.append('role', 'company')
    if (agree) data.append('commission_acknowledged', '1')
    if (logo) data.append('company_logo', logo)

    try {
      const result = await axios.post(API_URL + '/auth/register', data)
      localStorage.setItem('token', result.data.data.token)
      localStorage.setItem('user', JSON.stringify(result.data.data.user))
      navigate('/company')
    } catch (err) {
      setErrors(getFieldErrors(err))
      setMessage(getErrorMessage(err))
    }
    setLoading(false)
  }

  return (
    <AuthShell
      width='wide'
      kicker='For companies'
      title='Fresh talent for focused work.'
      text='Publish small, paid tasks and work with motivated students and recent graduates.'
    >
      <div className='auth-head'>
        <p className='step-label'>Company account</p>
        <h1>Register your company</h1>
        <p>Every company is reviewed by the TaskBridge team before it can publish tasks.</p>
      </div>

      <form className='auth-form' onSubmit={handleRegister}>
        {message && <div className='form-alert'>{message}</div>}

        <p className='form-section-title'>Representative</p>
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
            <label className='label'>Work email</label>
            <input
              className='input'
              type='email'
              name='email'
              placeholder='name@company.com'
              value={form.email}
              onChange={handleChange}
            />
            <p className='field-error'>{errors.email}</p>
          </div>
          <div className={errors.phone ? 'field has-error' : 'field'}>
            <label className='label'>Phone number</label>
            <input className='input' name='phone' placeholder='+962 6 XXX XXXX' value={form.phone} onChange={handleChange} />
            <p className='field-error'>{errors.phone}</p>
          </div>
        </div>

        <p className='form-section-title'>Company</p>
        <div className='form-grid cols-2'>
          <div className={errors.company_name ? 'field has-error' : 'field'}>
            <label className='label'>Company name</label>
            <input className='input' name='company_name' value={form.company_name} onChange={handleChange} />
            <p className='field-error'>{errors.company_name}</p>
          </div>
          <div className={errors.company_industry ? 'field has-error' : 'field'}>
            <label className='label'>Industry</label>
            <input
              className='input'
              name='company_industry'
              list='industries'
              placeholder='e.g. Software Development'
              value={form.company_industry}
              onChange={handleChange}
            />
            <datalist id='industries'>
              {industries.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <p className='field-error'>{errors.company_industry}</p>
          </div>
          <div className={errors.company_website ? 'field span-2 has-error' : 'field span-2'}>
            <label className='label'>
              Website <span className='optional'>Optional</span>
            </label>
            <input
              className='input'
              name='company_website'
              placeholder='https://yourcompany.com'
              value={form.company_website}
              onChange={handleChange}
            />
            <p className='field-error'>{errors.company_website}</p>
          </div>
          <div className={errors.company_description ? 'field span-2 has-error' : 'field span-2'}>
            <label className='label'>About the company</label>
            <textarea
              className='textarea'
              name='company_description'
              placeholder='What does your company do, and what kind of tasks will you publish?'
              value={form.company_description}
              onChange={handleChange}
            ></textarea>
            <p className='field-error'>{errors.company_description}</p>
          </div>
          <div className={errors.company_logo ? 'field span-2 has-error' : 'field span-2'}>
            <span className='label'>
              Company logo <span className='optional'>Optional · JPG, PNG or WEBP, max 2 MB</span>
            </span>
            <div className='upload'>
              <div className='upload-preview'>{logo ? <img src={URL.createObjectURL(logo)} alt='' /> : <Image size={20} />}</div>
              <input type='file' accept='image/png,image/jpeg,image/webp' onChange={(e) => setLogo(e.target.files[0])} />
            </div>
            <p className='field-error'>{errors.company_logo}</p>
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

        {/* The commission policy */}
        <section className='commission-box'>
          <h3>
            <BadgePercent size={18} /> Platform commission policy
          </h3>
          <p>
            TaskBridge earns a commission only when a task is completed and paid. The commission is taken from the task payment
            before the rest goes to the student.
          </p>
          <div className='rule-list'>
            {!commission && <p>Loading...</p>}
            {commission &&
              commission.rules.map((rule) => (
                <div className='rule-item' key={rule.name}>
                  <div>
                    <strong>{rule.name}</strong>
                    <br />
                    <span>
                      {rule.max_amount === null
                        ? 'Tasks of ' + formatMoney(rule.min_amount) + ' or more'
                        : 'Tasks from ' + formatMoney(rule.min_amount) + ' to ' + formatMoney(rule.max_amount)}
                    </span>
                  </div>
                  <span className='rule-pct'>{rule.percentage}%</span>
                </div>
              ))}
          </div>
        </section>

        <div className={errors.commission_acknowledged ? 'field ack has-error' : 'field ack'}>
          <label className='check'>
            <input type='checkbox' checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>
              I have read the commission policy and understand that the commission is taken from each completed task payment.
            </span>
          </label>
          <p className='field-error'>{errors.commission_acknowledged}</p>
        </div>

        <button className='btn btn-dark btn-lg btn-block' type='submit' disabled={loading}>
          {loading ? 'Sending...' : 'Submit company registration'} <ArrowRight size={18} />
        </button>
      </form>

      <p className='auth-foot'>
        Already registered? <Link to='/login'>Login</Link> · <Link to='/register/student'>I'm a student</Link>
      </p>
    </AuthShell>
  )
}

export default RegisterCompany
