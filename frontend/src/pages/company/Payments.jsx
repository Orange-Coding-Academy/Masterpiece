import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Hourglass, Loader } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage } from '../../utils'
import Pagination from '../../components/Pagination'

const tabs = [
  { value: '', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'awaiting_payment', label: 'Awaiting review & payment' },
  { value: 'in_progress', label: 'In progress' },
]

const badgeColors = { paid: 'success', awaiting_payment: 'warning', in_progress: 'info' }

const CompanyPayments = () => {
  const token = localStorage.getItem('token')
  const [rows, setRows] = useState([])
  const [meta, setMeta] = useState(null)
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    const getPayments = async () => {
      setLoading(true)
      setError('')
      try {
        const result = await axios.get(API_URL + '/company/payments', {
          headers: { Authorization: `Bearer ${token}` },
          params: { status: status, page: page },
        })
        setRows(result.data.data.items)
        setMeta(result.data.data.meta)
        setSummary(result.data.data.summary)
      } catch (err) {
        setError(getErrorMessage(err))
      }
      setLoading(false)
    }
    getPayments()
  }, [status, page])

  return (
    <>
      <div className='page-intro'>
        <p>Your payments for tasks. You pay a task with Stripe after you approve the student's work.</p>
      </div>

      {summary && (
        <section className='kpi-grid three'>
          <article className='card kpi featured'>
            <div className='kpi-top'>
              <div>
                <p className='kpi-label'>Total paid</p>
                <p className='kpi-value'>{formatMoney(summary.total_paid)}</p>
              </div>
              <span className='kpi-icon'>
                <CheckCircle2 size={20} />
              </span>
            </div>
            <p className='kpi-sub'>{summary.paid_count} completed tasks</p>
          </article>
          <article className='card kpi'>
            <div className='kpi-top'>
              <div>
                <p className='kpi-label'>To review and pay</p>
                <p className='kpi-value'>{formatMoney(summary.awaiting_amount)}</p>
              </div>
              <span className='kpi-icon'>
                <Hourglass size={20} />
              </span>
            </div>
            <p className='kpi-sub'>{summary.awaiting_count} tasks waiting for your review</p>
          </article>
          <article className='card kpi'>
            <div className='kpi-top'>
              <div>
                <p className='kpi-label'>Tasks in progress</p>
                <p className='kpi-value'>{formatMoney(summary.in_progress_amount)}</p>
              </div>
              <span className='kpi-icon'>
                <Loader size={20} />
              </span>
            </div>
            <p className='kpi-sub'>{summary.in_progress_count} tasks still being worked on</p>
          </article>
        </section>
      )}

      <section className='card table-card'>
        <div className='toolbar'>
          <div className='tabs'>
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type='button'
                className={status === tab.value ? 'tab active' : 'tab'}
                onClick={() => {
                  setStatus(tab.value)
                  setPage(1)
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <table className='data-table'>
          <thead>
            <tr>
              <th>Task</th>
              <th className='text-right'>Amount</th>
              <th>Payment status</th>
              <th className='text-right'>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan='4' className='table-message'>
                  Loading...
                </td>
              </tr>
            )}
            {!loading && error && (
              <tr>
                <td colSpan='4' className='table-message error'>
                  {error}
                </td>
              </tr>
            )}
            {!loading && !error && rows.length === 0 && (
              <tr>
                <td colSpan='4' className='table-message'>
                  No payments here yet.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              rows.map((row) => (
                <tr key={row.task_id}>
                  <td data-label='Task'>
                    <span className='cell-title'>{row.task_title}</span>
                    <small className='muted cell-sub'>
                      {row.student_name}
                      {row.paid_at ? ' · paid ' + formatDate(row.paid_at) : ''}
                    </small>
                  </td>
                  <td data-label='Amount' className='text-right'>
                    <span className='money'>{formatMoney(row.amount)}</span>
                  </td>
                  <td data-label='Payment status'>
                    <span className={'badge ' + badgeColors[row.payment_status]}>{row.payment_status_label}</span>
                  </td>
                  <td data-label='Action' className='text-right'>
                    {row.payment_status === 'awaiting_payment' ? (
                      <Link className='btn btn-primary btn-sm' to={'/company/reviews/' + row.task_id}>
                        Review & pay
                      </Link>
                    ) : (
                      <Link className='btn btn-ghost btn-sm' to={'/company/reviews/' + row.task_id}>
                        View
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <Pagination meta={meta} onChange={setPage} />
      </section>
    </>
  )
}

export default CompanyPayments
