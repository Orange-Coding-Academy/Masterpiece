import { getInitials } from '../../utils'

// The portfolio as a PDF (a one-page CV style).
const PortfolioPdf = ({ portfolio }) => {
  const student = portfolio.student
  return (
    <div className='pdf-sheet'>
      <div className='pdf-portfolio-head'>
        <div className='pdf-avatar'>{getInitials(student.name)}</div>
        <div>
          <h1>{student.name}</h1>
          <p className='pdf-headline'>{portfolio.headline}</p>
          <p className='pdf-muted'>{[student.major, student.university, student.graduation_year].filter(Boolean).join(' · ')}</p>
        </div>
      </div>

      {portfolio.professional_summary && (
        <>
          <h2>About me</h2>
          <p className='pdf-text'>{portfolio.professional_summary}</p>
        </>
      )}

      <h2>Skills</h2>
      <div className='pdf-chips'>
        {portfolio.skills.map((skill) => (
          <span key={skill}>{skill}</span>
        ))}
      </div>

      <h2>Projects ({portfolio.projects.length})</h2>
      {portfolio.projects.map((project, i) => (
        <div className='pdf-step pdf-avoid' key={i}>
          <strong>{project.title}</strong>
          <p className='pdf-muted'>{[project.company, project.category, project.year].filter(Boolean).join(' · ')}</p>
          <p>{project.description}</p>
          {project.outcome && (
            <p>
              <em>{project.outcome}</em>
            </p>
          )}
          {project.skills.length > 0 && <p className='pdf-muted'>Skills: {project.skills.join(', ')}</p>}
        </div>
      ))}

      {portfolio.links.length > 0 && (
        <>
          <h2>Links</h2>
          <ul className='pdf-list'>
            {portfolio.links.map((link, i) => (
              <li key={i}>
                {link.label}: {link.url}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className='pdf-foot'>Online portfolio: {portfolio.public_url}</p>
    </div>
  )
}

export default PortfolioPdf
