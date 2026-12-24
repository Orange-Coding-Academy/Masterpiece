import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Clock3, MapPin, Search, Users } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, getErrorMessage, timeAgo } from '../../utils'
import Avatar from '../../components/Avatar'
import Pagination from '../../components/Pagination'

// All the open training opportunities. Anyone can see this page.
const PublicTrainings = () => {
  const [trainings, setTrainings] = useState([])
  const [meta, setMeta] = useState(null)
  const [categories, setCategories] = useState([])
  const [modes, setModes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [mode, setMode] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)

  useEffect(() => {
    document.title = 'Trainings · TaskBridge'
    const getFilters = async () => {
      try {
        const result = await axios.get(API_URL + '/trainings/filters')
        setCategories(result.data.data.categories)
        setModes(result.data.data.modes)
      } catch (err) {
        console.log(err)
      }
    }
    getFilters()
  }, [])

  useEffect(() => {
    const getTrainings = async () => {
      setLoading(true)
      try {
        const result = await axios.get(API_URL + '/trainings', {
          params: { search: search, category_id: categoryId, mode: mode, sort: sort, page: page },
        })
        setTrainings(result.data.data.items)
        setMeta(result.data.data.meta)
        setError('')
      } catch (err) {
        setError(getErrorMessage(err))
      }
      setLoading(false)
    }
    getTrainings()
  }, [search, categoryId, mode, sort, page])

  return (
    <div className='container'>
      <section className='tasks-hero'>
        <h1>Training opportunities</h1>
        <p>Free trainings and internships from real companies. Learn with a team and add it to your portfolio when you finish.</p>
        <div className='tasks-search'>
          <Search size={18} />
          <input
            type='search'
            placeholder='Search trainings...'
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
      </section>

      <section className='card filters-bar'>
        <select
          className='select'
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value)
            setPage(1)
          }}
        >
          <option value=''>All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className='select'
          value={mode}
          onChange={(e) => {
            setMode(e.target.value)
            setPage(1)
          }}
        >
          <option value=''>On-site, remote and hybrid</option>
          {modes.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        <select
          className='select'
          value={sort}
          onChange={(e) => {
            setSort(e.target.value)
            setPage(1)
          }}
        >
          <option value='newest'>Newest first</option>
          <option value='oldest'>Oldest first</option>
        </select>
        {meta && <span className='muted filters-count'>{meta.total} trainings</span>}
      </section>

      {loading && <p className='muted'>Loading trainings...</p>}
      {!loading && error && <div className='form-alert'>{error}</div>}
      {!loading && !error && trainings.length === 0 && (
        <div className='card empty-box'>
          <p>No trainings match these filters.</p>
        </div>
      )}

      <div className='public-task-grid'>
        {trainings.map((training) => (
          <Link to={'/trainings/' + training.slug} className='public-task' key={training.id}>
            <div className='public-task-top'>
              <Avatar name={training.company_name} url={training.company_logo_url} size='sm' square />
              <div>
                <strong>{training.company_name}</strong>
                <small className='muted'>{timeAgo(training.created_at)}</small>
              </div>
              <span className={'mode-tag ' + training.mode}>{training.mode_label}</span>
            </div>
            <h3>{training.title}</h3>
            <p className='muted'>{training.summary}</p>
            <div className='chip-list'>
              {training.category && <span className='chip purple'>{training.category}</span>}
              {training.skills.slice(0, 3).map((s) => (
                <span className='chip' key={s}>
                  {s}
                </span>
              ))}
            </div>
            <div className='training-facts'>
              <span>
                <Clock3 size={14} /> {training.duration_weeks} weeks
              </span>
              <span>
                <Users size={14} /> {training.seats_left} of {training.seats} seats left
              </span>
              {training.location && (
                <span>
                  <MapPin size={14} /> {training.location}
                </span>
              )}
            </div>
            <p className='public-task-foot'>
              <CalendarDays size={14} /> Apply by {formatDate(training.deadline)}
              <span>View training</span>
            </p>
          </Link>
        ))}
      </div>

      <div className='card mt-16'>
        <Pagination
          meta={meta}
          onChange={(p) => {
            setPage(p)
            window.scrollTo(0, 0)
          }}
        />
      </div>
    </div>
  )
}

export default PublicTrainings
