import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { CheckCircle2, CreditCard, ExternalLink, Hourglass, MessageCircle, Wallet } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage, getFieldErrors } from '../../utils'
import Avatar from '../../components/Avatar'
import MessageModal from '../../components/MessageModal'
import Pagination from '../../components/Pagination'
import TagInput from '../../components/TagInput'
import Toast from '../../components/Toast'

const emptyPasswords = { current_password: '', password: '', password_confirmation: '' }

// The student's profile: information, skills, photo, password, Stripe account and payments.
const Profile = () => {
  const token = localStorage.getItem('token')
  const { loadUser } = useOutletContext()
  const [searchParams] = useSearchParams()
  const [toast, setToast] = useState(null)
  const [contactOpen, setContactOpen] = useState(false)

  // Information
  const [form, setForm] = useState(null)
  const [skills, setSkills] = useState([])
  const [avatarUrl, setAvatarUrl] = useState(null)
  const [avatar, setAvatar] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  // Password
  const [passwords, setPasswords] = useState(emptyPasswords)
  const [passwordErrors, setPasswordErrors] = useState({})
  const [savingPassword, setSavingPassword] = useState(false)

  // Stripe account and payments
  const [payout, setPayout] = useState(null)
  const [connecting, setConnecting] = useState(false)
  const [payments, setPayments] = useState([])
  const [paymentsMeta, setPaymentsMeta] = useState(null)
  const [summary, setSummary] = useState(null)
  const [paymentsPage, setPaymentsPage] = useState(1)

  const fillForm = (p) => {
    setForm({
      first_name: p.first_name || '',
      last_name: p.last_name || '',
      email: p.email || '',
      phone: p.phone || '',
      university: p.university || '',
      major: p.major || '',
      graduation_year: p.graduation_year || '',
      bio: p.bio || '',
    })
    setSkills(p.skills)
    setAvatarUrl(p.avatar_url)
    setAvatar(null)
  }

  // Links like /member/profile#payout open the page at that card.
  useEffect(() => {
    if (form && payout && window.location.hash) {
      const card = document.querySelector(window.location.hash)
      if (card) card.scrollIntoView({ behavior: 'smooth' })
    }
  }, [form, payout])

  useEffect(() => {
    const getProfile = async () => {
      try {
        const result = await axios.get(API_URL + '/member/profile', { headers: { Authorization: `Bearer ${token}` } })
        fillForm(result.data.data)
      } catch (err) {
        setToast({ type: 'error', text: getErrorMessage(err) })
      }
    }
    const getPayout = async () => {
      try {
        const result = await axios.get(API_URL + '/member/payout/status', { headers: { Authorization: `Bearer ${token}` } })
        setPayout(result.data.data)
      } catch (err) {
        console.log(err)
      }
    }
    getProfile()
    getPayout()
    if (searchParams.get('payout') === 'done')
      setToast({ type: 'success', text: 'Thanks! Your Stripe account details were saved.' })
  }, [])

  useEffect(() => {
    const getPayments = async () => {
      try {
        const result = await axios.get(API_URL + '/member/payments', {
          headers: { Authorization: `Bearer ${token}` },
          params: { page: paymentsPage },
        })
        setPayments(result.data.data.items)
        setPaymentsMeta(result.data.data.meta)
        setSummary(result.data.data.summary)
      } catch (err) {
        console.log(err)
      }
    }
    getPayments()
  }, [paymentsPage])

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    const data = new FormData()
    for (const key in form) {
      data.append(key, form[key])
    }
    for (const skill of skills) {
      data.append('skills[]', skill)
    }
    if (skills.length === 0) data.append('skills', '')
    if (avatar) data.append('avatar', avatar)
    data.append('_method', 'PUT')
    try {
      const result = await axios.post(API_URL + '/member/profile', data, { headers: { Authorization: `Bearer ${token}` } })
      fillForm(result.data.data)
      loadUser()
      setToast({ type: 'success', text: result.data.message })
    } catch (err) {
      setErrors(getFieldErrors(err))
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSaving(false)
  }

  const savePassword = async (e) => {
    e.preventDefault()
    setPasswordErrors({})
    if (passwords.password !== passwords.password_confirmation) {
      setPasswordErrors({ password_confirmation: 'The passwords do not match.' })
      return
    }
    setSavingPassword(true)
    try {
      const result = await axios.put(API_URL + '/member/profile/password', passwords, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setPasswords(emptyPasswords)
      setToast({ type: 'success', text: result.data.message })
    } catch (err) {
      setPasswordErrors(getFieldErrors(err))
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSavingPassword(false)
  }

  // Opens the Stripe page where the student adds bank or card details.
  const connectStripe = async () => {
    setConnecting(true)
    try {
      const result = await axios.post(API_URL + '/member/payout/connect', {}, { headers: { Authorization: `Bearer ${token}` } })
      window.location.href = result.data.data.url
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
      setConnecting(false)
    }
  }

  const openStripeDashboard = async () => {
    try {
      const result = await axios.post(API_URL + '/member/payout/dashboard', {}, { headers: { Authorization: `Bearer ${token}` } })
      window.open(result.data.data.url, '_blank')
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  if (!form) return <p className='muted'>Loading your profile...</p>

  return (
    <div className='profile-page'>
      <div className='account-grid'>
        <section className='card span-all'>
          <div className='card-body contact-admin'>
            <div>
              <h3>Need help from TaskBridge?</h3>
              <p>A problem with a task, a payment or your account? Write to the admin team and we will answer you here.</p>
            </div>
            <div className='detail-actions'>
              <Link className='btn btn-ghost' to='/member/messages'>
                My messages
              </Link>
              <button className='btn btn-outline' type='button' onClick={() => setContactOpen(true)}>
                <MessageCircle size={16} /> Message the admin
              </button>
            </div>
          </div>
        </section>
        <section className='card'>
          <div className='card-head'>
            <div>
              <h2>My information</h2>
              <p>Companies see this when you apply.</p>
            </div>
          </div>
          <div className='card-body'>
            <form className='form-grid' onSubmit={saveProfile}>
              <div className='avatar-edit'>
                <Avatar
                  name={form.first_name + ' ' + form.last_name}
                  url={avatar ? URL.createObjectURL(avatar) : avatarUrl}
                  size='xl'
                />
                <div className={errors.avatar ? 'field has-error' : 'field'} style={{ flex: 1, minWidth: 200 }}>
                  <label className='label'>
                    Photo <span className='optional'>JPG, PNG or WEBP · max 2 MB</span>
                  </label>
                  <input type='file' accept='image/png,image/jpeg,image/webp' onChange={(e) => setAvatar(e.target.files[0])} />
                  <p className='field-error'>{errors.avatar}</p>
                </div>
              </div>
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
                  <label className='label'>Email</label>
                  <input className='input' type='email' name='email' value={form.email} onChange={handleChange} />
                  <p className='field-error'>{errors.email}</p>
                </div>
                <div className={errors.phone ? 'field has-error' : 'field'}>
                  <label className='label'>Phone</label>
                  <input className='input' name='phone' value={form.phone} onChange={handleChange} />
                  <p className='field-error'>{errors.phone}</p>
                </div>
                <div className={errors.university ? 'field has-error' : 'field'}>
                  <label className='label'>University</label>
                  <input className='input' name='university' value={form.university} onChange={handleChange} />
                  <p className='field-error'>{errors.university}</p>
                </div>
                <div className={errors.major ? 'field has-error' : 'field'}>
                  <label className='label'>Major</label>
                  <input className='input' name='major' value={form.major} onChange={handleChange} />
                  <p className='field-error'>{errors.major}</p>
                </div>
                <div className={errors.graduation_year ? 'field has-error' : 'field'}>
                  <label className='label'>Graduation year</label>
                  <input
                    className='input'
                    type='number'
                    name='graduation_year'
                    value={form.graduation_year}
                    onChange={handleChange}
                  />
                  <p className='field-error'>{errors.graduation_year}</p>
                </div>
              </div>
              <div className={errors.bio ? 'field has-error' : 'field'}>
                <label className='label'>About me</label>
                <textarea className='textarea' rows='3' name='bio' value={form.bio} onChange={handleChange}></textarea>
                <p className='field-error'>{errors.bio}</p>
              </div>
              <div className='field'>
                <label className='label'>
                  My skills <span className='optional'>Used to find tasks that match you</span>
                </label>
                <TagInput items={skills} setItems={setSkills} listId='my-skills' placeholder='e.g. React' />
              </div>
              <div className='form-actions'>
                <button className='btn btn-dark' type='submit' disabled={saving}>
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </section>

        <div className='profile-side'>
          {/* Stripe payout account */}
          <section className='card payout-card' id='payout'>
            <div className='card-head'>
              <div>
                <h2>
                  <CreditCard size={18} /> Get paid with Stripe
                </h2>
                <p>Where TaskBridge sends the money of your tasks.</p>
              </div>
            </div>
            <div className='card-body'>
              {!payout && <p className='muted'>Checking...</p>}
              {payout && payout.ready && (
                <>
                  <p className='payout-ok'>
                    <CheckCircle2 size={18} /> Your Stripe account is ready to receive money.
                  </p>
                  <button className='btn btn-outline btn-sm mt-8' type='button' onClick={openStripeDashboard}>
                    Open my Stripe dashboard <ExternalLink size={14} />
                  </button>
                </>
              )}
              {payout && !payout.ready && (
                <>
                  <p className='muted'>
                    {payout.connected
                      ? 'You started the setup but did not finish it. Continue to add your details.'
                      : 'You add your bank or card details on Stripe’s secure page. TaskBridge never sees or saves them.'}
                  </p>
                  <button
                    className='btn btn-primary mt-8'
                    type='button'
                    disabled={connecting || !payout.stripe_enabled}
                    onClick={connectStripe}
                  >
                    {connecting ? 'Opening Stripe...' : payout.connected ? 'Continue the setup' : 'Connect Stripe'}
                  </button>
                  {!payout.stripe_enabled && <p className='hint mt-8'>Payments are not set up on TaskBridge yet.</p>}
                </>
              )}
            </div>
          </section>

          <section className='card'>
            <div className='card-head'>
              <div>
                <h2>Change password</h2>
                <p>Other devices will be signed out.</p>
              </div>
            </div>
            <div className='card-body'>
              <form className='form-grid' onSubmit={savePassword}>
                <div className={passwordErrors.current_password ? 'field has-error' : 'field'}>
                  <label className='label'>Current password</label>
                  <input
                    className='input'
                    type='password'
                    autoComplete='current-password'
                    value={passwords.current_password}
                    onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
                  />
                  <p className='field-error'>{passwordErrors.current_password}</p>
                </div>
                <div className={passwordErrors.password ? 'field has-error' : 'field'}>
                  <label className='label'>New password</label>
                  <input
                    className='input'
                    type='password'
                    autoComplete='new-password'
                    value={passwords.password}
                    onChange={(e) => setPasswords({ ...passwords, password: e.target.value })}
                  />
                  <p className='hint'>At least 8 characters with letters and numbers.</p>
                  <p className='field-error'>{passwordErrors.password}</p>
                </div>
                <div className={passwordErrors.password_confirmation ? 'field has-error' : 'field'}>
                  <label className='label'>Confirm new password</label>
                  <input
                    className='input'
                    type='password'
                    autoComplete='new-password'
                    value={passwords.password_confirmation}
                    onChange={(e) => setPasswords({ ...passwords, password_confirmation: e.target.value })}
                  />
                  <p className='field-error'>{passwordErrors.password_confirmation}</p>
                </div>
                <div className='form-actions'>
                  <button className='btn btn-dark' type='submit' disabled={savingPassword}>
                    {savingPassword ? 'Saving...' : 'Update password'}
                  </button>
                </div>
              </form>
            </div>
          </section>
        </div>
      </div>

      {/* Payments */}
      <section className='card table-card mt-16 payments-card' id='payments'>
        <div className='card-head'>
          <div>
            <h2>
              <Wallet size={18} /> My payments
            </h2>
            <p>Money for the tasks you completed.</p>
          </div>
          {summary && (
            <div className='pay-summary'>
              <span className='pay-tile received'>
                <CheckCircle2 size={18} />
                <span>
                  Received
                  <strong>{formatMoney(summary.total_earned)}</strong>
                </span>
              </span>
              <span className='pay-tile waiting'>
                <Hourglass size={18} />
                <span>
                  Waiting
                  <strong>{formatMoney(summary.waiting)}</strong>
                </span>
              </span>
            </div>
          )}
        </div>
        <div className='table-scroll'>
          <table className='data-table'>
            <thead>
              <tr>
                <th>Task</th>
                <th className='text-right'>Task amount</th>
                <th className='text-right'>Commission</th>
                <th className='text-right'>You get</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 && (
                <tr>
                  <td colSpan='6' className='table-message'>
                    No payments yet. When a company pays for your work, it shows here.
                  </td>
                </tr>
              )}
              {payments.map((p) => (
                <tr key={p.id}>
                  <td data-label='Task'>
                    <span className='cell-title'>{p.task_title}</span>
                    <small className='muted cell-sub'>{p.company_name}</small>
                  </td>
                  <td data-label='Task amount' className='text-right'>
                    {formatMoney(p.task_amount)}
                  </td>
                  <td data-label='Commission' className='text-right commission'>
                    - {formatMoney(p.commission_amount)} ({p.commission_percentage}%)
                  </td>
                  <td data-label='You get' className='text-right'>
                    <span className='money'>{formatMoney(p.amount)}</span>
                  </td>
                  <td data-label='Status'>
                    <span className={p.status === 'paid' ? 'badge success' : 'badge warning'}>{p.status_label}</span>
                  </td>
                  <td data-label='Date'>{formatDate(p.paid_at || p.received_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination meta={paymentsMeta} onChange={setPaymentsPage} />
      </section>

      {contactOpen && (
        <MessageModal
          to='admin'
          toName='TaskBridge admin'
          hint='Tell us what happened...'
          messagesLink='/member/messages'
          onClose={() => setContactOpen(false)}
        />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  )
}

export default Profile
