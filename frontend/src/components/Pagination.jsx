import { ChevronLeft, ChevronRight } from 'lucide-react'

// Page buttons under a list. meta comes from the API: { current_page, last_page, from, to, total }
const Pagination = ({ meta, onChange }) => {
  if (!meta || meta.total === 0) return null

  const page = meta.current_page
  const pages = []
  for (let i = 1; i <= meta.last_page; i++) {
    pages.push(i)
  }

  return (
    <div className='table-foot'>
      <p className='pagination-info'>
        Showing{' '}
        <strong>
          {meta.from}-{meta.to}
        </strong>{' '}
        of <strong>{meta.total}</strong>
      </p>
      <nav className='pagination'>
        <button className='page-btn' type='button' disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft size={16} />
        </button>
        {pages.map((p) => (
          <button key={p} className={p === page ? 'page-btn active' : 'page-btn'} type='button' onClick={() => onChange(p)}>
            {p}
          </button>
        ))}
        <button className='page-btn' type='button' disabled={page >= meta.last_page} onClick={() => onChange(page + 1)}>
          <ChevronRight size={16} />
        </button>
      </nav>
    </div>
  )
}

export default Pagination
