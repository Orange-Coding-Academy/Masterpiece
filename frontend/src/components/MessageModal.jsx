import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Send } from 'lucide-react'
import { API_URL } from '../config'
import { getErrorMessage } from '../utils'
import Modal from './Modal'

// The window to write a new message.
//
//   to="admin"                         -> message to the TaskBridge admin team
//   to={companyId} taskId={task.id}    -> a student asks the company about a task
//   to={studentId} taskId? (optional)  -> a company writes to a student
//   choose={true}                      -> pick the person in the window (company and admin "New message")
//
// <MessageModal to='admin' toName='TaskBridge admin' messagesLink='/member/messages' onClose={...} />
const MessageModal = ({ to, toName, taskId, taskTitle, subject: startSubject, hint, choose, messagesLink, onClose, onSent }) => {
  const token = localStorage.getItem('token')
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  const [recipient, setRecipient] = useState(to || '')
  const [task, setTask] = useState(taskId || '')
  const [subject, setSubject] = useState(startSubject || '')
  const [body, setBody] = useState('')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(null)

  // People the user can write to (only when choose is on)
  const [people, setPeople] = useState([])
  const [canAdmin, setCanAdmin] = useState(false)
  const [search, setSearch] = useState('')

  const loadContacts = async () => {
    try {
      const result = await axios.get(API_URL + '/messages/contacts', {
        headers: { Authorization: `Bearer ${token}` },
        params: { search: search },
      })
      setPeople(result.data.data.people)
      setCanAdmin(result.data.data.admin)
    } catch (err) {
      setMessage(getErrorMessage(err))
    }
  }

  useEffect(() => {
    if (!choose) return
    const timer = setTimeout(loadContacts, 250)
    return () => clearTimeout(timer)
  }, [search])

  const person = people.find((p) => String(p.id) === String(recipient))
  const needsSubject = !task

  const send = async (e) => {
    e.preventDefault()
    setErrors({})
    setMessage('')
    if (!recipient) {
      setMessage('Choose who you want to write to.')
      return
    }
    setSending(true)
    try {
      const result = await axios.post(
        API_URL + '/messages',
        { to: String(recipient), task_id: task || null, subject: subject, body: body },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setSent(result.data.data.conversation)
      if (onSent) onSent(result.data.data.conversation)
    } catch (err) {
      if (err.response && err.response.status === 422) setErrors(err.response.data.errors || {})
      else setMessage(getErrorMessage(err))
    }
    setSending(false)
  }

  if (sent) {
    return (
      <Modal
        title='Message sent'
        onClose={onClose}
        footer={
          <>
            <button className='btn btn-outline' type='button' onClick={onClose}>
              Close
            </button>
            {messagesLink && (
              <Link className='btn btn-primary' to={messagesLink + '?c=' + sent.id} onClick={onClose}>
                Open the conversation
              </Link>
            )}
          </>
        }
      >
        <p>
          Your message was sent to <strong>{sent.with.name}</strong>. You will see the answer in <strong>Messages</strong>.
        </p>
      </Modal>
    )
  }

  return (
    <Modal
      title='New message'
      onClose={onClose}
      footer={
        <>
          <button className='btn btn-outline' type='button' onClick={onClose}>
            Cancel
          </button>
          <button className='btn btn-primary' type='submit' form='message-form' disabled={sending}>
            <Send size={16} /> {sending ? 'Sending...' : 'Send'}
          </button>
        </>
      }
    >
      <form id='message-form' className='form-grid' onSubmit={send}>
        {message && <div className='form-alert'>{message}</div>}

        {choose ? (
          <div className='field'>
            <label className='label'>To</label>
            {user.role === 'admin' && (
              <input
                className='input mb-8'
                placeholder='Search students and companies...'
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            )}
            <select
              className='select'
              value={recipient}
              onChange={(e) => {
                setRecipient(e.target.value)
                setTask('')
              }}
            >
              <option value=''>Choose...</option>
              {canAdmin && <option value='admin'>TaskBridge admin</option>}
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {user.role === 'admin' ? (p.role === 'company' ? ' (company)' : ' (student)') : ''}
                </option>
              ))}
            </select>
            {user.role === 'company' && (
              <p className='hint'>You can write to the admin, or to students who worked on your tasks.</p>
            )}
          </div>
        ) : (
          <div className='msg-to'>
            <span className='muted'>To</span> <strong>{toName}</strong>
            {taskTitle && (
              <>
                <span className='muted'> · about </span>
                <span>{taskTitle}</span>
              </>
            )}
          </div>
        )}

        {choose && person && person.tasks.length > 0 && (
          <div className='field'>
            <label className='label'>
              About a task <span className='optional'>Optional</span>
            </label>
            <select className='select' value={task} onChange={(e) => setTask(e.target.value)}>
              <option value=''>No task</option>
              {person.tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {needsSubject && (
          <div className={errors.subject ? 'field has-error' : 'field'}>
            <label className='label'>Subject</label>
            <input
              className='input'
              maxLength={150}
              value={subject}
              placeholder='For example: Please add a new category'
              onChange={(e) => setSubject(e.target.value)}
            />
            {errors.subject && <p className='field-error'>{errors.subject[0]}</p>}
          </div>
        )}

        <div className={errors.body ? 'field has-error' : 'field'}>
          <label className='label'>Message</label>
          <textarea
            className='textarea'
            rows={5}
            maxLength={2000}
            value={body}
            placeholder={hint || 'Write your message...'}
            onChange={(e) => setBody(e.target.value)}
          ></textarea>
          {errors.body && <p className='field-error'>{errors.body[0]}</p>}
        </div>
      </form>
    </Modal>
  )
}

export default MessageModal
