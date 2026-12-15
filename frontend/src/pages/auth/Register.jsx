import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import AuthShell from '../../layouts/AuthShell'

// The first step of registration: choose student or company.
const Register = () => {
  useEffect(() => {
    document.title = 'Create an account · TaskBridge'
  }, [])

  return (
    <AuthShell
      width='xwide'
      kicker='Get started'
      title='Two sides. One bridge.'
      text='Students gain experience and income. Companies get fresh talent for focused work.'
    >
      <div className='auth-head'>
        <p className='step-label'>Create your account</p>
        <h1>How will you use TaskBridge?</h1>
        <p>Choose the account type that fits you. You cannot switch later, so pick the side of the bridge you are on.</p>
      </div>
      <div className='role-grid'>
        <Link className='role-card student' to='/register/student'>
          <div className='role-illustration'>
            <svg viewBox='0 0 300 150'>
              <circle cx='230' cy='40' r='60' fill='#8B5CF6' opacity='.25' />
              <rect x='78' y='58' width='128' height='78' rx='8' fill='#1B2032' stroke='#D9CCFF' strokeOpacity='.3' />
              <rect x='88' y='67' width='108' height='58' rx='4' fill='#D7FF64' opacity='.9' />
              <rect x='98' y='77' width='54' height='6' rx='3' fill='#060C20' />
              <rect x='98' y='89' width='80' height='5' rx='2.5' fill='#060C20' opacity='.45' />
              <rect x='98' y='99' width='66' height='5' rx='2.5' fill='#060C20' opacity='.45' />
              <rect x='98' y='110' width='30' height='9' rx='4.5' fill='#060C20' />
              <path d='M60 136 H224 L214 144 H70 Z' fill='#D9CCFF' />
              <path d='M128 22 L160 10 L192 22 L160 34 Z' fill='#D7FF64' />
              <path d='M142 27 V36 Q160 43 178 36 V27' fill='#D7FF64' />
              <path d='M188 23 V40' stroke='#D9CCFF' strokeWidth='2' />
              <circle cx='188' cy='42' r='3' fill='#D9CCFF' />
              <rect x='214' y='78' width='70' height='30' rx='8' fill='#060C20' stroke='#D7FF64' strokeOpacity='.5' />
              <circle cx='228' cy='93' r='6' fill='#D7FF64' />
              <rect x='240' y='88' width='34' height='4' rx='2' fill='#D9CCFF' />
              <rect x='240' y='96' width='22' height='4' rx='2' fill='#858BA0' />
            </svg>
          </div>
          <h2>Student / Recent Graduate</h2>
          <p>Find paid tasks, gain real experience and build a professional portfolio.</p>
          <ul>
            <li>
              <Check size={16} /> Free account, ready instantly
            </li>
            <li>
              <Check size={16} /> Apply to tasks that match your skills
            </li>
            <li>
              <Check size={16} /> Get paid for completed work
            </li>
          </ul>
          <span className='role-cta'>
            Join as a student <ArrowRight size={16} />
          </span>
        </Link>
        <Link className='role-card company' to='/register/company'>
          <div className='role-illustration'>
            <svg viewBox='0 0 300 150'>
              <rect x='40' y='58' width='44' height='80' rx='3' fill='#060C20' />
              <rect x='90' y='30' width='56' height='108' rx='3' fill='#1B2032' />
              <rect x='152' y='70' width='40' height='68' rx='3' fill='#060C20' />
              <rect x='98' y='40' width='8' height='10' rx='1.5' fill='#D7FF64' opacity='.9' />
              <rect x='113' y='40' width='8' height='10' rx='1.5' fill='#D9CCFF' opacity='.9' />
              <rect x='128' y='40' width='8' height='10' rx='1.5' fill='#D9CCFF' opacity='.9' />
              <rect x='98' y='58' width='8' height='10' rx='1.5' fill='#D9CCFF' opacity='.9' />
              <rect x='113' y='58' width='8' height='10' rx='1.5' fill='#D9CCFF' opacity='.9' />
              <rect x='128' y='58' width='8' height='10' rx='1.5' fill='#D7FF64' opacity='.9' />
              <rect x='98' y='76' width='8' height='10' rx='1.5' fill='#D9CCFF' opacity='.9' />
              <rect x='113' y='76' width='8' height='10' rx='1.5' fill='#D7FF64' opacity='.9' />
              <rect x='128' y='76' width='8' height='10' rx='1.5' fill='#D9CCFF' opacity='.9' />
              <rect x='98' y='94' width='8' height='10' rx='1.5' fill='#D7FF64' opacity='.9' />
              <rect x='113' y='94' width='8' height='10' rx='1.5' fill='#D9CCFF' opacity='.9' />
              <rect x='128' y='94' width='8' height='10' rx='1.5' fill='#D9CCFF' opacity='.9' />
              <rect x='98' y='112' width='8' height='10' rx='1.5' fill='#D9CCFF' opacity='.9' />
              <rect x='113' y='112' width='8' height='10' rx='1.5' fill='#D9CCFF' opacity='.9' />
              <rect x='128' y='112' width='8' height='10' rx='1.5' fill='#D7FF64' opacity='.9' />
              <rect x='50' y='70' width='24' height='8' rx='1.5' fill='#8B5CF6' />
              <rect x='50' y='90' width='24' height='8' rx='1.5' fill='#8B5CF6' />
              <rect x='50' y='110' width='24' height='8' rx='1.5' fill='#8B5CF6' />
              <path d='M20 138 H280' stroke='#060C20' strokeWidth='3' strokeLinecap='round' />
              <rect x='206' y='84' width='64' height='46' rx='7' fill='#8B5CF6' />
              <path d='M224 84 V76 Q224 70 230 70 H246 Q252 70 252 76 V84' fill='none' stroke='#060C20' strokeWidth='4' />
              <path d='M206 102 H270' stroke='#060C20' strokeWidth='3' />
              <rect x='232' y='97' width='12' height='10' rx='2' fill='#D7FF64' />
            </svg>
          </div>
          <h2>Company</h2>
          <p>Publish small paid tasks and work with motivated emerging talent.</p>
          <ul>
            <li>
              <Check size={16} /> Reviewed and approved by our team
            </li>
            <li>
              <Check size={16} /> Set your own budget per task
            </li>
            <li>
              <Check size={16} /> Pay only for completed work
            </li>
          </ul>
          <span className='role-cta'>
            Register a company <ArrowRight size={16} />
          </span>
        </Link>
      </div>
      <p className='auth-foot'>
        Already have an account? <Link to='/login'>Login</Link>
      </p>
    </AuthShell>
  )
}

export default Register
