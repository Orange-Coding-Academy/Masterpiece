import { useEffect } from 'react'
import { CheckCircle2, XCircle, X } from 'lucide-react'

// A small message in the corner that closes by itself after 4 seconds.
// <Toast toast={toast} onClose={() => setToast(null)} />   toast = { type: 'success', text: 'Saved.' }
const Toast = ({ toast, onClose }) => {
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(onClose, 4000)
    return () => clearTimeout(timer)
  }, [toast])

  if (!toast) return null

  return (
    <div className='toast-region'>
      <div className={'toast show ' + toast.type} role='status'>
        <span className='toast-icon'>{toast.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}</span>
        <div>
          <div className='toast-title'>{toast.type === 'success' ? 'Done' : 'Something went wrong'}</div>
          <div className='toast-body'>{toast.text}</div>
        </div>
        <button className='toast-close' type='button' aria-label='Close' onClick={onClose}>
          <X size={16} />
        </button>
      </div>
    </div>
  )
}

export default Toast
