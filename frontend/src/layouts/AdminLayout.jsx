import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  GraduationCap,
  Building2,
  Layers,
  Sparkles,
  ClipboardList,
  FileText,
  Wallet,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  BookOpen,
  MessagesSquare,
} from 'lucide-react'
import { API_URL } from '../config'
import { LogoMark } from '../components/Logo'
import Avatar from '../components/Avatar'
import ThemeButton from '../components/ThemeButton'
import useMessageCount from '../components/useMessageCount'

// The links in the sidebar.
const links = [
  { to: '/admin', text: 'Overview', icon: <LayoutDashboard size={18} /> },
  { to: '/admin/members', text: 'Members', icon: <GraduationCap size={18} /> },
  { to: '/admin/companies', text: 'Companies', icon: <Building2 size={18} /> },
  { to: '/admin/categories', text: 'Categories', icon: <Layers size={18} /> },
  { to: '/admin/skills', text: 'Skills', icon: <Sparkles size={18} /> },
  { to: '/admin/tasks', text: 'Tasks', icon: <ClipboardList size={18} /> },
  { to: '/admin/applications', text: 'Applications', icon: <FileText size={18} /> },
  { to: '/admin/trainings', text: 'Trainings', icon: <BookOpen size={18} /> },
  { to: '/admin/payments', text: 'Payments', icon: <Wallet size={18} /> },
  { to: '/admin/messages', text: 'Messages', icon: <MessagesSquare size={18} /> },
  { to: '/admin/settings', text: 'Settings', icon: <Settings size={18} /> },
]

// The frame of every admin page: sidebar on the left, header on top, the page in the middle.
const AdminLayout = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [messageCount, setMessageCount] = useMessageCount()

  // The title of the page, from the link that matches the address.
  let title = 'Overview'
  for (const link of links) {
    if (link.to === location.pathname) title = link.text
  }

  // Before showing the page, ask the API who is logged in.
  useEffect(() => {
    document.body.className = 'page-admin'
    const token = localStorage.getItem('token')
    if (!token) {
      navigate('/admin/login')
      return
    }

    const checkUser = async () => {
      try {
        const result = await axios.get(API_URL + '/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        })
        const me = result.data.data
        if (me.role !== 'admin') {
          navigate('/login')
          return
        }
        localStorage.setItem('currency', me.currency || 'JOD')
        localStorage.setItem('user', JSON.stringify(me))
        setUser(me)
      } catch (err) {
        // The token expired or the account was suspended.
        localStorage.removeItem('token')
        navigate('/admin/login')
      }
    }
    checkUser()
  }, [])

  // Close the mobile menu when the page changes.
  useEffect(() => {
    setMenuOpen(false)
    document.title = title + ' · TaskBridge Admin'
  }, [location.pathname])

  const logout = async () => {
    const token = localStorage.getItem('token')
    try {
      await axios.post(API_URL + '/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } })
    } catch (err) {
      // nothing to do, we sign out anyway
    }
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/admin/login')
  }

  // Wait until we know who the user is.
  if (!user) return null

  return (
    <div className={menuOpen ? 'admin-shell sidebar-open' : 'admin-shell'}>
      <aside className='sidebar'>
        <div className='sidebar-head'>
          <Link to='/admin' className='logo on-dark sidebar-logo'>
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
          <p className='nav-group'>Admin</p>
          <ul>
            {links.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} end className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
                  {link.icon}
                  <span>{link.text}</span>
                  {link.to === '/admin/messages' && messageCount > 0 && <span className='nav-count'>{messageCount}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className='sidebar-foot'>
          <Link to='/admin/settings' className='sidebar-profile'>
            <Avatar name={user.full_name} url={user.avatar_url} size='sm' />
            <span className='profile-text'>
              <strong>{user.full_name}</strong>
              <small>Administrator</small>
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
            <a href='/' target='_blank' className='btn btn-outline btn-sm'>
              <ExternalLink size={16} /> View website
            </a>
          </div>
        </header>

        <main className='admin-content'>
          <Outlet context={{ setMessageCount }} />
        </main>
      </div>
    </div>
  )
}

export default AdminLayout
