import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  ClipboardList,
  FileText,
  ClipboardCheck,
  Wallet,
  Bell,
  UserCog,
  LogOut,
  Menu,
  X,
  Hourglass,
  GraduationCap,
  MessagesSquare,
} from 'lucide-react'
import { API_URL } from '../config'
import { LogoMark } from '../components/Logo'
import Avatar from '../components/Avatar'
import NotificationBell from '../components/NotificationBell'
import ThemeButton from '../components/ThemeButton'
import useMessageCount from '../components/useMessageCount'

const links = [
  { to: '/company', text: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { to: '/company/tasks', text: 'My tasks', icon: <ClipboardList size={18} /> },
  { to: '/company/applications', text: 'Applications', icon: <FileText size={18} /> },
  { to: '/company/reviews', text: 'Task review', icon: <ClipboardCheck size={18} /> },
  { to: '/company/payments', text: 'Payments', icon: <Wallet size={18} /> },
  { to: '/company/trainings', text: 'Trainings', icon: <GraduationCap size={18} /> },
  { to: '/company/messages', text: 'Messages', icon: <MessagesSquare size={18} /> },

  { to: '/company/account', text: 'Account', icon: <UserCog size={18} /> },
]

// The frame of every company page.
const CompanyLayout = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [messageCount, setMessageCount] = useMessageCount()

  let title = 'Dashboard'
  for (const link of links) {
    if (location.pathname.startsWith(link.to) && link.to !== '/company') title = link.text
  }

  // Check who is logged in (it must be a company).
  const loadUser = async () => {
    const token = localStorage.getItem('token')
    try {
      const result = await axios.get(API_URL + '/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
      const me = result.data.data
      if (me.role !== 'company' || me.approval_status === 'rejected') {
        navigate('/account')
        return
      }
      localStorage.setItem('currency', me.currency || 'JOD')
      setUser(me)
    } catch (err) {
      localStorage.removeItem('token')
      navigate('/login')
    }
  }

  // The number on the bell.
  const loadUnreadCount = async () => {
    const token = localStorage.getItem('token')
    try {
      const result = await axios.get(API_URL + '/notifications/unread-count', {
        headers: { Authorization: `Bearer ${token}` },
      })
      setUnreadCount(result.data.data.unread_count)
    } catch (err) {
      console.log(err)
    }
  }

  useEffect(() => {
    document.body.className = 'page-admin page-company'
    if (!localStorage.getItem('token')) {
      navigate('/login')
      return
    }
    loadUser()
    loadUnreadCount()
    // Check for new notifications every minute.
    const timer = setInterval(loadUnreadCount, 60000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
    document.title = title + ' · TaskBridge'
  }, [location.pathname])

  const logout = async () => {
    const token = localStorage.getItem('token')
    try {
      await axios.post(API_URL + '/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } })
    } catch (err) {
      // we sign out anyway
    }
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  if (!user) return null

  return (
    <div className={menuOpen ? 'admin-shell sidebar-open' : 'admin-shell'}>
      <aside className='sidebar'>
        <div className='sidebar-head'>
          <Link to='/company' className='logo on-dark sidebar-logo'>
            <LogoMark />
            <span>
              Task<span className='accent'>Bridge</span>
            </span>
          </Link>
          <button className='sidebar-close' type='button' aria-label='Close menu' onClick={() => setMenuOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <nav className='sidebar-nav'>
          <p className='nav-group'>Company</p>
          <ul>
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.to === '/company'}
                  className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
                >
                  {link.icon}
                  <span>{link.text}</span>
                  {link.to === '/company/notifications' && unreadCount > 0 && <span className='nav-count'>{unreadCount}</span>}
                  {link.to === '/company/messages' && messageCount > 0 && <span className='nav-count'>{messageCount}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className='sidebar-foot'>
          <Link to='/company/account' className='sidebar-profile'>
            <Avatar name={user.company_name} url={user.logo_url} size='sm' square />
            <span className='profile-text'>
              <strong>{user.company_name}</strong>
              <small>{user.full_name}</small>
            </span>
          </Link>
          <button type='button' className='nav-item logout' onClick={logout}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
      <div className='sidebar-backdrop' onClick={() => setMenuOpen(false)}></div>

      <div className='admin-main'>
        <header className='admin-header'>
          <button className='icon-btn menu-btn' type='button' aria-label='Open menu' onClick={() => setMenuOpen(true)}>
            <Menu size={20} />
          </button>
          <div className='header-title'>
            <h1>{title}</h1>
          </div>
          <div className='header-actions'>
            <ThemeButton />
            <NotificationBell unreadCount={unreadCount} setUnreadCount={setUnreadCount} allLink='/company/notifications' />
          </div>
        </header>

        <main className='admin-content'>
          {user.approval_status === 'pending' && (
            <div className='notice-bar'>
              <Hourglass size={18} />
              <span>
                <strong>Your company is under review.</strong> You can look around, but you can publish tasks only after the
                TaskBridge team approves your account.
              </span>
            </div>
          )}
          {/* Pages can change the bell number and the company info with useOutletContext() */}
          <Outlet context={{ setUnreadCount, setMessageCount, loadUser }} />
        </main>
      </div>
    </div>
  )
}

export default CompanyLayout
