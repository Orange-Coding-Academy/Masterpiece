import axios from 'axios'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { API_URL } from '../../config'
import { getErrorMessage } from '../../utils'
import PortfolioView from '../../components/PortfolioView'

// The public portfolio page. Students send this link to companies.
const PublicPortfolio = () => {
  const { slug } = useParams()
  const [portfolio, setPortfolio] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const getPortfolio = async () => {
      try {
        const result = await axios.get(API_URL + '/portfolios/' + slug)
        setPortfolio(result.data.data)
        document.title = result.data.data.student.name + ' · Portfolio'
      } catch (err) {
        setError(err.response && err.response.status === 404 ? 'This portfolio was not found.' : getErrorMessage(err))
      }
    }
    getPortfolio()
  }, [slug])

  if (error)
    return (
      <div className='container-narrow'>
        <div className='card empty-box'>
          <p>{error}</p>
        </div>
      </div>
    )
  if (!portfolio)
    return (
      <div className='container-narrow'>
        <p className='muted'>Loading...</p>
      </div>
    )

  return (
    <div className='container-narrow'>
      <PortfolioView portfolio={portfolio} />
    </div>
  )
}

export default PublicPortfolio
