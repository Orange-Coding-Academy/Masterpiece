import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { FileText, LayoutDashboard, ListChecks, LogOut, Menu, MessagesSquare, Search, Sparkles, UserRound, X } from 'lucide-react'
import { API_URL } from '../config'
import { LogoMark } from '../components/Logo'
import Avatar from '../components/Avatar'
import NotificationBell from '../components/NotificationBell'
import ThemeButton from '../components/ThemeButton'
import useMessageCount from '../components/useMessageCount'

// The sidebar, in the same order a student uses the site:
// find a task -> apply -> do the work -> build the portfolio.
const groups = [
  {
    title: 'Home',
    links: [{ to: '/member', text: 'Dashboard', icon: <LayoutDashboard size={18} /> }],
  },
  {
    title: 'Get work',
    links: [
      { to: '/member/find', text: 'Find tasks', icon: <Search size={18} /> },
      { to: '/member/applications', text: 'My applications', icon: <FileText size={18} /> },
    ],
  },
  {
    title: 'Do the work',
    links: [{ to: '/member/tasks', text: 'My tasks', icon: <ListChecks size={18} /> }],
  },
  {
    title: 'Me',
    links: [
      { to: '/member/portfolio', text: 'My portfolio', icon: <Sparkles size={18} /> },
      { to: '/member/messages', text: 'Messages', icon: <MessagesSquare size={18} /> },
      { to: '/member/profile', text: 'Profile & payments', icon: <UserRound size={18} /> },
    ],
  },
]

const links = groups.flatMap((group) => group.links)

// The frame of every student page.
const MemberLayout = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [messageCount, setMessageCount] = useMessageCount()

  let title = 'Dashboard'
  for (const link of links) {
    if (link.to !== '/member' && location.pathname.startsWith(link.to)) title = link.text
  }
  if (location.pathname.startsWith('/member/apply')) title = 'Apply for a task'
  if (location.pathname.startsWith('/member/trainings/apply')) title = 'Apply for a training'
  if (location.pathname.startsWith('/member/notifications')) title = 'Notifications'

  // Who is logged in? It must be a student.
  const loadUser = async () => {
    const token = localStorage.getItem('token')
    try {
      const result = await axios.get(API_URL + '/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      const me = result.data.data
      if (me.role !== 'member') {
        navigate('/login')
        return
      }
      localStorage.setItem('currency', me.currency || 'JOD')
      localStorage.setItem('user', JSON.stringify(me))
      setUser(me)
    } catch (err) {
      localStorage.removeItem('token')
      navigate('/login?next=' + location.pathname)
    }
  }

  const loadUnreadCount = async () => {
    const token = localStorage.getItem('token')
    try {
      const result = await axios.get(API_URL + '/notifications/unread-count', { headers: { Authorization: `Bearer ${token}` } })
      setUnreadCount(result.data.data.unread_count)
    } catch (err) {
      console.log(err)
    }
  }

  useEffect(() => {
    document.body.className = 'page-admin page-member'
    if (!localStorage.getItem('token')) {
      navigate('/login?next=' + location.pathname)
      return
    }
    loadUser()
    loadUnreadCount()
    const timer = setInterval(loadUnreadCount, 60000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
    document.title = title + ' · TaskBridge'
    window.scrollTo(0, 0)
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
          <Link to='/member' className='logo on-dark sidebar-logo'>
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
          {groups.map((group) => (
            <div key={group.title}>
              <p className='nav-group'>{group.title}</p>
              <ul>
                {group.links.map((link) => (
                  <li key={link.to}>
                    <NavLink
                      to={link.to}
                      end={link.to === '/member'}
                      className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
                    >
                      {link.icon}
                      <span className='nav-text'>{link.text}</span>
                      {link.to === '/member/messages' && messageCount > 0 && <span className='nav-count'>{messageCount}</span>}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className='sidebar-foot'>
          <Link to='/member/profile' className='sidebar-profile'>
            <Avatar name={user.full_name} url={user.avatar_url} size='sm' />
            <span className='profile-text'>
              <strong>{user.full_name}</strong>
              <small>{user.university || 'Student'}</small>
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
            <NotificationBell unreadCount={unreadCount} setUnreadCount={setUnreadCount} allLink='/member/notifications' />
          </div>
        </header>

        <main className='admin-content'>
          <Outlet context={{ setUnreadCount, setMessageCount, loadUser, user }} />
        </main>
      </div>
    </div>
  )
}

export default MemberLayout
