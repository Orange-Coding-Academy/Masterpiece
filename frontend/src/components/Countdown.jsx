import { useEffect, useState } from 'react'

// Shows the time left until a deadline, e.g. "2 days 5 hours" or "13:42:09".
// It updates every second.
const Countdown = ({ endsAt }) => {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const secondsLeft = Math.floor((new Date(endsAt).getTime() - now) / 1000)
  if (secondsLeft <= 0) return <span className='countdown overdue'>Deadline passed</span>

  const days = Math.floor(secondsLeft / 86400)
  const hours = Math.floor((secondsLeft % 86400) / 3600)
  const minutes = Math.floor((secondsLeft % 3600) / 60)
  const seconds = secondsLeft % 60

  // Less than one day: show a clock (hours:minutes:seconds).
  if (days === 0) {
    const pad = (n) => String(n).padStart(2, '0')
    return (
      <span className='countdown urgent'>
        {pad(hours)}:{pad(minutes)}:{pad(seconds)}
      </span>
    )
  }

  return (
    <span className='countdown ok'>
      {days} {days === 1 ? 'day' : 'days'} {hours} {hours === 1 ? 'hour' : 'hours'}
    </span>
  )
}

// "ok" (more than 24 hours), "urgent" (less than 24 hours) or "overdue".
export function deadlineState(endsAt) {
  const hoursLeft = (new Date(endsAt).getTime() - Date.now()) / 3600000
  if (hoursLeft < 0) return 'overdue'
  if (hoursLeft < 24) return 'urgent'
  return 'ok'
}

export default Countdown
