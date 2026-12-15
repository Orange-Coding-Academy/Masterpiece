import { formatDate, formatMoney } from '../../utils'

// The task as a PDF page (all its information).
const TaskPdf = ({ task }) => {
  return (
    <div className='pdf-sheet'>
      <div className='pdf-head'>
        <div>
          <p className='pdf-kicker'>TaskBridge · Task details</p>
          <h1>{task.title}</h1>
          <p className='pdf-muted'>
            {task.company_name} · {task.category}
          </p>
        </div>
        <div className='pdf-amount'>{formatMoney(task.budget)}</div>
      </div>

      <div className='pdf-facts'>
        <div>
          <span>Deadline</span>
          <strong>{formatDate(task.deadline)}</strong>
        </div>
        <div>
          <span>Estimated days</span>
          <strong>{task.estimated_days || '-'}</strong>
        </div>
        <div>
          <span>Status</span>
          <strong>{task.status_label}</strong>
        </div>
      </div>

      <h2>Description</h2>
      <p className='pdf-text'>{task.description}</p>
      <h2>Requirements</h2>
      <p className='pdf-text'>{task.requirements || '-'}</p>
      <h2>Expected deliverables</h2>
      <p className='pdf-text'>{task.expected_deliverables || '-'}</p>

      <h2>Skills and tools</h2>
      <p className='pdf-text'>
        <strong>Skills:</strong> {task.required_skills.join(', ') || '-'}
        <br />
        <strong>Tools:</strong> {task.required_tools.join(', ') || '-'}
        <br />
        <strong>Programming languages:</strong> {task.programming_languages.join(', ') || '-'}
      </p>

      {task.workflow_instructions && (
        <>
          <h2>Workflow instructions</h2>
          <p className='pdf-text'>{task.workflow_instructions}</p>
        </>
      )}
      {task.coding_example && (
        <>
          <h2>Coding example</h2>
          <pre className='pdf-code'>{task.coding_example}</pre>
        </>
      )}
      {task.revision_feedback && (
        <>
          <h2>Changes asked by the company</h2>
          <p className='pdf-text pdf-alert'>{task.revision_feedback}</p>
        </>
      )}
      <p className='pdf-foot'>Downloaded from TaskBridge on {formatDate(new Date())}</p>
    </div>
  )
}

export default TaskPdf
