import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlarmClock,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  FileText,
  Hourglass,
  ListChecks,
  Search,
  Send,
  Sparkles,
  Wallet,
  Wrench,
} from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage } from '../../utils'
import Countdown, { deadlineState } from '../../components/Countdown'

const MemberDashboard = () => {
  const token = localStorage.getItem('token')
  const [searchParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const getDashboard = async () => {
      try {
        const result = await axios.get(API_URL + '/member/dashboard', { headers: { Authorization: `Bearer ${token}` } })
        setData(result.data.data)
      } catch (err) {
        setError(getErrorMessage(err))
      }
    }
    getDashboard()
  }, [])

  if (error) return <div className='form-alert'>{error}</div>
  if (!data) return <p className='muted'>Loading your dashboard...</p>

  const tasks = data.tasks
  const applications = data.applications
  const next = data.next_deadline
  const portfolio = data.portfolio

  // "What to do now": one clear next step for the student.
  let nextStep = {
    icon: <Search size={22} />,
    title: 'Find your first task',
    text: 'Look at the open tasks and apply for one that fits your skills.',
    link: '/member/find',
    button: 'Find tasks',
  }
  if (data.changes_task) {
    nextStep = {
      tone: 'danger',
      icon: <Wrench size={22} />,
      title: 'Fix your work: ' + data.changes_task.title,
      text: 'The company asked for some changes. Read their notes, fix your work and send it again.',
      link: '/member/tasks/' + data.changes_task.id,
      button: 'Open the task',
    }
  } else if (next) {
    nextStep = {
      tone: 'purple',
      icon: <Send size={22} />,
      title: 'Work on: ' + next.title,
      text: 'When you finish, open the task and press "Send work" before the deadline.',
      link: '/member/tasks/' + next.id,
      button: 'Open the task',
    }
  } else if (!data.student.payout_connected && (tasks.total > 0 || applications.accepted > 0)) {
    nextStep = {
      icon: <Wallet size={22} />,
      title: 'Connect your Stripe account',
      text: 'We send the money of your tasks to Stripe. It takes 2 minutes.',
      link: '/member/profile#payout',
      button: 'Connect Stripe',
    }
  } else if (tasks.under_review > 0) {
    nextStep = {
      icon: <Clock3 size={22} />,
      title: 'The company is checking your work',
      text: 'You will get a notification when they answer. Meanwhile, you can apply for more tasks.',
      link: '/member/find',
      button: 'Find more tasks',
    }
  } else if (applications.pending > 0) {
    nextStep = {
      icon: <Hourglass size={22} />,
      title: 'Wait for the companies to answer',
      text: 'You have ' + applications.pending + ' pending application(s). Applying for more tasks gives you more chances.',
      link: '/member/find',
      button: 'Find more tasks',
    }
  }

  // The path of every task, with the student's numbers on each step.
  const journey = [
    {
      icon: <Search size={18} />,
      title: 'Apply',
      text: 'Pick a task and apply',
      count: applications.total,
      link: '/member/find',
    },
    {
      icon: <BadgeCheck size={18} />,
      title: 'Get accepted',
      text: 'The company chooses you',
      count: applications.accepted,
      link: '/member/applications',
    },
    {
      icon: <Send size={18} />,
      title: 'Do & send',
      text: 'Work and send before the deadline',
      count: tasks.in_progress + tasks.changes_requested,
      link: '/member/tasks',
    },
    {
      icon: <Clock3 size={18} />,
      title: 'Review',
      text: 'The company checks your work',
      count: tasks.under_review,
      link: '/member/tasks',
    },
    {
      icon: <Wallet size={18} />,
      title: 'Get paid',
      text: 'Money goes to your Stripe',
      count: tasks.finished,
      link: '/member/profile#payments',
    },
  ]

  const hour = new Date().getHours()
  let greeting = 'Good evening'
  if (hour < 12) greeting = 'Good morning'
  else if (hour < 18) greeting = 'Good afternoon'

  return (
    <div className='member-dash'>
      {searchParams.get('welcome') && (
        <div className='notice-bar success'>
          <BadgeCheck size={18} />
          <span>
            <strong>Welcome to TaskBridge!</strong> Find a task you like and send your first application.
          </span>
        </div>
      )}

      {!data.student.payout_connected && (
        <div className='notice-bar'>
          <Wallet size={18} />
          <span>
            <strong>Connect your Stripe account</strong> so TaskBridge can send you the money of your tasks.
          </span>
          <Link className='btn btn-dark btn-sm' to='/member/profile#payout'>
            Connect now
          </Link>
        </div>
      )}

      <section className='welcome member-welcome'>
        <div>
          <h2>
            {greeting}, {data.student.first_name || data.student.name}.
          </h2>
          <p>Here is your work at a glance.</p>
        </div>
        <Link className='btn btn-primary' to='/member/find'>
          Find new tasks <ArrowRight size={16} />
        </Link>
      </section>

      {/* One clear next step */}
      <section className={'next-step ' + (nextStep.tone || '')}>
        <span className='next-step-icon'>{nextStep.icon}</span>
        <div>
          <p className='next-step-label'>What to do now</p>
          <h3>{nextStep.title}</h3>
          <p>{nextStep.text}</p>
        </div>
        <Link className='btn btn-dark' to={nextStep.link}>
          {nextStep.button} <ArrowRight size={16} />
        </Link>
      </section>

      {/* How every task works */}
      <section className='card'>
        <div className='card-head'>
          <div>
            <h2>How it works</h2>
            <p>Every task goes through these 5 steps. The numbers are yours.</p>
          </div>
        </div>
        <div className='card-body'>
          <ol className='journey'>
            {journey.map((step, index) => (
              <li key={step.title}>
                <Link to={step.link} className={step.count > 0 ? 'journey-step has' : 'journey-step'}>
                  <span className='journey-num'>{index + 1}</span>
                  <span className='journey-icon'>{step.icon}</span>
                  <strong>{step.title}</strong>
                  <small>{step.text}</small>
                  <span className='journey-count'>{step.count}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className='md-top'>
        {/* Next deadline: the special card */}
        <section className={next ? 'deadline-card ' + deadlineState(next.ends_at) : 'deadline-card empty'}>
          <p className='deadline-label'>
            <AlarmClock size={16} /> Next deadline
          </p>
          {next ? (
            <>
              <h3>{next.title}</h3>
              <p className='deadline-company'>
                {next.company_name} · due {formatDate(next.deadline)}
              </p>
              <div className='deadline-timer'>
                <Countdown endsAt={next.ends_at} />
              </div>
              {next.status === 'changes_requested' && <span className='badge danger'>Changes requested</span>}
              <Link className='deadline-link' to={'/member/tasks/' + next.id}>
                Open the task <ArrowRight size={14} />
              </Link>
            </>
          ) : (
            <>
              <h3>No deadlines right now</h3>
              <p className='deadline-company'>When a company accepts you for a task, its deadline shows here.</p>
            </>
          )}
        </section>

        {/* Money */}
        <section className='money-card'>
          <p className='money-label'>Total earned</p>
          <p className='money-value'>{formatMoney(data.money.total_earned)}</p>
          <div className='money-rows'>
            <div>
              <span>
                <Hourglass size={14} /> Waiting for admin approval
              </span>
              <strong>{formatMoney(data.money.waiting_admin)}</strong>
            </div>
            <div>
              <span>
                <Clock3 size={14} /> Work under review
              </span>
              <strong>{formatMoney(data.money.under_review)}</strong>
            </div>
          </div>
          <Link className='money-link' to='/member/profile#payments'>
            See my payments <ArrowRight size={14} />
          </Link>
        </section>
      </div>

      <section className='kpi-grid'>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Active tasks</p>
              <p className='kpi-value'>{tasks.active}</p>
            </div>
            <span className='kpi-icon'>
              <ListChecks size={20} />
            </span>
          </div>
          <p className='kpi-sub'>
            {tasks.in_progress} in progress · {tasks.under_review} under review
          </p>
          {tasks.changes_requested > 0 && <span className='badge danger mt-8'>{tasks.changes_requested} need changes</span>}
        </article>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Completion</p>
              <p className='kpi-value'>{tasks.completion_rate}%</p>
            </div>
            <span className='kpi-icon'>
              <CheckCircle2 size={20} />
            </span>
          </div>
          <div className='progress'>
            <span style={{ width: tasks.completion_rate + '%' }}></span>
          </div>
          <p className='kpi-sub'>
            {tasks.finished} finished of {tasks.total} tasks you got
          </p>
        </article>
        <article className='card kpi app-kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Applications</p>
              <p className='kpi-value'>{applications.total}</p>
            </div>
            <span className='kpi-icon'>
              <FileText size={20} />
            </span>
          </div>
          <div className='app-status-row'>
            <span className='badge warning'>{applications.pending} pending</span>
            <span className='badge success'>{applications.accepted} accepted</span>
            <span className='badge danger'>{applications.rejected} rejected</span>
          </div>
        </article>
      </section>

      {/* AI matches */}
      <section className='card'>
        <div className='card-head'>
          <div>
            <h2>
              <Sparkles size={18} /> Tasks that match you
            </h2>
            <p>Picked for you from your skills and your portfolio.</p>
          </div>
          <Link className='btn btn-outline btn-sm' to='/member/find'>
            All tasks
          </Link>
        </div>
        <div className='card-body'>
          {data.recommendations.length === 0 && <p className='muted'>There are no new open tasks right now. Check again soon.</p>}
          <div className='match-grid'>
            {data.recommendations.map((task) => (
              <article className='match-card' key={task.id}>
                <div className='match-top'>
                  <span className='match-score' style={{ '--score': task.match }}>
                    <strong>{task.match}%</strong>
                  </span>
                  <div>
                    <strong className='match-title'>{task.title}</strong>
                    <small className='muted'>
                      {task.company_name} · {formatMoney(task.budget)}
                    </small>
                  </div>
                </div>
                <p className='match-reason'>{task.reason}</p>
                <div className='chip-list'>
                  {task.skills.slice(0, 4).map((skill) => (
                    <span className='chip' key={skill}>
                      {skill}
                    </span>
                  ))}
                </div>
                <div className='match-actions'>
                  <Link className='btn btn-outline btn-sm' to={'/member/find/' + task.slug}>
                    View
                  </Link>
                  <Link className='btn btn-primary btn-sm' to={'/member/apply/' + task.id}>
                    Apply
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Portfolio preview */}
      <section className='card portfolio-preview'>
        <div className='card-head'>
          <div>
            <h2>My portfolio</h2>
            <p>Updated by the AI every time you complete a task.</p>
          </div>
          <Link className='btn btn-dark btn-sm' to='/member/portfolio'>
            Open portfolio
          </Link>
        </div>
        <div className='card-body'>
          <p className='pp-headline'>{portfolio.headline || 'Student on TaskBridge'}</p>
          <div className='pp-numbers'>
            <div>
              <strong>{portfolio.projects.length}</strong>
              <span>projects</span>
            </div>
            <div>
              <strong>{portfolio.skills.length}</strong>
              <span>skills</span>
            </div>
          </div>
          <div className='chip-list'>
            {portfolio.skills.slice(0, 10).map((skill) => (
              <span className='chip purple' key={skill}>
                {skill}
              </span>
            ))}
          </div>
          {portfolio.projects[0] && (
            <p className='muted mt-16'>
              Latest project: <strong>{portfolio.projects[0].title}</strong>
            </p>
          )}
        </div>
      </section>
    </div>
  )
}

export default MemberDashboard
