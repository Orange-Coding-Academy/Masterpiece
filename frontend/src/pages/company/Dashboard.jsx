import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, Doughnut } from 'react-chartjs-2'
import {
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  DoorOpen,
  FileText,
  Hourglass,
  Loader,
  Plus,
  UserCheck,
  Wallet,
} from 'lucide-react'
import { API_URL } from '../../config'
import { formatMoney, getErrorMessage, todayDate } from '../../utils'
import { chartAxes, colors } from '../../components/chartSetup'
import Avatar from '../../components/Avatar'
import DateFilter from '../../components/DateFilter'

// The color of each task status in the circle chart.
const statusColors = {
  open: '#8B5CF6',
  in_progress: '#D9CCFF',
  submitted: '#F59E0B',
  changes_requested: '#FB923C',
  awaiting_admin_approval: '#38BDF8',
  completed: '#8DB51C',
  draft: '#C4C8D4',
  cancelled: '#EF4444',
}

const CompanyDashboard = () => {
  const token = localStorage.getItem('token')
  const [from, setFrom] = useState(todayDate(-29))
  const [to, setTo] = useState(todayDate())
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  // Load the reports again every time the dates change.
  useEffect(() => {
    const getDashboard = async () => {
      try {
        const result = await axios.get(API_URL + '/company/dashboard', {
          headers: { Authorization: `Bearer ${token}` },
          params: { date_from: from, date_to: to },
        })
        setData(result.data.data)
        setError('')
      } catch (err) {
        setError(getErrorMessage(err))
      }
    }
    getDashboard()
  }, [from, to])

  if (error) return <div className='form-alert'>{error}</div>
  if (!data) return <p className='muted'>Loading your dashboard...</p>

  const stats = data.stats
  const finance = data.finance
  const charts = data.charts

  const hour = new Date().getHours()
  let greeting = 'Good evening'
  if (hour < 12) greeting = 'Good morning'
  else if (hour < 18) greeting = 'Good afternoon'

  return (
    <>
      <section className='welcome'>
        <div>
          <h2>
            {greeting}, {data.company.first_name || data.company.name}.
          </h2>
          <p>Here is how your tasks are going in the selected period.</p>
        </div>
        <div className='welcome-summary'>
          <div className='welcome-pill lime'>
            <span>To review</span>
            <strong>{stats.under_review_tasks}</strong>
          </div>
          <div className='welcome-pill'>
            <span>New applications</span>
            <strong>{stats.pending_applications}</strong>
          </div>
          <div className='welcome-pill'>
            <span>Open tasks</span>
            <strong>{stats.open_tasks}</strong>
          </div>
        </div>
      </section>

      <DateFilter from={from} to={to} setFrom={setFrom} setTo={setTo} />

      {/* Task numbers */}
      <section className='kpi-grid'>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Open tasks</p>
              <p className='kpi-value'>{stats.open_tasks}</p>
            </div>
            <span className='kpi-icon'>
              <DoorOpen size={20} />
            </span>
          </div>
          <p className='kpi-sub'>Waiting for students to apply</p>
        </article>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>In progress</p>
              <p className='kpi-value'>{stats.in_progress_tasks}</p>
            </div>
            <span className='kpi-icon'>
              <Loader size={20} />
            </span>
          </div>
          <p className='kpi-sub'>Students are working on them</p>
        </article>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Waiting for review</p>
              <p className='kpi-value'>{stats.under_review_tasks}</p>
            </div>
            <span className='kpi-icon'>
              <ClipboardCheck size={20} />
            </span>
          </div>
          <p className='kpi-sub'>Review the work and pay</p>
        </article>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Applications received</p>
              <p className='kpi-value'>{stats.applications_received}</p>
            </div>
            <span className='kpi-icon'>
              <FileText size={20} />
            </span>
          </div>
          <p className='kpi-sub'>{stats.pending_applications} waiting for your answer</p>
        </article>
      </section>

      {/* Money and completion */}
      <section className='kpi-grid'>
        <article className='card kpi featured'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Total paid</p>
              <p className='kpi-value'>{formatMoney(finance.total_paid)}</p>
            </div>
            <span className='kpi-icon'>
              <Wallet size={20} />
            </span>
          </div>
          <p className='kpi-sub'>Paid for completed tasks in this period</p>
        </article>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>To pay after review</p>
              <p className='kpi-value'>{formatMoney(finance.amount_to_review)}</p>
            </div>
            <span className='kpi-icon'>
              <Hourglass size={20} />
            </span>
          </div>
          <p className='kpi-sub'>Tasks waiting for your review</p>
        </article>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Tasks in progress</p>
              <p className='kpi-value'>{formatMoney(finance.amount_in_progress)}</p>
            </div>
            <span className='kpi-icon'>
              <Loader size={20} />
            </span>
          </div>
          <p className='kpi-sub'>You will pay these when they are done</p>
        </article>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Completion rate</p>
              <p className='kpi-value'>{stats.completion_rate}%</p>
            </div>
            <span className='kpi-icon'>
              <CheckCircle2 size={20} />
            </span>
          </div>
          <div className='progress'>
            <span style={{ width: stats.completion_rate + '%' }}></span>
          </div>
          <p className='kpi-sub'>
            {stats.tasks_completed} completed of {stats.tasks_posted} posted
          </p>
        </article>
      </section>

      <div className='grid-2'>
        <section className='card'>
          <div className='card-head'>
            <div>
              <h2>Tasks over time</h2>
              <p>Tasks you posted, tasks completed and applications received.</p>
            </div>
          </div>
          <div className='card-body'>
            <div className='chart-box'>
              <Bar
                data={{
                  labels: charts.labels,
                  datasets: [
                    {
                      label: 'Posted',
                      data: charts.tasks_posted,
                      backgroundColor: colors.purple,
                      borderRadius: 4,
                      maxBarThickness: 14,
                    },
                    {
                      label: 'Completed',
                      data: charts.tasks_completed,
                      backgroundColor: colors.limeDark,
                      borderRadius: 4,
                      maxBarThickness: 14,
                    },
                    {
                      label: 'Applications',
                      data: charts.applications,
                      backgroundColor: colors.lilac,
                      borderRadius: 4,
                      maxBarThickness: 14,
                    },
                  ],
                }}
                options={{
                  interaction: { mode: 'index', intersect: false },
                  plugins: { legend: { position: 'bottom' } },
                  scales: chartAxes,
                }}
              />
            </div>
          </div>
        </section>

        <section className='card'>
          <div className='card-head'>
            <div>
              <h2>Quick actions</h2>
              <p>Things that need you.</p>
            </div>
          </div>
          <div className='card-body'>
            <div className='quick-actions'>
              <Link className='quick-action lime' to='/company/tasks'>
                <span className='qa-icon'>
                  <Plus size={18} />
                </span>{' '}
                Add a new task
              </Link>
              <Link className='quick-action' to='/company/applications'>
                <span className='qa-icon'>
                  <UserCheck size={18} />
                </span>{' '}
                Answer applications
                {data.quick_actions.pending_applications > 0 && (
                  <span className='qa-count'>{data.quick_actions.pending_applications}</span>
                )}
              </Link>
              <Link className='quick-action' to='/company/reviews'>
                <span className='qa-icon'>
                  <ClipboardCheck size={18} />
                </span>{' '}
                Review submitted work
                {data.quick_actions.tasks_to_review > 0 && <span className='qa-count'>{data.quick_actions.tasks_to_review}</span>}
              </Link>
              <Link className='quick-action' to='/company/payments'>
                <span className='qa-icon'>
                  <CreditCard size={18} />
                </span>{' '}
                Payments
                {data.quick_actions.payments_due > 0 && <span className='qa-count'>{data.quick_actions.payments_due}</span>}
              </Link>
            </div>
          </div>
        </section>
      </div>

      <div className='grid-3'>
        <section className='card'>
          <div className='card-head'>
            <div>
              <h2>Money spent</h2>
              <p>Payments for completed tasks.</p>
            </div>
          </div>
          <div className='card-body'>
            <div className='chart-box sm'>
              <Bar
                data={{
                  labels: charts.labels,
                  datasets: [
                    {
                      label: 'Paid',
                      data: charts.spending,
                      backgroundColor: colors.purple,
                      borderRadius: 5,
                      maxBarThickness: 18,
                    },
                  ],
                }}
                options={{ plugins: { legend: { display: false } }, scales: chartAxes }}
              />
            </div>
          </div>
        </section>

        <section className='card'>
          <div className='card-head'>
            <div>
              <h2>Tasks by status</h2>
              <p>All your tasks right now.</p>
            </div>
          </div>
          <div className='card-body'>
            <div className='chart-box sm'>
              {charts.status.length === 0 && <p className='chart-empty'>You have not posted any tasks yet.</p>}
              {charts.status.length > 0 && (
                <Doughnut
                  data={{
                    labels: charts.status.map((s) => s.label),
                    datasets: [
                      {
                        data: charts.status.map((s) => s.count),
                        backgroundColor: charts.status.map((s) => statusColors[s.status]),
                        borderWidth: 0,
                      },
                    ],
                  }}
                  options={{ cutout: '62%', plugins: { legend: { position: 'right' } } }}
                />
              )}
            </div>
          </div>
        </section>

        <section className='card'>
          <div className='card-head'>
            <div>
              <h2>Top members</h2>
              <p>Students who completed the most tasks.</p>
            </div>
          </div>
          <div className='card-body'>
            {data.top_members.length === 0 && (
              <p className='chart-empty' style={{ padding: '30px 0' }}>
                No completed tasks in this period.
              </p>
            )}
            <ol className='top-list'>
              {data.top_members.map((member, index) => (
                <li key={member.id}>
                  <span className='top-rank'>{index + 1}</span>
                  <Avatar name={member.name} url={member.avatar_url} size='sm' />
                  <span className='top-name'>
                    <strong>{member.name}</strong>
                    <small className='muted'>{member.university || 'Student'}</small>
                  </span>
                  <span className='top-value'>
                    <strong>{member.completed_tasks}</strong>
                    <small className='muted'>{member.completed_tasks === 1 ? 'task' : 'tasks'}</small>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </>
  )
}

export default CompanyDashboard
