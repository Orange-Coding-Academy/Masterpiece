import axios from 'axios'
import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import {
  BadgeCheck,
  Bell,
  Check,
  CircleX,
  ClipboardCheck,
  CreditCard,
  FilePen,
  RotateCcw,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react'
import { API_URL } from '../config'
import { formatDateTime, getErrorMessage, timeAgo } from '../utils'
import Pagination from '../components/Pagination'
import Toast from '../components/Toast'

// The icon of each kind of notification.
const icons = {
  new_application: <UserPlus size={18} />,
  task_submitted: <ClipboardCheck size={18} />,
  payment_completed: <CreditCard size={18} />,
  payment_received: <Wallet size={18} />,
  company_approved: <BadgeCheck size={18} />,
  company_rejected: <CircleX size={18} />,
  application_updated: <FilePen size={18} />,
  application_withdrawn: <Trash2 size={18} />,
  application_accepted: <BadgeCheck size={18} />,
  application_rejected: <CircleX size={18} />,
  changes_requested: <RotateCcw size={18} />,
  task_approved: <CreditCard size={18} />,
  payout_sent: <Wallet size={18} />,
  task_deleted: <Trash2 size={18} />,
}

// The notifications page. Used by companies and students (each one sees their own).
const Notifications = () => {
  const token = localStorage.getItem('token')
  const navigate = useNavigate()
  // From CompanyLayout: changes the number on the bell.
  const { setUnreadCount } = useOutletContext()

  const [items, setItems] = useState([])
  const [meta, setMeta] = useState(null)
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const [toast, setToast] = useState(null)

  const getNotifications = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/notifications', {
        headers: { Authorization: `Bearer ${token}` },
        params: { filter: filter, page: page },
      })
      setItems(result.data.data.items)
      setMeta(result.data.data.meta)
      setUnread(result.data.data.unread_count)
      setUnreadCount(result.data.data.unread_count)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getNotifications()
  }, [filter, page])

  const markAsRead = async (item) => {
    try {
      const result = await axios.patch(
        API_URL + '/notifications/' + item.id + '/read',
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setUnread(result.data.data.unread_count)
      setUnreadCount(result.data.data.unread_count)
      getNotifications()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  const markAllAsRead = async () => {
    try {
      const result = await axios.post(API_URL + '/notifications/read-all', {}, { headers: { Authorization: `Bearer ${token}` } })
      setToast({ type: 'success', text: result.data.message })
      setUnread(0)
      setUnreadCount(0)
      getNotifications()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  const openNotification = async (item) => {
    if (!item.read) await markAsRead(item)
    if (item.link) navigate(item.link)
  }

  return (
    <>
      <div className='page-intro'>
        <p>
          Messages about your tasks, applications and payments. Unread messages are counted on the bell until you mark them as
          read.
        </p>
        <button className='btn btn-outline' type='button' disabled={unread === 0} onClick={markAllAsRead}>
          <Check size={16} /> Mark all as read
        </button>
      </div>

      <section className='card'>
        <div className='toolbar'>
          <div className='tabs'>
            <button
              type='button'
              className={filter === '' ? 'tab active' : 'tab'}
              onClick={() => {
                setFilter('')
                setPage(1)
              }}
            >
              All
            </button>
            <button
              type='button'
              className={filter === 'unread' ? 'tab active' : 'tab'}
              onClick={() => {
                setFilter('unread')
                setPage(1)
              }}
            >
              Unread <span className='tab-count'>{unread}</span>
            </button>
          </div>
        </div>

        {loading && <p className='table-message'>Loading...</p>}
        {!loading && error && <p className='table-message error'>{error}</p>}
        {!loading && !error && items.length === 0 && <p className='table-message'>No notifications here.</p>}

        {!loading && !error && items.length > 0 && (
          <ul className='notif-list'>
            {items.map((item) => (
              <li key={item.id} className={item.read ? 'notif-item' : 'notif-item unread'}>
                <span className='notif-icon'>{icons[item.kind] || <Bell size={18} />}</span>
                <div className='notif-body'>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                  <small className='muted' title={formatDateTime(item.created_at)}>
                    {timeAgo(item.created_at)}
                  </small>
                </div>
                <div className='notif-actions'>
                  {item.link && (
                    <button className='btn btn-outline btn-sm' type='button' onClick={() => openNotification(item)}>
                      Open
                    </button>
                  )}
                  {!item.read && (
                    <button className='btn btn-ghost btn-sm' type='button' onClick={() => markAsRead(item)}>
                      <Check size={14} /> Mark as read
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pagination meta={meta} onChange={setPage} />
      </section>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default Notifications
