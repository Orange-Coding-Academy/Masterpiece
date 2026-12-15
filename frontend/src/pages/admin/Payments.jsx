import axios from 'axios'
import { useEffect, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowRight,
  BadgePercent,
  Building2,
  Eye,
  GraduationCap,
  HandCoins,
  Hourglass,
  Send,
} from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatDateTime, formatMoney, getErrorMessage } from '../../utils'
import Badge from '../../components/Badge'
import ConfirmBox from '../../components/ConfirmBox'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import Toast from '../../components/Toast'

/*
 * Payment statuses:
 *   pending  = the company has not paid yet
 *   received = the company paid (the money is with the admin), the student payout is not sent yet
 *   paid     = the student has been paid
 *   failed   = the company payment failed
 */
const statusNames = {
  pending: 'Awaiting company',
  received: 'Payout pending',
  paid: 'Student paid',
  failed: 'Failed',
}

const Payments = () => {
  const token = localStorage.getItem('token')

  const [summary, setSummary] = useState(null)
  const [payments, setPayments] = useState([])
  const [meta, setMeta] = useState(null)
  const [companies, setCompanies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [status, setStatus] = useState('')
  const [details, setDetails] = useState(null)
  const [toast, setToast] = useState(null)
  const [payConfirm, setPayConfirm] = useState(null)
  const [paying, setPaying] = useState(false)

  // The 4 cards on top.
  const getSummary = async () => {
    try {
      const result = await axios.get(API_URL + '/admin/payments/summary', { headers: { Authorization: `Bearer ${token}` } })
      setSummary(result.data.data.cards)
    } catch (err) {
      console.log(err)
    }
  }

  useEffect(() => {
    getSummary()
  }, [])

  const getPayments = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/admin/payments', {
        headers: { Authorization: `Bearer ${token}` },
        params: { page: page, per_page: 5, search: search, company_id: companyId, status: status },
      })
      setPayments(result.data.data.items)
      setMeta(result.data.data.meta)
      setCompanies(result.data.data.filters.companies)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getPayments()
  }, [page, search, companyId, status])

  const openDetails = async (id) => {
    try {
      const result = await axios.get(API_URL + '/admin/payments/' + id, { headers: { Authorization: `Bearer ${token}` } })
      setDetails(result.data.data)
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  // Sends the student's share with Stripe (after the confirm window).
  const payStudent = async () => {
    setPaying(true)
    try {
      const result = await axios.post(
        API_URL + '/admin/payments/' + payConfirm.id + '/payout',
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      )
      setToast({ type: 'success', text: result.data.message })
      setPayConfirm(null)
      setDetails(null)
      getPayments()
      getSummary()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
      setPayConfirm(null)
    }
    setPaying(false)
  }

  return (
    <>
      <div className='page-intro'>
        <p>
          One payment for each completed task. The company pays the full amount; TaskBridge keeps the commission and pays the rest
          to the student.
        </p>
      </div>

      <section className='kpi-grid'>
        <article className='card kpi featured'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Platform commission revenue</p>
              <p className='kpi-value'>{summary ? formatMoney(summary.commission_revenue) : '-'}</p>
            </div>
            <span className='kpi-icon'>
              <BadgePercent size={20} />
            </span>
          </div>
          <p className='kpi-sub'>Only the commission is platform revenue</p>
        </article>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Total received from companies</p>
              <p className='kpi-value'>{summary ? formatMoney(summary.gross_received) : '-'}</p>
            </div>
            <span className='kpi-icon'>
              <ArrowDownToLine size={20} />
            </span>
          </div>
          <p className='kpi-sub'>Total paid by companies</p>
        </article>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Waiting student payouts</p>
              <p className='kpi-value'>{summary ? formatMoney(summary.outstanding_payouts) : '-'}</p>
            </div>
            <span className='kpi-icon'>
              <Hourglass size={20} />
            </span>
          </div>
          <p className='kpi-sub'>{summary ? summary.outstanding_payouts_count : 0} payout(s) waiting</p>
        </article>
        <article className='card kpi'>
          <div className='kpi-top'>
            <div>
              <p className='kpi-label'>Completed student payouts</p>
              <p className='kpi-value'>{summary ? formatMoney(summary.payouts_completed) : '-'}</p>
            </div>
            <span className='kpi-icon'>
              <HandCoins size={20} />
            </span>
          </div>
          <p className='kpi-sub'>{summary ? summary.payouts_completed_count : 0} student(s) paid</p>
        </article>
      </section>

      <section className='card'>
        <div className='toolbar'>
          <div className='toolbar-group' style={{ flex: 1 }}>
            <input
              className='input'
              type='search'
              placeholder='Search by task title or student...'
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
            <select
              className='select'
              value={companyId}
              onChange={(e) => {
                setCompanyId(e.target.value)
                setPage(1)
              }}
            >
              <option value=''>All companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              className='select'
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}
            >
              <option value=''>All statuses</option>
              <option value='pending'>Awaiting company payment</option>
              <option value='received'>Received · payout pending</option>
              <option value='paid'>Student paid</option>
              <option value='failed'>Failed</option>
            </select>
          </div>
        </div>
      </section>

      <section className='pay-section'>
        <div className='pay-list'>
          {loading && <div className='card table-message'>Loading...</div>}
          {!loading && error && <div className='card table-message error'>{error}</div>}
          {!loading && !error && payments.length === 0 && <div className='card table-message'>No payments found.</div>}
          {!loading &&
            !error &&
            payments.map((p) => (
              <article className='card pay-card' key={p.id}>
                <div className='pay-info'>
                  <strong className='pay-title'>{p.task_title || '-'}</strong>
                  <span className='pay-parties'>
                    <Building2 size={14} /> {p.company_name || '-'} <ArrowRight size={14} /> <GraduationCap size={14} />{' '}
                    {p.student_name || '-'}
                  </span>
                </div>
                <div className='pay-amounts'>
                  <div className='pay-amount'>
                    <span>Gross</span>
                    <strong>{formatMoney(p.gross_amount)}</strong>
                  </div>
                  <div className='pay-amount neg'>
                    <span>Commission {p.commission_percentage}%</span>
                    <strong>{formatMoney(p.commission_amount)}</strong>
                  </div>
                  <div className='pay-amount net'>
                    <span>Student net</span>
                    <strong>{formatMoney(p.student_amount)}</strong>
                  </div>
                </div>
                <div className='pay-status'>
                  <Badge status={p.status} text={statusNames[p.status]} />
                  <small className='muted'>{formatDate(p.paid_at || p.received_at || p.created_at)}</small>
                </div>
                <div className='row-actions'>
                  <button className='icon-action' type='button' title='View' onClick={() => openDetails(p.id)}>
                    <Eye size={17} />
                  </button>
                  {p.can_payout && (
                    <button className='icon-action primary' type='button' title='Pay student' onClick={() => setPayConfirm(p)}>
                      <Send size={17} />
                    </button>
                  )}
                </div>
              </article>
            ))}
        </div>
        <div className='card mt-16'>
          <Pagination meta={meta} onChange={setPage} />
        </div>
      </section>

      {details && (
        <Modal
          title={details.task ? details.task.title : 'Payment details'}
          size='lg'
          onClose={() => setDetails(null)}
          footer={
            <>
              <button className='btn btn-ghost' type='button' style={{ marginRight: 'auto' }} onClick={() => setDetails(null)}>
                Close
              </button>
              {details.can_payout && (
                <button className='btn btn-primary' type='button' onClick={() => setPayConfirm(details)}>
                  <Send size={16} /> Pay student
                </button>
              )}
            </>
          }
        >
          <div className='grid-2 even' style={{ gap: 20 }}>
            <div>
              <div className='breakdown'>
                <div className='breakdown-row'>
                  <span>Task amount</span>
                  <strong>{formatMoney(details.gross_amount)}</strong>
                </div>
                <div className='breakdown-row neg'>
                  <span>Platform commission ({details.commission_percentage}%)</span>
                  <strong>- {formatMoney(details.commission_amount)}</strong>
                </div>
                <div className='breakdown-row total'>
                  <span>Student net amount</span>
                  <strong>{formatMoney(details.student_amount)}</strong>
                </div>
              </div>
              <div className='status-steps'>
                <div className='status-step'>
                  <span>Company payment</span>
                  <Badge
                    status={details.status === 'pending' ? 'pending' : 'approved'}
                    text={details.status === 'pending' ? 'Waiting' : 'Received'}
                  />
                  <small>{formatDateTime(details.received_at)}</small>
                </div>
                <div className='status-step'>
                  <span>Student payout</span>
                  <Badge
                    status={details.status === 'paid' ? 'paid' : 'pending'}
                    text={details.status === 'paid' ? 'Paid' : 'Not sent yet'}
                  />
                  <small>{formatDateTime(details.paid_at)}</small>
                </div>
              </div>
            </div>
            <dl className='detail-grid'>
              <div className='detail-item wide'>
                <dt>Company</dt>
                <dd>{details.company ? details.company.name : '-'}</dd>
              </div>
              <div className='detail-item wide'>
                <dt>Student</dt>
                <dd>{details.student ? details.student.name : '-'}</dd>
              </div>
              <div className='detail-item wide'>
                <dt>Student Stripe account</dt>
                <dd>
                  {details.student && details.student.has_payout_account
                    ? 'Connected'
                    : 'Not connected yet. The student must connect Stripe from the profile page before you can pay.'}
                </dd>
              </div>
              <div className='detail-item'>
                <dt>Created</dt>
                <dd>{formatDateTime(details.created_at)}</dd>
              </div>
              <div className='detail-item'>
                <dt>Last updated</dt>
                <dd>{formatDateTime(details.updated_at)}</dd>
              </div>
              <div className='detail-item wide'>
                <dt>Stripe reference</dt>
                <dd className='mono'>{details.stripe_payment_intent_id || '-'}</dd>
              </div>
            </dl>
          </div>
        </Modal>
      )}

      {payConfirm && (
        <ConfirmBox
          title='Send the money to the student?'
          message={
            'Stripe will send ' +
            formatMoney(payConfirm.student_amount) +
            " (the task amount minus the commission) to the student's Stripe account. The task will become completed."
          }
          confirmText='Pay student'
          loading={paying}
          onConfirm={payStudent}
          onCancel={() => setPayConfirm(null)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default Payments
