import { Link } from 'react-router-dom'

export function LogoMark({ light = false }) {
  return (
    <svg className='logo-mark' viewBox='0 0 32 32' aria-hidden='true'>
      <rect width='32' height='32' rx='9' fill={light ? '#060C20' : '#1B2032'} />
      {!light && <rect x='.5' y='.5' width='31' height='31' rx='8.5' fill='none' stroke='rgba(217,204,255,.18)' />}
      <path d='M6 21C11 11 21 11 26 21' fill='none' stroke='#D7FF64' strokeWidth='2.4' strokeLinecap='round' />
      <path d='M5 21.5H27' stroke='#D9CCFF' strokeWidth='2' strokeLinecap='round' />
      <path d='M11 15.6V21.5M16 13.6V21.5M21 15.6V21.5' stroke='#8B5CF6' strokeWidth='1.6' strokeLinecap='round' />
    </svg>
  )
}

export default function Logo({ to = '/', className = 'logo on-dark', light = false, label = 'TaskBridge home' }) {
  return (
    <Link to={to} className={className} aria-label={label}>
      <LogoMark light={light} />
      <span>
        Task<span className='accent'>Bridge</span>
      </span>
    </Link>
  )
}
