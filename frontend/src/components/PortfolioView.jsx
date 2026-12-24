import { Briefcase, Building2, ExternalLink, GraduationCap, Sparkles } from 'lucide-react'
import Avatar from './Avatar'

// The portfolio design. Used in "My portfolio" and in the public portfolio page.
// Each part appears with a small animation (see .pf-* in member.css).
const PortfolioView = ({ portfolio }) => {
  const student = portfolio.student

  // How many different companies the student worked with.
  const companies = []
  for (const project of portfolio.projects) {
    if (project.company && !companies.includes(project.company)) companies.push(project.company)
  }

  return (
    <div className='pf'>
      <section className='pf-hero'>
        <div className='pf-glow'></div>
        <div className='pf-hero-inner'>
          <Avatar name={student.name} url={student.avatar_url} size='xl' />
          <div>
            <p className='pf-kicker'>
              <Sparkles size={14} /> Portfolio
            </p>
            <h2>{student.name}</h2>
            <p className='pf-headline'>{portfolio.headline || 'Student on TaskBridge'}</p>
            <p className='pf-meta'>
              <GraduationCap size={16} />
              {[student.major, student.university, student.graduation_year].filter(Boolean).join(' · ') || 'Student'}
            </p>
          </div>
        </div>
        <div className='pf-numbers'>
          <div>
            <strong>{portfolio.projects.length}</strong>
            <span>Projects</span>
          </div>
          <div>
            <strong>{portfolio.skills.length}</strong>
            <span>Skills</span>
          </div>
          <div>
            <strong>{companies.length}</strong>
            <span>Companies</span>
          </div>
        </div>
      </section>

      {portfolio.professional_summary && (
        <section className='pf-card pf-anim' style={{ '--d': 1 }}>
          <h3>About me</h3>
          <p className='pf-summary'>{portfolio.professional_summary}</p>
        </section>
      )}

      <section className='pf-card pf-anim' style={{ '--d': 2 }}>
        <h3>Skills</h3>
        {portfolio.skills.length === 0 && (
          <p className='muted'>No skills yet. They are added when you complete tasks, or you can add them yourself.</p>
        )}
        <div className='pf-skills'>
          {portfolio.skills.map((skill, i) => (
            <span key={skill} className='pf-skill' style={{ '--i': i }}>
              {skill}
            </span>
          ))}
        </div>
      </section>

      <section className='pf-card pf-anim' style={{ '--d': 3 }}>
        <h3>Projects</h3>
        {portfolio.projects.length === 0 && (
          <p className='muted'>No projects yet. When you complete a task on TaskBridge, the AI adds it here automatically.</p>
        )}
        <ol className='pf-timeline'>
          {portfolio.projects.map((project, i) => (
            <li key={i} className='pf-project' style={{ '--i': i }}>
              <span className='pf-dot'>
                <Briefcase size={14} />
              </span>
              <div className='pf-project-body'>
                <div className='pf-project-top'>
                  <strong>{project.title}</strong>
                  {project.type === 'training' && <span className='pf-type'>Training</span>}
                  {project.year && <span className='pf-year'>{project.year}</span>}
                </div>
                {(project.company || project.category) && (
                  <p className='pf-company'>
                    <Building2 size={14} />{' '}
                    {[project.company, project.type === 'training' ? null : project.category].filter(Boolean).join(' · ')}
                  </p>
                )}
                {project.description && <p>{project.description}</p>}
                {project.outcome && <p className='pf-outcome'>{project.outcome}</p>}
                {project.skills.length > 0 && (
                  <div className='chip-list'>
                    {project.skills.map((skill) => (
                      <span className='chip purple' key={skill}>
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      {portfolio.links.length > 0 && (
        <section className='pf-card pf-anim' style={{ '--d': 4 }}>
          <h3>Links</h3>
          <div className='pf-links'>
            {portfolio.links.map((link, i) => (
              <a key={i} href={link.url} target='_blank' rel='noreferrer' className='pf-link'>
                {link.label} <ExternalLink size={14} />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export default PortfolioView
