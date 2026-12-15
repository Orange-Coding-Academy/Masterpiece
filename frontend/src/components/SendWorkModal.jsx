import axios from 'axios'
import { useState } from 'react'
import { Paperclip, X } from 'lucide-react'
import { API_URL } from '../config'
import { getErrorMessage, getFieldErrors } from '../utils'
import Modal from './Modal'

// The window where the student sends the finished work to the company.
const SendWorkModal = ({ task, onClose, onSent }) => {
  const token = localStorage.getItem('token')
  const [description, setDescription] = useState('')
  const [link, setLink] = useState('')
  const [files, setFiles] = useState([])
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  // Add the chosen files to the list (up to 10).
  const addFiles = (e) => {
    const chosen = Array.from(e.target.files)
    setFiles([...files, ...chosen].slice(0, 10))
    e.target.value = ''
  }

  const removeFile = (index) => {
    setFiles(files.filter((file, i) => i !== index))
  }

  const sendWork = async (e) => {
    e.preventDefault()
    setSending(true)
    setErrors({})
    setMessage('')

    // Files are sent with FormData.
    const data = new FormData()
    data.append('submission_description', description)
    data.append('submission_link', link)
    for (const file of files) {
      data.append('files[]', file)
    }

    try {
      const result = await axios.post(API_URL + '/member/tasks/' + task.id + '/submit', data, {
        headers: { Authorization: `Bearer ${token}` },
      })
      onSent(result.data.message)
    } catch (err) {
      setErrors(getFieldErrors(err))
      setMessage(getErrorMessage(err))
    }
    setSending(false)
  }

  // Shows the first error of any file, e.g. "files.0"
  let fileError = errors.files
  for (const key in errors) {
    if (key.startsWith('files.')) fileError = errors[key]
  }

  return (
    <Modal
      title={'Send your work · ' + task.title}
      size='lg'
      onClose={onClose}
      footer={
        <>
          <button className='btn btn-outline' type='button' onClick={onClose}>
            Cancel
          </button>
          <button className='btn btn-primary' type='submit' form='send-form' disabled={sending}>
            {sending ? 'Sending...' : 'Send to the company'}
          </button>
        </>
      }
    >
      <form id='send-form' className='form-grid' onSubmit={sendWork}>
        {message && <div className='form-alert'>{message}</div>}
        {task.revision_feedback && (
          <div className='alert-box danger'>
            <strong>The company asked for these changes:</strong>
            <p>{task.revision_feedback}</p>
          </div>
        )}
        <div className={errors.submission_description ? 'field has-error' : 'field'}>
          <label className='label'>Describe your work</label>
          <textarea
            className='textarea'
            rows='5'
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='What did you do? How did you meet each requirement? How can the company check it?'
          ></textarea>
          <p className='field-error'>{errors.submission_description}</p>
        </div>
        <div className={errors.submission_link ? 'field has-error' : 'field'}>
          <label className='label'>
            Link <span className='optional'>Optional, e.g. GitHub or Google Drive</span>
          </label>
          <input className='input' value={link} onChange={(e) => setLink(e.target.value)} placeholder='https://github.com/...' />
          <p className='field-error'>{errors.submission_link}</p>
        </div>
        <div className={fileError ? 'field has-error' : 'field'}>
          <label className='label'>
            Files <span className='optional'>Up to 10 files, 20 MB each (code, zip, pdf, images, Word)</span>
          </label>
          <label className='file-drop'>
            <Paperclip size={18} /> Choose files
            <input type='file' multiple onChange={addFiles} />
          </label>
          {files.length > 0 && (
            <div className='file-list mt-8'>
              {files.map((file, index) => (
                <div className='file-item' key={index}>
                  <span>{file.name}</span>
                  <small className='muted'>{Math.ceil(file.size / 1024)} KB</small>
                  <button type='button' className='icon-action' title='Remove' onClick={() => removeFile(index)}>
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className='field-error'>{fileError}</p>
        </div>
      </form>
    </Modal>
  )
}

export default SendWorkModal
