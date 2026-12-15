import { Minus, TrendingDown, TrendingUp } from 'lucide-react'

// Shows "+20%" (green) or "-5%" (red) compared with the period before.
const Growth = ({ growth }) => {
  if (!growth || growth.percent === null || growth.percent === undefined) {
    return <span className='trend flat'>No change</span>
  }
  if (growth.percent > 0) {
    return (
      <span className='trend up'>
        <TrendingUp size={14} /> +{growth.percent}%
      </span>
    )
  }
  if (growth.percent < 0) {
    return (
      <span className='trend down'>
        <TrendingDown size={14} /> {growth.percent}%
      </span>
    )
  }
  return (
    <span className='trend flat'>
      <Minus size={14} /> 0%
    </span>
  )
}

export default Growth
