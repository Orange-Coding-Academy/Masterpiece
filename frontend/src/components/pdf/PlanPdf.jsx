import { formatDate } from '../../utils'

// The AI plan as a PDF: how to start, steps and a schedule.
const PlanPdf = ({ task, plan }) => {
  return (
    <div className='pdf-sheet'>
      <div className='pdf-head'>
        <div>
          <p className='pdf-kicker'>TaskBridge · Your plan</p>
          <h1>{task.title}</h1>
          <p className='pdf-muted'>
            Deadline {formatDate(task.deadline)} · {plan.time_left} left when the plan was made
          </p>
        </div>
      </div>

      <h2>Overview</h2>
      <p className='pdf-text'>{plan.overview}</p>

      {plan.how_to_start.length > 0 && (
        <>
          <h2>How to start</h2>
          <ol className='pdf-list'>
            {plan.how_to_start.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ol>
        </>
      )}

      <h2>Steps</h2>
      {plan.steps.map((step, i) => (
        <div className='pdf-step pdf-avoid' key={i}>
          <strong>
            {i + 1}. {step.title}
          </strong>
          <p>{step.details}</p>
        </div>
      ))}

      <h2>Schedule</h2>
      <table className='pdf-table'>
        <thead>
          <tr>
            <th>When</th>
            <th>Focus</th>
            <th>Work</th>
          </tr>
        </thead>
        <tbody>
          {plan.schedule.map((item, i) => (
            <tr key={i} className='pdf-avoid'>
              <td>
                <strong>{item.label}</strong>
              </td>
              <td>{item.focus}</td>
              <td>{item.tasks.join(' • ')}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {plan.checklist.length > 0 && (
        <>
          <h2>Before you send the work</h2>
          <ul className='pdf-list'>
            {plan.checklist.map((item, i) => (
              <li key={i}>☐ {item}</li>
            ))}
          </ul>
        </>
      )}
      {plan.tips.length > 0 && (
        <>
          <h2>Tips</h2>
          <ul className='pdf-list'>
            {plan.tips.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </>
      )}
      <p className='pdf-foot'>Plan made by the TaskBridge AI on {formatDate(plan.generated_at)}</p>
    </div>
  )
}

export default PlanPdf
