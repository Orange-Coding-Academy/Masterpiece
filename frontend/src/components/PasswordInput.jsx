import { useState } from 'react'
import { Eye, EyeOff, Lock } from 'lucide-react'

// A password box with a button to show or hide the password.
const PasswordInput = ({ value, onChange, placeholder, autoComplete }) => {
  const [show, setShow] = useState(false)

  return (
    <div className='input-wrap has-action'>
      <Lock size={18} />
      <input
        className='input'
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
      />
      <button type='button' className='input-action' aria-label='Show password' onClick={() => setShow(!show)}>
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}

export default PasswordInput
