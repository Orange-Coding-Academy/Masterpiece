import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Logo from '../components/Logo'
import ThemeButton from '../components/ThemeButton'

// The bridge drawing on the left side of the login and register pages.
const cards = [
  { className: 'op-card c1', category: 'UI/UX Design', title: 'Design an onboarding flow', budget: 'JOD 150' },
  { className: 'op-card c2', category: 'Data Analysis', title: 'Build a sales dashboard', budget: 'JOD 120' },
  { className: 'op-card c3', category: 'Web Development', title: 'Develop a Laravel API', budget: 'JOD 260' },
]
const bridgeParts = [121, 167.5, 214, 260.5, 307, 353.5]

// Two columns: the picture on the left and the form (children) on the right.
const AuthShell = ({ kicker, title, text, width, children }) => {
  useEffect(() => {
    document.body.className = 'page-auth'
  }, [])

  return (
    <div className='auth-shell'>
      <aside className='auth-visual'>
        <div className='auth-visual-top'>
          <Logo />
        </div>
        <div className='auth-visual-copy'>
          <p className='auth-kicker'>{kicker}</p>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <div className='auth-bridge'>
          <svg viewBox='0 0 520 220' className='auth-bridge-svg'>
            <defs>
              <radialGradient id='authGlow'>
                <stop offset='0' stopColor='#D7FF64' stopOpacity='.55' />
                <stop offset='1' stopColor='#D7FF64' stopOpacity='0' />
              </radialGradient>
            </defs>
            <circle cx='430' cy='120' r='120' fill='url(#authGlow)' className='auth-glow' />
            <path d='M0 160 H120 L130 220 H0 Z' fill='#1B2032' />
            <path d='M400 160 H520 V220 H392 Z' fill='#1B2032' />
            <line x1='120' y1='160' x2='120' y2='70' stroke='#D9CCFF' strokeWidth='3' strokeLinecap='round' />
            <line x1='400' y1='160' x2='400' y2='70' stroke='#D9CCFF' strokeWidth='3' strokeLinecap='round' />
            <path className='auth-cable' d='M120 76 Q260 170 400 76' fill='none' stroke='#8B5CF6' strokeWidth='2.5' />
            {bridgeParts.map((x, i) => (
              <rect
                key={x}
                className='auth-seg'
                style={{ '--i': i }}
                x={x}
                y='156'
                width='44.5'
                height='7'
                rx='2'
                fill='#D7FF64'
              />
            ))}
            <circle cx='120' cy='70' r='4' fill='#D7FF64' />
            <circle cx='400' cy='70' r='4' fill='#D7FF64' />
          </svg>
          {cards.map((card) => (
            <div className={card.className} key={card.title}>
              <span className='op-cat'>{card.category}</span>
              <strong>{card.title}</strong>
              <span className='op-budget'>{card.budget}</span>
            </div>
          ))}
        </div>
        <p className='auth-visual-foot'>Bridge the gap between talent and opportunity.</p>
      </aside>

      <main className='auth-main'>
        <div className='auth-main-top'>
          <Logo className='logo auth-mobile-logo' light />
          <ThemeButton />
          <Link to='/' className='back-link'>
            <ArrowLeft size={16} /> Back to Home
          </Link>
        </div>
        <div className={width ? 'auth-content ' + width : 'auth-content'}>{children}</div>
      </main>
    </div>
  )
}

export default AuthShell
