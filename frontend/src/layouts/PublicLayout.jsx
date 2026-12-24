import { useEffect } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import Logo from '../components/Logo'
import ThemeButton from '../components/ThemeButton'
import { homePageFor } from '../utils'

// The frame of the public pages: tasks, trainings and a public portfolio.
const PublicLayout = () => {
  const savedUser = localStorage.getItem('user')
  const user = localStorage.getItem('token') && savedUser ? JSON.parse(savedUser) : null

  useEffect(() => {
    document.body.className = 'page-public'
  }, [])

  return (
    <div className='public-shell'>
      <header className='public-nav'>
        <div className='public-nav-inner'>
          <Logo className='logo' light />
          <nav className='public-links'>
            <NavLink to='/' end>
              Home
            </NavLink>
            <NavLink to='/tasks'>Find tasks</NavLink>
            <NavLink to='/trainings'>Trainings</NavLink>
          </nav>
          <div className='public-actions'>
            <ThemeButton />
            {user ? (
              <Link className='btn btn-dark btn-sm' to={homePageFor(user)}>
                My account <ArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link className='btn btn-ghost btn-sm' to='/login'>
                  Login
                </Link>
                <Link className='btn btn-primary btn-sm' to='/register'>
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className='public-main'>
        <Outlet />
      </main>
      <footer className='public-foot'>
        © {new Date().getFullYear()} TaskBridge · Bridge the gap between talent and opportunity.
      </footer>
    </div>
  )
}

export default PublicLayout
