import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { API_URL } from '../../config'
import { getErrorMessage, getFieldErrors } from '../../utils'
import Avatar from '../../components/Avatar'
import MessageModal from '../../components/MessageModal'
import Toast from '../../components/Toast'

const emptyPasswords = { current_password: '', password: '', password_confirmation: '' }

const CompanyAccount = () => {
  const token = localStorage.getItem('token')
  // From CompanyLayout: loads the company again so the sidebar shows the new name and logo.
  const { loadUser } = useOutletContext()
  const [toast, setToast] = useState(null)
  const [contactOpen, setContactOpen] = useState(false)

  // Company profile
  const [profile, setProfile] = useState(null)
  const [logoUrl, setLogoUrl] = useState(null)
  const [logo, setLogo] = useState(null)
  const [removeLogo, setRemoveLogo] = useState(false)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  // Password
  const [passwords, setPasswords] = useState(emptyPasswords)
  const [passwordErrors, setPasswordErrors] = useState({})
  const [savingPassword, setSavingPassword] = useState(false)

  const fillProfile = (account) => {
    setProfile({
      company_name: account.company_name || '',
      company_industry: account.company_industry || '',
      company_website: account.company_website || '',
      company_description: account.company_description || '',
      first_name: account.first_name || '',
      last_name: account.last_name || '',
      email: account.email || '',
      phone: account.phone || '',
    })
    setLogoUrl(account.logo_url)
    setLogo(null)
    setRemoveLogo(false)
  }

  useEffect(() => {
    const getAccount = async () => {
      try {
        const result = await axios.get(API_URL + '/company/account', { headers: { Authorization: `Bearer ${token}` } })
        fillProfile(result.data.data)
      } catch (err) {
        setToast({ type: 'error', text: getErrorMessage(err) })
      }
    }
    getAccount()
  }, [])

  const handleChange = (e) => {
    setProfile({ ...profile, [e.target.name]: e.target.value })
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    // FormData because the logo is a file. PUT is sent as POST + _method.
    const data = new FormData()
    for (const key in profile) {
      data.append(key, profile[key])
    }
    if (logo) data.append('logo', logo)
    if (removeLogo) data.append('remove_logo', '1')
    data.append('_method', 'PUT')
    try {
      const result = await axios.post(API_URL + '/company/account', data, { headers: { Authorization: `Bearer ${token}` } })
      fillProfile(result.data.data)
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
      const result = await axios.put(API_URL + '/company/account/password', passwords, {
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

  if (!profile) return <p className='muted'>Loading...</p>

  // The picture to show: the new file, nothing (if removed), or the saved logo.
  let preview = logoUrl
  if (logo) preview = URL.createObjectURL(logo)
  else if (removeLogo) preview = null

  return (
    <div className='account-grid'>
      <section className='card span-all'>
        <div className='card-body contact-admin'>
          <div>
            <h3>Need help from TaskBridge?</h3>
            <p>Need a category that is not in the list, or help with your account? Write to the admin team.</p>
          </div>
          <div className='detail-actions'>
            <Link className='btn btn-ghost' to='/company/messages'>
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
            <h2>Company profile</h2>
            <p>Students see your company name, logo and description.</p>
          </div>
        </div>
        <div className='card-body'>
          <form className='form-grid' onSubmit={saveProfile}>
            <div className='avatar-edit'>
              <Avatar name={profile.company_name} url={preview} size='xl' square />
              <div className={errors.logo ? 'field has-error' : 'field'} style={{ flex: 1, minWidth: 220 }}>
                <label className='label'>
                  Company logo <span className='optional'>JPG, PNG or WEBP · max 2 MB</span>
                </label>
                <input type='file' accept='image/png,image/jpeg,image/webp' onChange={(e) => setLogo(e.target.files[0])} />
                {logoUrl && !logo && (
                  <label className='check mt-8'>
                    <input type='checkbox' checked={removeLogo} onChange={(e) => setRemoveLogo(e.target.checked)} /> Remove the
                    current logo
                  </label>
                )}
                <p className='field-error'>{errors.logo}</p>
              </div>
            </div>

            <p className='form-section-title'>Company</p>
            <div className='form-grid cols-2'>
              <div className={errors.company_name ? 'field has-error' : 'field'}>
                <label className='label'>Company name</label>
                <input className='input' name='company_name' value={profile.company_name} onChange={handleChange} />
                <p className='field-error'>{errors.company_name}</p>
              </div>
              <div className={errors.company_industry ? 'field has-error' : 'field'}>
                <label className='label'>Industry</label>
                <input className='input' name='company_industry' value={profile.company_industry} onChange={handleChange} />
                <p className='field-error'>{errors.company_industry}</p>
              </div>
              <div className={errors.company_website ? 'field span-2 has-error' : 'field span-2'}>
                <label className='label'>
                  Website <span className='optional'>Optional</span>
                </label>
                <input
                  className='input'
                  name='company_website'
                  placeholder='https://'
                  value={profile.company_website}
                  onChange={handleChange}
                />
                <p className='field-error'>{errors.company_website}</p>
              </div>
              <div className={errors.company_description ? 'field span-2 has-error' : 'field span-2'}>
                <label className='label'>About the company</label>
                <textarea
                  className='textarea'
                  rows='4'
                  name='company_description'
                  value={profile.company_description}
                  onChange={handleChange}
                ></textarea>
                <p className='field-error'>{errors.company_description}</p>
              </div>
            </div>

            <p className='form-section-title'>Representative</p>
            <div className='form-grid cols-2'>
              <div className={errors.first_name ? 'field has-error' : 'field'}>
                <label className='label'>First name</label>
                <input className='input' name='first_name' value={profile.first_name} onChange={handleChange} />
                <p className='field-error'>{errors.first_name}</p>
              </div>
              <div className={errors.last_name ? 'field has-error' : 'field'}>
                <label className='label'>Last name</label>
                <input className='input' name='last_name' value={profile.last_name} onChange={handleChange} />
                <p className='field-error'>{errors.last_name}</p>
              </div>
              <div className={errors.email ? 'field has-error' : 'field'}>
                <label className='label'>Email</label>
                <input className='input' type='email' name='email' value={profile.email} onChange={handleChange} />
                <p className='field-error'>{errors.email}</p>
              </div>
              <div className={errors.phone ? 'field has-error' : 'field'}>
                <label className='label'>Phone</label>
                <input className='input' name='phone' value={profile.phone} onChange={handleChange} />
                <p className='field-error'>{errors.phone}</p>
              </div>
            </div>

            <div className='form-actions'>
              <button className='btn btn-dark' type='submit' disabled={saving}>
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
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

      {contactOpen && (
        <MessageModal
          to='admin'
          toName='TaskBridge admin'
          hint='For example: we want to publish tasks for video editing, can you add a Video Editing category?'
          messagesLink='/company/messages'
          onClose={() => setContactOpen(false)}
        />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  )
}

export default CompanyAccount
