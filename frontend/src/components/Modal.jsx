import { X } from 'lucide-react'

// A window that opens on top of the page.
// <Modal title="Edit member" onClose={() => setOpen(false)} footer={<buttons />}> form </Modal>
const Modal = ({ title, size, onClose, footer, children }) => {
  return (
    <div className='modal-root open'>
      <div className='modal-overlay' onClick={onClose}></div>
      <div className={size ? 'modal size-' + size : 'modal'} role='dialog' aria-modal='true'>
        <div className='modal-header'>
          <h2>{title}</h2>
          <button type='button' className='modal-close' aria-label='Close' onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className='modal-body'>{children}</div>
        {footer && <div className='modal-footer'>{footer}</div>}
      </div>
    </div>
  )
}

export default Modal
