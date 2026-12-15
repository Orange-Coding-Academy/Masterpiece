import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { API_URL } from '../../config'
import { formatMoney, getErrorMessage } from '../../utils'

/*
 * Stripe sends the company here after paying: /company/payments/result?session_id=cs_test_...
 * We ask the backend to check the payment with Stripe. Then the task becomes completed.
 */
const PaymentResult = () => {
  const [searchParams] = useSearchParams()
  const sessionId = searchParams.get('session_id')
  const token = localStorage.getItem('token')
  const [payment, setPayment] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!sessionId) {
      setError('No payment was found in the address.')
      return
    }
    const confirmPayment = async () => {
      try {
        const result = await axios.post(
          API_URL + '/company/payments/confirm',
          { session_id: sessionId },
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        )
        setPayment(result.data.data)
      } catch (err) {
        setError(getErrorMessage(err))
      }
    }
    confirmPayment()
  }, [])

  if (!payment && !error) return <p className='muted'>Confirming your payment with Stripe...</p>

  return (
    <section className='card result-card'>
      {payment ? (
        <>
          <div className='result-icon good'>
            <Check size={28} />
          </div>
          <h2>Payment successful</h2>
          <p>
            You paid <strong>{formatMoney(payment.amount)}</strong> for <strong>{payment.task_title}</strong>. The task is now
            completed.
          </p>
        </>
      ) : (
        <>
          <div className='result-icon low'>
            <X size={28} />
          </div>
          <h2>We could not confirm the payment</h2>
          <p>{error}</p>
        </>
      )}
      <div className='result-actions'>
        <Link className='btn btn-outline' to='/company/reviews'>
          Back to task review
        </Link>
        <Link className='btn btn-dark' to='/company/payments'>
          See my payments
        </Link>
      </div>
    </section>
  )
}

export default PaymentResult
