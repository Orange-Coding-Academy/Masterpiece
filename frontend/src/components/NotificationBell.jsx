import axios from 'axios'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { API_URL } from '../config'
import { timeAgo } from '../utils'

// The bell in the header. The red number = notifications that are not read yet.
const NotificationBell = ({ unreadCount, setUnreadCount, allLink }) => {
  const navigate = useNavigate()
  const token = localStorage.getItem('token')
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])

  // Open or close the list. When it opens, load the latest 5 notifications.
  const toggle = async () => {
    if (open) {
      setOpen(false)
      return
    }
    setOpen(true)
    try {
      const result = await axios.get(API_URL + '/notifications', {
        headers: { Authorization: `Bearer ${token}` },
        params: { per_page: 5 },
      })
      setItems(result.data.data.items)
    } catch (err) {
      setItems([])
    }
  }

  // Mark the notification as read, then open its page.
  const openNotification = async (item) => {
    if (!item.read) {
      try {
        const result = await axios.patch(
          API_URL + '/notifications/' + item.id + '/read',
          {},
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        )
        setUnreadCount(result.data.data.unread_count)
      } catch (err) {
        console.log(err)
      }
    }
    setOpen(false)
    if (item.link) navigate(item.link)
  }

  return (
    <div className='bell'>
      <button className='icon-btn bell-btn' type='button' aria-label='Notifications' onClick={toggle}>
        <Bell size={20} />
        {unreadCount > 0 && <span className='bell-count'>{unreadCount}</span>}
      </button>

      {open && (
        <div className='bell-menu'>
          <div className='bell-head'>
            <strong>Notifications</strong>
            <span className='muted'>{unreadCount} unread</span>
          </div>

          {items.length === 0 && <p className='bell-empty'>You have no notifications yet.</p>}

          {items.map((item) => (
            <button
              key={item.id}
              type='button'
              className={item.read ? 'bell-item' : 'bell-item unread'}
              onClick={() => openNotification(item)}
            >
              <span className='bell-dot'></span>
              <span>
                <strong>{item.title}</strong>
                <span className='bell-text'>{item.message}</span>
                <small className='muted'>{timeAgo(item.created_at)}</small>
              </span>
            </button>
          ))}

          <Link to={allLink} className='bell-all' onClick={() => setOpen(false)}>
            View all notifications
          </Link>
        </div>
      )}
    </div>
  )
}

export default NotificationBell
