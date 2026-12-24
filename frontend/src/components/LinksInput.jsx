import { Plus, X } from 'lucide-react'

// A list of link boxes. The student can add up to 5 links.
// name = the field name the backend uses for the errors (extra_links or links).
const LinksInput = ({ links, setLinks, errors, name = 'extra_links' }) => {
  const changeLink = (index, value) => {
    const newLinks = [...links]
    newLinks[index] = value
    setLinks(newLinks)
  }

  return (
    <div className='links-input'>
      {links.map((link, index) => (
        <div key={index}>
          <div className='skill-input'>
            <input className='input' value={link} placeholder='https://' onChange={(e) => changeLink(index, e.target.value)} />
            <button
              className='btn btn-ghost btn-icon'
              type='button'
              title='Remove'
              onClick={() => setLinks(links.filter((l, i) => i !== index))}
            >
              <X size={16} />
            </button>
          </div>
          {errors && errors[name + '.' + index] && <p className='field-error'>{errors[name + '.' + index]}</p>}
        </div>
      ))}
      {links.length < 5 && (
        <button className='btn btn-outline btn-sm' type='button' onClick={() => setLinks([...links, ''])}>
          <Plus size={14} /> Add a link
        </button>
      )}
    </div>
  )
}

export default LinksInput
