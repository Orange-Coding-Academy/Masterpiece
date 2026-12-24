import axios from 'axios'
import { useEffect, useState } from 'react'
import { BadgePercent, KeyRound, Plus, Trash2, UserCog } from 'lucide-react'
import { API_URL } from '../../config'
import { formatMoney, getErrorMessage, getFieldErrors } from '../../utils'
import Avatar from '../../components/Avatar'
import Toast from '../../components/Toast'

const emptyPasswords = { current_password: '', password: '', password_confirmation: '' }

const Settings = () => {
  const token = localStorage.getItem('token')
  const [toast, setToast] = useState(null)

  // 1) Profile
  const [profile, setProfile] = useState(null)
  const [avatarUrl, setAvatarUrl] = useState(null)
  const [avatar, setAvatar] = useState(null)
  const [profileErrors, setProfileErrors] = useState({})
  const [savingProfile, setSavingProfile] = useState(false)

  // 2) Password
  const [passwords, setPasswords] = useState(emptyPasswords)
  const [passwordErrors, setPasswordErrors] = useState({})
  const [savingPassword, setSavingPassword] = useState(false)

  // 3) Commission rules
  const [rules, setRules] = useState([])
  const [rulesError, setRulesError] = useState('')
  const [ruleErrors, setRuleErrors] = useState({})
  const [savingRules, setSavingRules] = useState(false)
  const [previewAmount, setPreviewAmount] = useState('40')

  useEffect(() => {
    const getProfile = async () => {
      try {
        const result = await axios.get(API_URL + '/admin/settings/profile', { headers: { Authorization: `Bearer ${token}` } })
        const p = result.data.data
        setProfile({ first_name: p.first_name || '', last_name: p.last_name || '', phone: p.phone || '', email: p.email || '' })
        setAvatarUrl(p.avatar_url)
      } catch (err) {
        setToast({ type: 'error', text: getErrorMessage(err) })
      }
    }
    const getRules = async () => {
      try {
        const result = await axios.get(API_URL + '/admin/settings/commissions', { headers: { Authorization: `Bearer ${token}` } })
        setRules(result.data.data.rules)
      } catch (err) {
        setToast({ type: 'error', text: getErrorMessage(err) })
      }
    }
    getProfile()
    getRules()
  }, [])

  const saveProfile = async (e) => {
    e.preventDefault()
    setSavingProfile(true)
    setProfileErrors({})
    const data = new FormData()
    data.append('first_name', profile.first_name)
    data.append('last_name', profile.last_name)
    data.append('phone', profile.phone)
    data.append('email', profile.email)
    if (avatar) data.append('avatar', avatar)
    data.append('_method', 'PUT')
    try {
      const result = await axios.post(API_URL + '/admin/settings/profile', data, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setAvatarUrl(result.data.data.avatar_url)
      setAvatar(null)
      setToast({ type: 'success', text: result.data.message })
    } catch (err) {
      setProfileErrors(getFieldErrors(err))
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSavingProfile(false)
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
      const result = await axios.put(API_URL + '/admin/settings/password', passwords, {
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

  // Change one field of one rule.
  const changeRule = (index, field, value) => {
    const newRules = [...rules]
    newRules[index] = { ...newRules[index], [field]: value }
    setRules(newRules)
  }

  const addRule = () => {
    setRules([...rules, { id: null, name: '', min_amount: '', max_amount: '', percentage: '', is_active: true }])
  }

  const removeRule = (index) => {
    setRules(rules.filter((rule, i) => i !== index))
  }

  const saveRules = async (e) => {
    e.preventDefault()
    setSavingRules(true)
    setRulesError('')
    setRuleErrors({})
    try {
      const result = await axios.put(
        API_URL + '/admin/settings/commissions',
        { rules: rules },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setRules(result.data.data.rules)
      setToast({ type: 'success', text: result.data.message })
    } catch (err) {
      const errors = getFieldErrors(err)
      setRuleErrors(errors)
      setRulesError(errors.rules || getErrorMessage(err))
    }
    setSavingRules(false)
  }

  // Live preview: which rule matches the amount, and how much the student gets.
  let previewRule = null
  for (const rule of rules) {
    const amount = Number(previewAmount)
    const min = Number(rule.min_amount)
    const max = rule.max_amount === '' || rule.max_amount === null ? Infinity : Number(rule.max_amount)
    if (rule.is_active && amount >= min && amount <= max) previewRule = rule
  }
  const previewCommission = previewRule ? (Number(previewAmount) * Number(previewRule.percentage)) / 100 : 0

  return (
    <div className='settings-layout'>
      <nav className='card settings-nav'>
        <a href='#profile'>
          <UserCog size={18} /> Admin profile
        </a>
        <a href='#password'>
          <KeyRound size={18} /> Change password
        </a>
        <a href='#commissions'>
          <BadgePercent size={18} /> Commission rules
        </a>
      </nav>

      <div className='settings-sections'>
        {/* Profile */}
        <section className='card settings-section' id='profile'>
          <div className='card-head'>
            <div>
              <h2>Admin profile</h2>
              <p>Your administrator account details.</p>
            </div>
          </div>
          <div className='card-body'>
            {!profile && <p className='muted'>Loading...</p>}
            {profile && (
              <form className='form-grid' onSubmit={saveProfile}>
                <div className='avatar-edit'>
                  <Avatar
                    name={profile.first_name + ' ' + profile.last_name}
                    url={avatar ? URL.createObjectURL(avatar) : avatarUrl}
                    size='xl'
                  />
                  <div className={profileErrors.avatar ? 'field has-error' : 'field'} style={{ flex: 1, minWidth: 220 }}>
                    <label className='label'>
                      Avatar <span className='optional'>JPG, PNG or WEBP · max 2 MB</span>
                    </label>
                    <input type='file' accept='image/png,image/jpeg,image/webp' onChange={(e) => setAvatar(e.target.files[0])} />
                    <p className='field-error'>{profileErrors.avatar}</p>
                  </div>
                </div>
                <div className='form-grid cols-2'>
                  <div className={profileErrors.first_name ? 'field has-error' : 'field'}>
                    <label className='label'>First name</label>
                    <input
                      className='input'
                      value={profile.first_name}
                      onChange={(e) => setProfile({ ...profile, first_name: e.target.value })}
                    />
                    <p className='field-error'>{profileErrors.first_name}</p>
                  </div>
                  <div className={profileErrors.last_name ? 'field has-error' : 'field'}>
                    <label className='label'>Last name</label>
                    <input
                      className='input'
                      value={profile.last_name}
                      onChange={(e) => setProfile({ ...profile, last_name: e.target.value })}
                    />
                    <p className='field-error'>{profileErrors.last_name}</p>
                  </div>
                  <div className={profileErrors.phone ? 'field has-error' : 'field'}>
                    <label className='label'>
                      Phone <span className='optional'>Optional</span>
                    </label>
                    <input
                      className='input'
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    />
                    <p className='field-error'>{profileErrors.phone}</p>
                  </div>
                  <div className={profileErrors.email ? 'field has-error' : 'field'}>
                    <label className='label'>Email</label>
                    <input
                      className='input'
                      type='email'
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    />
                    <p className='field-error'>{profileErrors.email}</p>
                  </div>
                </div>
                <div className='form-actions'>
                  <button className='btn btn-dark' type='submit' disabled={savingProfile}>
                    {savingProfile ? 'Saving...' : 'Save profile'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* Password */}
        <section className='card settings-section' id='password'>
          <div className='card-head'>
            <div>
              <h2>Change password</h2>
              <p>Other devices will be signed out after the change.</p>
            </div>
          </div>
          <div className='card-body'>
            <form className='form-grid' onSubmit={savePassword}>
              <div className={passwordErrors.current_password ? 'field has-error' : 'field'} style={{ maxWidth: 420 }}>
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
              <div className='form-grid cols-2'>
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
              </div>
              <div className='form-actions'>
                <button className='btn btn-dark' type='submit' disabled={savingPassword}>
                  {savingPassword ? 'Saving...' : 'Update password'}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Commission rules */}
        <section className='card settings-section' id='commissions'>
          <div className='card-head'>
            <div>
              <h2>Commission rules</h2>
              <p>Active rules must cover every amount from 0.00 upwards without gaps. Changes apply to future payments only.</p>
            </div>
            <button className='btn btn-outline btn-sm' type='button' onClick={addRule}>
              <Plus size={16} /> Add rule
            </button>
          </div>
          <div className='card-body'>
            <form onSubmit={saveRules}>
              {rulesError && <div className='form-alert'>{rulesError}</div>}
              <div className='table-scroll'>
                <table className='data-table rules-table'>
                  <thead>
                    <tr>
                      <th>Rule name</th>
                      <th>Minimum</th>
                      <th>Maximum</th>
                      <th>Percentage</th>
                      <th>Active</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((rule, index) => (
                      <tr key={index}>
                        <td data-label='Rule name'>
                          <input
                            className='input'
                            value={rule.name}
                            onChange={(e) => changeRule(index, 'name', e.target.value)}
                          />
                          <p className='field-error'>{ruleErrors['rules.' + index + '.name']}</p>
                        </td>
                        <td data-label='Minimum'>
                          <input
                            className='input'
                            type='number'
                            min='0'
                            step='0.01'
                            value={rule.min_amount}
                            onChange={(e) => changeRule(index, 'min_amount', e.target.value)}
                          />
                          <p className='field-error'>{ruleErrors['rules.' + index + '.min_amount']}</p>
                        </td>
                        <td data-label='Maximum'>
                          <input
                            className='input'
                            type='number'
                            min='0'
                            step='0.01'
                            placeholder='No limit'
                            value={rule.max_amount || ''}
                            onChange={(e) => changeRule(index, 'max_amount', e.target.value)}
                          />
                          <p className='field-error'>{ruleErrors['rules.' + index + '.max_amount']}</p>
                        </td>
                        <td data-label='Percentage'>
                          <input
                            className='input'
                            type='number'
                            min='0'
                            max='100'
                            step='0.01'
                            value={rule.percentage}
                            onChange={(e) => changeRule(index, 'percentage', e.target.value)}
                          />
                          <p className='field-error'>{ruleErrors['rules.' + index + '.percentage']}</p>
                        </td>
                        <td data-label='Active'>
                          <label className='switch'>
                            <input
                              type='checkbox'
                              checked={rule.is_active}
                              onChange={(e) => changeRule(index, 'is_active', e.target.checked)}
                            />
                            <span className='track'></span>
                          </label>
                        </td>
                        <td data-label='Remove'>
                          <button
                            className='btn btn-ghost btn-icon btn-sm'
                            type='button'
                            title='Remove rule'
                            onClick={() => removeRule(index)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className='hint mt-8'>Leave "Maximum" empty for the highest rule (no upper limit).</p>

              <div className='preview-calc mt-16'>
                <div className='field'>
                  <label className='label'>Try an amount</label>
                  <input
                    className='input'
                    type='number'
                    min='0'
                    value={previewAmount}
                    onChange={(e) => setPreviewAmount(e.target.value)}
                  />
                </div>
                <div className='breakdown'>
                  {previewRule ? (
                    <>
                      <div className='breakdown-row'>
                        <span>Rule</span>
                        <strong>{previewRule.name}</strong>
                      </div>
                      <div className='breakdown-row'>
                        <span>Task amount</span>
                        <strong>{formatMoney(previewAmount)}</strong>
                      </div>
                      <div className='breakdown-row neg'>
                        <span>Commission ({previewRule.percentage}%)</span>
                        <strong>- {formatMoney(previewCommission)}</strong>
                      </div>
                      <div className='breakdown-row total'>
                        <span>Student receives</span>
                        <strong>{formatMoney(previewAmount - previewCommission)}</strong>
                      </div>
                    </>
                  ) : (
                    <div className='breakdown-row'>
                      <span>No active rule covers this amount.</span>
                    </div>
                  )}
                </div>
              </div>

              <div className='form-actions mt-16'>
                <button className='btn btn-primary' type='submit' disabled={savingRules}>
                  {savingRules ? 'Saving...' : 'Save commission rules'}
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  )
}

export default Settings
