import { ArrowRight, CalendarRange } from 'lucide-react'
import { formatDate, todayDate } from '../utils'

// "From" and "To" date boxes for the reports. Clicking a box opens the calendar.
const DateFilter = ({ from, to, setFrom, setTo }) => {
  return (
    <section className='card period-bar'>
      <div className='period-dates'>
        <label className='period-field'>
          <span>From</span>
          <input
            className='input'
            type='date'
            value={from}
            max={to}
            onChange={(e) => {
              if (e.target.value) setFrom(e.target.value)
            }}
          />
        </label>
        <ArrowRight size={18} className='period-arrow' />
        <label className='period-field'>
          <span>To</span>
          <input
            className='input'
            type='date'
            value={to}
            min={from}
            max={todayDate()}
            onChange={(e) => {
              if (e.target.value) setTo(e.target.value)
            }}
          />
        </label>
      </div>
      <p className='period-note'>
        <CalendarRange size={16} />
        {formatDate(from)} to {formatDate(to)}
      </p>
    </section>
  )
}

export default DateFilter
