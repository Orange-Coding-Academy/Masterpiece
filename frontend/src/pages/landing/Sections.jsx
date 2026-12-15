import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BadgePercent,
  Banknote,
  Briefcase,
  Building,
  Building2,
  FolderCheck,
  FolderOpen,
  GraduationCap,
  HeartHandshake,
  Layers,
  PiggyBank,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'

/* Static sections of the landing page. */

export function Problem() {
  return (
    <section className='section section-light' id='problem'>
      <div className='container'>
        <div className='section-head reveal'>
          <p className='section-kicker'>The problem</p>
          <h2>The experience gap is real.</h2>
          <p>
            Companies hire people with experience. Graduates need a job to get experience. Talented people get stuck in between.
          </p>
        </div>
        <div className='gap-loop reveal'>
          <div className='loop-node'>
            <span className='loop-num'>1</span>
            <h3>You apply</h3>
            <p>Dozens of applications for entry-level roles.</p>
          </div>
          <ArrowRight className='loop-arrow' />
          <div className='loop-node'>
            <span className='loop-num'>2</span>
            <h3>“Experience required”</h3>
            <p>Even junior roles ask for previous work.</p>
          </div>
          <ArrowRight className='loop-arrow' />
          <div className='loop-node'>
            <span className='loop-num'>3</span>
            <h3>No experience</h3>
            <p>Without a first job there is nothing to show.</p>
          </div>
          <RotateCcw className='loop-arrow back' />
        </div>
        <div className='problem-grid'>
          <article className='problem-card reveal'>
            <GraduationCap />
            <h3>Skills without proof</h3>
            <p>University projects rarely convince employers who want to see real client work.</p>
          </article>
          <article className='problem-card reveal'>
            <Wallet />
            <h3>Financial pressure</h3>
            <p>Students need income that fits around lectures, exams and family life.</p>
          </article>
          <article className='problem-card reveal'>
            <Building />
            <h3>Companies miss out</h3>
            <p>Businesses have small tasks waiting, but full-time hiring is slow and expensive.</p>
          </article>
        </div>
      </div>
    </section>
  )
}

