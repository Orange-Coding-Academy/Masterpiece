import { AlertTriangle, CheckCircle2 } from 'lucide-react'

// A small window that asks "Are you sure?" before an action.
const ConfirmBox = ({ title, message, confirmText, danger, loading, error, onConfirm, onCancel }) => {
  return (
    <div className='modal-root open'>
      <div className='modal-overlay' onClick={onCancel}></div>
      <div className='modal size-sm' role='dialog' aria-modal='true'>
        <div className='modal-body'>
          <div className='confirm-body'>
            <div className={danger ? 'confirm-icon danger' : 'confirm-icon success'}>
              {danger ? <AlertTriangle size={20} /> : <CheckCircle2 size={20} />}
            </div>
            <div>
              <h3>{title}</h3>
              <p>{message}</p>
              {error && <div className='form-alert mt-16'>{error}</div>}
            </div>
          </div>
        </div>
        <div className='modal-footer'>
          <button type='button' className='btn btn-outline' onClick={onCancel}>
            Cancel
          </button>
          <button type='button' className={danger ? 'btn btn-danger' : 'btn btn-primary'} disabled={loading} onClick={onConfirm}>
            {loading ? 'Please wait...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ConfirmBox
