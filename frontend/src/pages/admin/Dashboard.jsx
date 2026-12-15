import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, Line } from 'react-chartjs-2'
import { BadgePercent, Building2, ClipboardList, FileSearch, FolderPlus, GraduationCap, HandCoins, Sparkles } from 'lucide-react'
import { API_URL } from '../../config'
import { formatMoney, getErrorMessage, todayDate } from '../../utils'
import { chartAxes, colors } from '../../components/chartSetup'
import DateFilter from '../../components/DateFilter'
import Growth from '../../components/Growth'

const Dashboard = () => {
  const token = localStorage.getItem('token')

  // The reports show the last 30 days until the admin picks other dates.
  const [from, setFrom] = useState(todayDate(-29))
  const [to, setTo] = useState(todayDate())
  const [overview, setOverview] = useState(null)
  const [charts, setCharts] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const getOverview = async () => {
      try {
        const result = await axios.get(API_URL + '/admin/overview', {
          headers: { Authorization: `Bearer ${token}` },
          params: { date_from: from, date_to: to },
        })
        setOverview(result.data.data)
        setError('')
      } catch (err) {
        setError(getErrorMessage(err))
      }
    }
    const getCharts = async () => {
      try {
        const result = await axios.get(API_URL + '/admin/dashboard/charts', {
          headers: { Authorization: `Bearer ${token}` },
          params: { date_from: from, date_to: to },
        })
        setCharts(result.data.data)
      } catch (err) {
        console.log(err)
      }
    }
    getOverview()
    getCharts()
  }, [from, to])

  // "Good morning" / "Good afternoon" / "Good evening"
  const hour = new Date().getHours()
  let greeting = 'Good evening'
  if (hour < 12) greeting = 'Good morning'
  else if (hour < 18) greeting = 'Good afternoon'

  // Add up the numbers of a chart line.
  const sum = (numbers) => {
    let total = 0
    for (const n of numbers) total = total + Number(n)
    return total
  }

  return (
    <>
      <section className='welcome'>
        <div>
          <h2>
            {greeting}
            {overview ? ', ' + (overview.admin.first_name || overview.admin.name) : ''}.
          </h2>
          <p>Here is how TaskBridge is doing in the selected period.</p>
        </div>
        {overview && (
          <div className='welcome-summary'>
            <div className='welcome-pill lime'>
              <span>Pending approvals</span>
              <strong>{overview.todo.pending_companies}</strong>
            </div>
            <div className='welcome-pill'>
              <span>Payouts waiting</span>
              <strong>{overview.todo.payouts_waiting}</strong>
            </div>
            <div className='welcome-pill'>
              <span>Open tasks</span>
              <strong>{overview.todo.open_tasks}</strong>
            </div>
          </div>
        )}
      </section>

      <DateFilter from={from} to={to} setFrom={setFrom} setTo={setTo} />

      {error && <div className='form-alert'>{error}</div>}

      {overview && (
        <section className='kpi-grid'>
          <article className='card kpi featured'>
            <div className='kpi-top'>
              <div>
                <p className='kpi-label'>Commission revenue</p>
                <p className='kpi-value'>{formatMoney(overview.finance.commission_revenue)}</p>
              </div>
              <span className='kpi-icon'>
                <BadgePercent size={20} />
              </span>
            </div>
            <p className='kpi-sub'>From {formatMoney(overview.finance.gross_received)} received</p>
            <div className='mt-8'>
              <Growth growth={overview.finance.revenue_growth} />
            </div>
          </article>
          <article className='card kpi'>
            <div className='kpi-top'>
              <div>
                <p className='kpi-label'>New members</p>
                <p className='kpi-value'>{overview.members.new}</p>
              </div>
              <span className='kpi-icon'>
                <GraduationCap size={20} />
              </span>
            </div>
            <p className='kpi-sub'>{overview.members.total} members in total</p>
            <div className='mt-8'>
              <Growth growth={overview.members.growth} />
            </div>
          </article>
          <article className='card kpi'>
            <div className='kpi-top'>
              <div>
                <p className='kpi-label'>New companies</p>
                <p className='kpi-value'>{overview.companies.new}</p>
              </div>
              <span className='kpi-icon'>
                <Building2 size={20} />
              </span>
            </div>
            <p className='kpi-sub'>{overview.companies.pending} waiting for approval</p>
            <div className='mt-8'>
              <Growth growth={overview.companies.growth} />
            </div>
          </article>
          <article className='card kpi'>
            <div className='kpi-top'>
              <div>
                <p className='kpi-label'>Tasks posted</p>
                <p className='kpi-value'>{overview.tasks.new}</p>
              </div>
              <span className='kpi-icon'>
                <ClipboardList size={20} />
              </span>
            </div>
            <p className='kpi-sub'>
              {overview.tasks.open} open · {overview.tasks.completed} completed
            </p>
            <div className='mt-8'>
              <Growth growth={overview.tasks.growth} />
            </div>
          </article>
        </section>
      )}

      <div className='grid-2'>
        <section className='card'>
          <div className='card-head'>
            <div>
              <h2>Financial performance</h2>
              <p>Company payments received, platform commission and student payouts.</p>
            </div>
          </div>
          <div className='card-body'>
            {charts && (
              <>
                <div className='chart-totals'>
                  <div>
                    <span>Gross received</span>
                    <strong>{formatMoney(sum(charts.financial.gross))}</strong>
                  </div>
                  <div>
                    <span>Commission revenue</span>
                    <strong>{formatMoney(sum(charts.financial.commission))}</strong>
                  </div>
                  <div>
                    <span>Student payouts</span>
                    <strong>{formatMoney(sum(charts.financial.payouts))}</strong>
                  </div>
                </div>
                <div className='chart-box'>
                  <Line
                    data={{
                      labels: charts.labels,
                      datasets: [
                        {
                          label: 'Payments received',
                          data: charts.financial.gross,
                          borderColor: colors.midnight,
                          backgroundColor: colors.midnight,
                          tension: 0.3,
                          pointRadius: 0,
                        },
                        {
                          label: 'Platform commission',
                          data: charts.financial.commission,
                          borderColor: colors.purple,
                          backgroundColor: colors.purple,
                          tension: 0.3,
                          pointRadius: 0,
                        },
                        {
                          label: 'Student payouts',
                          data: charts.financial.payouts,
                          borderColor: colors.limeDark,
                          backgroundColor: colors.limeDark,
                          borderDash: [5, 4],
                          tension: 0.3,
                          pointRadius: 0,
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
              </>
            )}
          </div>
        </section>

        <section className='card'>
          <div className='card-head'>
            <div>
              <h2>Quick actions</h2>
              <p>Jump straight to common admin work.</p>
            </div>
          </div>
          <div className='card-body'>
            <div className='quick-actions'>
              <Link className='quick-action lime' to='/admin/companies'>
                <span className='qa-icon'>
                  <Building2 size={18} />
                </span>{' '}
                Review companies
                {overview && overview.todo.pending_companies > 0 && (
                  <span className='qa-count'>{overview.todo.pending_companies}</span>
                )}
              </Link>
              <Link className='quick-action' to='/admin/members'>
                <span className='qa-icon'>
                  <GraduationCap size={18} />
                </span>{' '}
                Add or edit members
              </Link>
              <Link className='quick-action' to='/admin/categories'>
                <span className='qa-icon'>
                  <FolderPlus size={18} />
                </span>{' '}
                Categories
              </Link>
              <Link className='quick-action' to='/admin/skills'>
                <span className='qa-icon'>
                  <Sparkles size={18} />
                </span>{' '}
                Skills
              </Link>
              <Link className='quick-action' to='/admin/applications'>
                <span className='qa-icon'>
                  <FileSearch size={18} />
                </span>{' '}
                Applications
              </Link>
              <Link className='quick-action lime' to='/admin/payments'>
                <span className='qa-icon'>
                  <HandCoins size={18} />
                </span>{' '}
                Payments
                {overview && overview.todo.payouts_waiting > 0 && (
                  <span className='qa-count'>{overview.todo.payouts_waiting}</span>
                )}
              </Link>
            </div>
          </div>
        </section>
      </div>

      <div className='grid-2 even'>
        <section className='card'>
          <div className='card-head'>
            <div>
              <h2>Tasks by category</h2>
              <p>Tasks posted in the selected period.</p>
            </div>
          </div>
          <div className='card-body'>
            <div className='chart-box sm'>
              {charts && charts.tasks_by_category.labels.length === 0 && (
                <p className='chart-empty'>No tasks were posted in this period.</p>
              )}
              {charts && charts.tasks_by_category.labels.length > 0 && (
                <Bar
                  data={{
                    labels: charts.tasks_by_category.labels,
                    datasets: [
                      {
                        label: 'Tasks',
                        data: charts.tasks_by_category.values,
                        backgroundColor: colors.lilac,
                        borderRadius: 5,
                        maxBarThickness: 16,
                      },
                    ],
                  }}
                  options={{
                    indexAxis: 'y',
                    plugins: { legend: { display: false } },
                    scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } },
                  }}
                />
              )}
            </div>
          </div>
        </section>

        <section className='card'>
          <div className='card-head'>
            <div>
              <h2>Application activity</h2>
              <p>Applications sent in the selected period.</p>
            </div>
          </div>
          <div className='card-body'>
            <div className='chart-box sm'>
              {charts && (
                <Line
                  data={{
                    labels: charts.labels,
                    datasets: [
                      {
                        label: 'Applications',
                        data: charts.applications_over_time,
                        borderColor: colors.purple,
                        backgroundColor: 'rgba(139, 92, 246, 0.15)',
                        fill: true,
                        tension: 0.3,
                        pointRadius: 0,
                      },
                    ],
                  }}
                  options={{ plugins: { legend: { display: false } }, scales: chartAxes }}
                />
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  )
}

export default Dashboard
