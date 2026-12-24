import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Building2, CalendarDays, Search } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage, timeAgo } from '../../utils'
import Avatar from '../../components/Avatar'
import Pagination from '../../components/Pagination'

// All the open tasks from all the companies. Anyone can see this page.
const PublicTasks = () => {
  // The same page is used inside the student area (/member/find) and for visitors (/tasks).
  const insideMember = useLocation().pathname.startsWith('/member')
  const taskLink = insideMember ? '/member/find/' : '/tasks/'
  const [tasks, setTasks] = useState([])
  const [meta, setMeta] = useState(null)
  const [categories, setCategories] = useState([])
  const [skills, setSkills] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [skill, setSkill] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)

  useEffect(() => {
    document.title = 'Find tasks · TaskBridge'
    const getFilters = async () => {
      try {
        const result = await axios.get(API_URL + '/tasks/filters')
        setCategories(result.data.data.categories)
        setSkills(result.data.data.skills)
      } catch (err) {
        console.log(err)
      }
    }
    getFilters()
  }, [])

  useEffect(() => {
    const getTasks = async () => {
      setLoading(true)
      try {
        const result = await axios.get(API_URL + '/tasks', {
          params: { search: search, category_id: categoryId, skill: skill, sort: sort, page: page },
        })
        setTasks(result.data.data.items)
        setMeta(result.data.data.meta)
        setError('')
      } catch (err) {
        setError(getErrorMessage(err))
      }
      setLoading(false)
    }
    getTasks()
  }, [search, categoryId, skill, sort, page])

  return (
    <div className={insideMember ? 'member-find' : 'container'}>
      <section className='tasks-hero'>
        <h1>Find your next task</h1>
        <p>Small, paid tasks from real companies. Pick one that fits your skills and apply in a few minutes.</p>
        <p className='hero-alt'>
          Want to learn with a team first? <Link to='/trainings'>See training opportunities</Link>
        </p>
        <div className='tasks-search'>
          <Search size={18} />
          <input
            type='search'
            placeholder='Search tasks...'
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
          value={skill}
          onChange={(e) => {
            setSkill(e.target.value)
            setPage(1)
          }}
        >
          <option value=''>All skills</option>
          {skills.map((s) => (
            <option key={s} value={s}>
              {s}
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
        {meta && <span className='muted filters-count'>{meta.total} tasks</span>}
      </section>

      {loading && <p className='muted'>Loading tasks...</p>}
      {!loading && error && <div className='form-alert'>{error}</div>}
      {!loading && !error && tasks.length === 0 && (
        <div className='card empty-box'>
          <p>No tasks match these filters.</p>
        </div>
      )}

      <div className='public-task-grid'>
        {tasks.map((task) => (
          <Link to={taskLink + task.slug} className='public-task' key={task.id}>
            <div className='public-task-top'>
              <Avatar name={task.company_name} url={task.company_logo_url} size='sm' square />
              <div>
                <strong>{task.company_name}</strong>
                <small className='muted'>{timeAgo(task.created_at)}</small>
              </div>
              <span className='public-task-budget'>{formatMoney(task.budget)}</span>
            </div>
            <h3>{task.title}</h3>
            <p className='muted'>{task.summary}</p>
            <div className='chip-list'>
              {task.category && <span className='chip purple'>{task.category}</span>}
              {task.skills.slice(0, 3).map((s) => (
                <span className='chip' key={s}>
                  {s}
                </span>
              ))}
            </div>
            <p className='public-task-foot'>
              <CalendarDays size={14} /> Deadline {formatDate(task.deadline)}
              <span>
                <Building2 size={14} /> View task
              </span>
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

export default PublicTasks
