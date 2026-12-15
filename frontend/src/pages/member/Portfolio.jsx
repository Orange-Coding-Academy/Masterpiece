import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import { Copy, Download, Eye, Pencil, Plus, Trash2, X } from 'lucide-react'
import { API_URL } from '../../config'
import { getErrorMessage, getFieldErrors } from '../../utils'
import { downloadPdf, fileNameFrom } from '../../components/pdf'
import PortfolioPdf from '../../components/pdf/PortfolioPdf'
import PortfolioView from '../../components/PortfolioView'
import TagInput from '../../components/TagInput'
import Toast from '../../components/Toast'

// "My portfolio": see it, edit it, download it as PDF and share its public link.
const MyPortfolio = () => {
  const token = localStorage.getItem('token')
  const [portfolio, setPortfolio] = useState(null)
  const [editing, setEditing] = useState(false)
  const [headline, setHeadline] = useState('')
  const [summary, setSummary] = useState('')
  const [skills, setSkills] = useState([])
  const [links, setLinks] = useState([])
  const [projects, setProjects] = useState([])
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)
  const pdfRef = useRef(null)

  useEffect(() => {
    const getPortfolio = async () => {
      try {
        const result = await axios.get(API_URL + '/member/portfolio', { headers: { Authorization: `Bearer ${token}` } })
        setPortfolio(result.data.data)
      } catch (err) {
        setToast({ type: 'error', text: getErrorMessage(err) })
      }
    }
    getPortfolio()
  }, [])

  const startEditing = () => {
    setHeadline(portfolio.headline || '')
    setSummary(portfolio.professional_summary || '')
    setSkills(portfolio.skills)
    setLinks(portfolio.links.length > 0 ? portfolio.links : [{ label: 'GitHub', url: '' }])
    setProjects(portfolio.projects.map((p) => ({ task_id: p.task_id, title: p.title, description: p.description })))
    setErrors({})
    setEditing(true)
  }

  const changeLink = (index, field, value) => {
    const newLinks = [...links]
    newLinks[index] = { ...newLinks[index], [field]: value }
    setLinks(newLinks)
  }

  const changeProject = (index, field, value) => {
    const newProjects = [...projects]
    newProjects[index] = { ...newProjects[index], [field]: value }
    setProjects(newProjects)
  }

  const savePortfolio = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      const result = await axios.put(
        API_URL + '/member/portfolio',
        { headline: headline, professional_summary: summary, skills: skills, links: links, projects: projects },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setPortfolio(result.data.data)
      setEditing(false)
      setToast({ type: 'success', text: result.data.message })
    } catch (err) {
      setErrors(getFieldErrors(err))
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setSaving(false)
  }

  const copyLink = async () => {
    await navigator.clipboard.writeText(portfolio.public_url)
    setToast({ type: 'success', text: 'The link was copied. Send it to any company.' })
  }

  if (!portfolio) return <p className='muted'>Loading your portfolio...</p>

  return (
    <>
      <div className='page-intro'>
        <p>Your portfolio is made by the AI from the tasks you complete. You can change it, download it or share its link.</p>
        <div className='intro-actions'>
          {!editing && (
            <>
              <button className='btn btn-outline' type='button' onClick={copyLink}>
                <Copy size={16} /> Copy link
              </button>
            
              <button
                className='btn btn-outline'
                type='button'
                onClick={() => downloadPdf(pdfRef.current, 'portfolio-' + fileNameFrom(portfolio.student.name) + '.pdf')}
              >
                <Download size={16} /> Download PDF
              </button>
              <button className='btn btn-dark' type='button' onClick={startEditing}>
                <Pencil size={16} /> Edit
              </button>
            </>
          )}
        </div>
      </div>

      {!editing && <PortfolioView portfolio={portfolio} />}

      {editing && (
        <form className='card' onSubmit={savePortfolio}>
          <div className='card-head'>
            <div>
              <h2>Edit my portfolio</h2>
              <p>The AI may update the headline and summary again when you complete your next task.</p>
            </div>
          </div>
          <div className='card-body form-grid'>
            <div className={errors.headline ? 'field has-error' : 'field'}>
              <label className='label'>Headline</label>
              <input
                className='input'
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder='e.g. Front-end developer who loves clean UI'
              />
              <p className='field-error'>{errors.headline}</p>
            </div>
            <div className={errors.professional_summary ? 'field has-error' : 'field'}>
              <label className='label'>About me</label>
              <textarea className='textarea' rows='4' value={summary} onChange={(e) => setSummary(e.target.value)}></textarea>
              <p className='field-error'>{errors.professional_summary}</p>
            </div>
            <div className='field'>
              <label className='label'>Skills</label>
              <TagInput items={skills} setItems={setSkills} listId='portfolio-skills' placeholder='e.g. Figma' />
            </div>

            <div className='field'>
              <label className='label'>Links</label>
              {links.map((link, index) => (
                <div className='link-row' key={index}>
                  <input
                    className='input'
                    value={link.label}
                    placeholder='Name, e.g. GitHub'
                    onChange={(e) => changeLink(index, 'label', e.target.value)}
                  />
                  <input
                    className='input'
                    value={link.url}
                    placeholder='https://'
                    onChange={(e) => changeLink(index, 'url', e.target.value)}
                  />
                  <button
                    className='btn btn-ghost btn-icon'
                    type='button'
                    title='Remove'
                    onClick={() => setLinks(links.filter((l, i) => i !== index))}
                  >
                    <X size={16} />
                  </button>
                  {errors['links.' + index + '.url'] && <p className='field-error'>{errors['links.' + index + '.url']}</p>}
                </div>
              ))}
              {links.length < 6 && (
                <button
                  className='btn btn-outline btn-sm'
                  type='button'
                  onClick={() => setLinks([...links, { label: '', url: '' }])}
                >
                  <Plus size={14} /> Add a link
                </button>
              )}
            </div>

            <div className='field'>
              <label className='label'>Projects</label>
              {projects.length === 0 && <p className='muted'>No projects yet.</p>}
              {projects.map((project, index) => (
                <div className='project-edit' key={index}>
                  <div className='skill-input'>
                    <input
                      className='input'
                      value={project.title}
                      onChange={(e) => changeProject(index, 'title', e.target.value)}
                    />
                    <button
                      className='btn btn-ghost btn-icon'
                      type='button'
                      title='Remove project'
                      onClick={() => setProjects(projects.filter((p, i) => i !== index))}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <textarea
                    className='textarea'
                    rows='2'
                    value={project.description}
                    onChange={(e) => changeProject(index, 'description', e.target.value)}
                  ></textarea>
                </div>
              ))}
            </div>

            <div className='form-actions'>
              <button className='btn btn-outline' type='button' onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button className='btn btn-primary' type='submit' disabled={saving}>
                {saving ? 'Saving...' : 'Save portfolio'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className='pdf-holder' aria-hidden='true'>
        <div ref={pdfRef}>
          <PortfolioPdf portfolio={portfolio} />
        </div>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default MyPortfolio
