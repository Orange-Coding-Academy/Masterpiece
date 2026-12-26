import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Inbox, MessageSquarePlus, Search, Send, ShieldCheck } from 'lucide-react'
import { API_URL } from '../config'
import { formatDateTime, getErrorMessage, timeAgo } from '../utils'
import Avatar from '../components/Avatar'
import MessageModal from '../components/MessageModal'
import Toast from '../components/Toast'

// The messages page of students, companies and the admin.
// Left: the conversations. Right: the open conversation and the reply box.
// <Messages area='member' />   area = member | company | admin
const Messages = ({ area }) => {
  const token = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }
  const { setMessageCount } = useOutletContext() || {}
  const [searchParams, setSearchParams] = useSearchParams()
  const openId = searchParams.get('c')

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')

  const [conversation, setConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const bottomRef = useRef(null)

  const getConversations = async (quiet) => {
    if (!quiet) setLoading(true)
    try {
      const result = await axios.get(API_URL + '/messages', { headers, params: { filter: filter, search: search, per_page: 50 } })
      setItems(result.data.data.items)
      if (setMessageCount) setMessageCount(result.data.data.unread_count)
      setError('')
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  const getConversation = async (id, quiet) => {
    try {
      const result = await axios.get(API_URL + '/messages/' + id, { headers })
      setConversation(result.data.data.conversation)
      setMessages(result.data.data.messages)
      if (setMessageCount) setMessageCount(result.data.data.unread_count)
      // It is read now: remove the dot in the list.
      setItems((old) => old.map((c) => (c.id === Number(id) ? { ...c, unread: false } : c)))
    } catch (err) {
      if (!quiet) {
        setToast({ type: 'error', text: getErrorMessage(err) })
        setSearchParams({})
      }
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => getConversations(), search ? 300 : 0)
    return () => clearTimeout(timer)
  }, [filter, search])

  // Open the conversation in the address (?c=12) and check for new messages every 15 seconds.
  useEffect(() => {
    if (!openId) {
      setConversation(null)
      setMessages([])
      return
    }
    getConversation(openId)
    const timer = setInterval(() => {
      getConversation(openId, true)
      getConversations(true)
    }, 15000)
    return () => clearInterval(timer)
  }, [openId])

  useEffect(() => {
    if (bottomRef.current) bottomRef.current.scrollIntoView({ block: 'end' })
  }, [messages.length, conversation && conversation.id])

  const sendReply = async (e) => {
    e.preventDefault()
    if (!reply.trim()) return
    setSending(true)
    try {
      const result = await axios.post(API_URL + '/messages/' + openId + '/reply', { body: reply }, { headers })
      setMessages([...messages, result.data.data.message])
      setReply('')
      getConversations(true)
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSending(false)
  }

  // Enter sends, Shift + Enter makes a new line.
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) sendReply(e)
  }

  const openConversation = (id) => setSearchParams({ c: id })

  const taskLink = (task) => {
    if (!task) return null
    if (area === 'member') return '/member/find/' + task.slug
    return null
  }

  return (
    <>
      <div className='page-intro'>
        <p>
          {area === 'member' &&
            'Write to the TaskBridge admin when you need help. To ask a company about a task, open the task and click "Ask the company".'}
          {area === 'company' &&
            'Write to the TaskBridge admin (for example to ask for a new category), or to students who worked on your tasks.'}
          {area === 'admin' &&
            'Messages from companies and students. Any admin can answer, and you can start a conversation with anyone.'}
        </p>
        <button className='btn btn-primary' type='button' onClick={() => setNewOpen(true)}>
          <MessageSquarePlus size={16} /> {area === 'member' ? 'Message the admin' : 'New message'}
        </button>
      </div>

      <div className={openId ? 'msg-layout has-open' : 'msg-layout'}>
        <section className='card msg-list'>
          <div className='msg-list-head'>
            <div className='search msg-search'>
              <Search size={16} />
              <input className='input' placeholder='Search...' value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className='type-switch msg-tabs'>
              <button type='button' className={filter === '' ? 'active' : ''} onClick={() => setFilter('')}>
                All
              </button>
              <button type='button' className={filter === 'unread' ? 'active' : ''} onClick={() => setFilter('unread')}>
                Unread
              </button>
            </div>
          </div>

          {loading && <p className='muted msg-empty'>Loading...</p>}
          {!loading && error && <p className='form-alert msg-empty'>{error}</p>}
          {!loading && !error && items.length === 0 && (
            <div className='msg-empty'>
              <Inbox size={28} />
              <p>{filter === 'unread' ? 'No unread messages.' : 'No messages yet.'}</p>
            </div>
          )}

          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type='button'
                  className={'msg-item' + (String(item.id) === openId ? ' active' : '') + (item.unread ? ' unread' : '')}
                  onClick={() => openConversation(item.id)}
                >
                  {item.with.role === 'admin' ? (
                    <span className='avatar sm msg-admin-avatar'>
                      <ShieldCheck size={16} />
                    </span>
                  ) : (
                    <Avatar name={item.with.name} url={item.with.picture} size='sm' square={item.with.role === 'company'} />
                  )}
                  <span className='msg-item-text'>
                    <span className='msg-item-top'>
                      <strong>{item.with.name}</strong>
                      <small>{timeAgo(item.last_message_at)}</small>
                    </span>
                    <span className='msg-item-subject'>{item.subject}</span>
                    <span className='msg-item-last'>
                      {item.last_message &&
                        (item.last_message.mine ? 'You: ' : '') + (item.last_message ? item.last_message.body : '')}
                    </span>
                  </span>
                  {item.unread && <span className='msg-dot' aria-label='Unread'></span>}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className='card msg-thread'>
          {!conversation && (
            <div className='msg-empty msg-pick'>
              <Inbox size={32} />
              <p>Choose a conversation to read it.</p>
            </div>
          )}

          {conversation && (
            <>
              <div className='msg-thread-head'>
                <button className='icon-btn msg-back' type='button' aria-label='Back' onClick={() => setSearchParams({})}>
                  <ArrowLeft size={18} />
                </button>
                {conversation.with.role === 'admin' ? (
                  <span className='avatar msg-admin-avatar'>
                    <ShieldCheck size={18} />
                  </span>
                ) : (
                  <Avatar
                    name={conversation.with.name}
                    url={conversation.with.picture}
                    square={conversation.with.role === 'company'}
                  />
                )}
                <div className='msg-thread-title'>
                  <strong>{conversation.subject}</strong>
                  <small>
                    {conversation.with.name}
                    {conversation.with.role === 'company' && ' · Company'}
                    {conversation.with.role === 'member' && ' · Student'}
                    {conversation.task && (
                      <>
                        {' · Task: '}
                        {taskLink(conversation.task) ? (
                          <Link to={taskLink(conversation.task)}>{conversation.task.title}</Link>
                        ) : (
                          conversation.task.title
                        )}
                      </>
                    )}
                  </small>
                </div>
              </div>

              <div className='msg-body'>
                {messages.map((m) => (
                  <div key={m.id} className={m.mine ? 'msg-row mine' : 'msg-row'}>
                    <div className='msg-bubble'>
                      {!m.mine && <span className='msg-sender'>{m.sender.name}</span>}
                      {area === 'admin' && m.mine && m.sender.role === 'admin' && <span className='msg-sender'>Admin team</span>}
                      <p>{m.body}</p>
                      <time title={formatDateTime(m.created_at)}>{formatDateTime(m.created_at)}</time>
                    </div>
                  </div>
                ))}
                <div ref={bottomRef}></div>
              </div>

              <form className='msg-reply' onSubmit={sendReply}>
                <textarea
                  className='textarea'
                  rows={2}
                  maxLength={2000}
                  placeholder='Write a reply... (Enter to send, Shift + Enter for a new line)'
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={onKeyDown}
                ></textarea>
                <button className='btn btn-primary' type='submit' disabled={sending || !reply.trim()}>
                  <Send size={16} /> Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {newOpen && (
        <MessageModal
          to={area === 'member' ? 'admin' : ''}
          toName='TaskBridge admin'
          choose={area !== 'member'}
          onClose={() => setNewOpen(false)}
          onSent={(c) => {
            setNewOpen(false)
            getConversations(true)
            openConversation(c.id)
            setToast({ type: 'success', text: 'Your message was sent.' })
          }}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default Messages