export function About() {
  return (
    <section className='section section-dark' id='about'>
      <div className='container solution'>
        <div className='solution-copy reveal'>
          <p className='section-kicker lime'>The TaskBridge solution</p>
          <h2>A bridge with two strong ends.</h2>
          <p>
            Companies publish small, paid professional tasks. Students and recent graduates apply, deliver the work, get paid and
            build a verified track record. TaskBridge keeps both sides safe: companies are reviewed by our team, payments are
            handled by the platform, and a transparent commission is deducted only when a task is completed and paid.
          </p>
          <ul className='tick-list'>
            <li>
              <ShieldCheck /> Every company is reviewed before it can publish
            </li>
            <li>
              <BadgePercent /> Clear commission, shown before companies sign up
            </li>
            <li>
              <FolderCheck /> Completed tasks become portfolio projects
            </li>
          </ul>
        </div>
        <div className='solution-visual reveal' aria-hidden='true'>
          <div className='side company-side'>
            <span className='side-icon'>
              <Building2 />
            </span>
            <strong>Companies</strong>
            <span>Publish tasks</span>
            <span>Choose talent</span>
            <span>Pay on completion</span>
          </div>
          <div className='bridge-core'>
            <svg viewBox='0 0 240 120' className='mini-bridge'>
              <path
                d='M10 92 C70 20 170 20 230 92'
                fill='none'
                stroke='#D7FF64'
                strokeWidth='3'
                strokeLinecap='round'
                className='draw'
              />
              <path d='M4 94 H236' stroke='#D9CCFF' strokeWidth='3' strokeLinecap='round' />
              <path
                d='M50 58 V94 M90 41 V94 M120 37 V94 M150 41 V94 M190 58 V94'
                stroke='#8B5CF6'
                strokeWidth='2'
                strokeLinecap='round'
              />
            </svg>
            <span className='core-label'>TaskBridge</span>
          </div>
          <div className='side student-side'>
            <span className='side-icon'>
              <GraduationCap />
            </span>
            <strong>Students</strong>
            <span>Apply</span>
            <span>Deliver work</span>
            <span>Earn &amp; grow</span>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Students() {
  return (
    <section className='section section-light' id='students'>
      <div className='container benefits'>
        <div className='benefits-head reveal'>
          <p className='section-kicker'>Benefits for students</p>
          <h2>Leave university with more than a degree.</h2>
          <p>TaskBridge is built for students and recent graduates who want to prove what they can do.</p>
          <Link className='btn btn-primary btn-lg mt-24' to='/register/student'>
            Start Your Journey <ArrowRight />
          </Link>
        </div>
        <div className='benefit-grid'>
          <article className='benefit reveal'>
            <span className='benefit-icon lime'>
              <Briefcase />
            </span>
            <h3>Real experience</h3>
            <p>Work on genuine business problems and learn how professional teams operate.</p>
          </article>
          <article className='benefit reveal'>
            <span className='benefit-icon'>
              <Banknote />
            </span>
            <h3>Income that fits your schedule</h3>
            <p>Choose tasks around your lectures and exams and get paid for completed work.</p>
          </article>
          <article className='benefit reveal'>
            <span className='benefit-icon'>
              <FolderOpen />
            </span>
            <h3>A portfolio that speaks</h3>
            <p>Every completed task becomes a project you can show to future employers.</p>
          </article>
          <article className='benefit reveal'>
            <span className='benefit-icon lime'>
              <TrendingUp />
            </span>
            <h3>Professional growth</h3>
            <p>Receive feedback from companies and grow your skills task by task.</p>
          </article>
        </div>
      </div>
    </section>
  )
}

export function Companies() {
  return (
    <section className='section section-dark' id='companies'>
      <div className='container benefits reverse'>
        <div className='benefits-head reveal'>
          <p className='section-kicker lime'>Benefits for companies</p>
          <h2>Fresh talent for focused work.</h2>
          <p>Get small projects done by motivated emerging talent, without long hiring processes.</p>
          <Link className='btn btn-primary btn-lg mt-24' to='/register/company'>
            Find Talent <ArrowRight />
          </Link>
        </div>
        <div className='benefit-grid'>
          <article className='benefit dark reveal'>
            <span className='benefit-icon'>
              <Users />
            </span>
            <h3>Access emerging talent</h3>
            <p>Reach students and graduates with up-to-date skills and fresh ideas.</p>
          </article>
          <article className='benefit dark reveal'>
            <span className='benefit-icon lime'>
              <Layers />
            </span>
            <h3>Flexible, task-based work</h3>
            <p>Publish exactly what you need, when you need it, one task at a time.</p>
          </article>
          <article className='benefit dark reveal'>
            <span className='benefit-icon'>
              <PiggyBank />
            </span>
            <h3>Affordable solutions</h3>
            <p>Set your own budget and pay only when the work is completed.</p>
          </article>
          <article className='benefit dark reveal'>
            <span className='benefit-icon lime'>
              <HeartHandshake />
            </span>
            <h3>Real impact</h3>
            <p>Help young people take their first professional step in your community.</p>
          </article>
        </div>
      </div>
    </section>
  )
}

export function FinalCta() {
  return (
    <section className='final-cta'>
      <div className='container'>
        <div className='final-cta-inner reveal'>
          <svg className='final-arc' viewBox='0 0 1200 300' preserveAspectRatio='none' aria-hidden='true'>
            <path d='M0 300 C300 40 900 40 1200 300' fill='none' stroke='rgba(6,12,32,.18)' strokeWidth='2' />
            <path d='M0 300 C300 80 900 80 1200 300' fill='none' stroke='rgba(6,12,32,.1)' strokeWidth='2' />
          </svg>
          <h2>
            The bridge is ready.
            <br />
            Take the first step.
          </h2>
          <p>Join TaskBridge today as a student looking for opportunity, or as a company looking for talent.</p>
          <div className='final-ctas'>
            <Link className='btn btn-dark btn-lg' to='/register/student'>
              <GraduationCap /> I'm a student
            </Link>
            <Link className='btn btn-outline btn-lg cta-outline' to='/register/company'>
              <Building2 /> I'm a company
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
