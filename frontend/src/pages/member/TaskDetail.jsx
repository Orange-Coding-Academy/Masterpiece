import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Building2, Download, FileDown, MessageCircle, Send, Sparkles } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatDateTime, formatMoney, getErrorMessage } from '../../utils'
import { downloadPdf, fileNameFrom } from '../../components/pdf'
import Badge from '../../components/Badge'
import Countdown, { deadlineState } from '../../components/Countdown'
import FileList from '../../components/FileList'
import MessageModal from '../../components/MessageModal'
import PlanPdf from '../../components/pdf/PlanPdf'
import SendWorkModal from '../../components/SendWorkModal'
import TaskPdf from '../../components/pdf/TaskPdf'
import Toast from '../../components/Toast'

// One of the student's tasks: all the details, the AI plan and the downloads.
const TaskDetail = () => {
  const { id } = useParams()
  const token = localStorage.getItem('token')
  const [task, setTask] = useState(null)
  const [error, setError] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)
  const [askOpen, setAskOpen] = useState(false)
  const [toast, setToast] = useState(null)

  // The hidden pages that become PDF files.
  const taskPdfRef = useRef(null)
  const planPdfRef = useRef(null)

  const getTask = async () => {
    try {
      const result = await axios.get(API_URL + '/member/tasks/' + id, { headers: { Authorization: `Bearer ${token}` } })
      setTask(result.data.data)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  useEffect(() => {
    getTask()
  }, [id])

  // The AI reads the task and makes a plan. Then the plan downloads as a PDF.
  const analyze = async () => {
    setAnalyzing(true)
    try {
      const result = await axios.post(
        API_URL + '/member/tasks/' + id + '/plan',
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setTask(result.data.data)
      setToast({ type: 'success', text: 'Your plan is ready. The PDF is downloading.' })
      // Wait a moment so React shows the new plan, then make the PDF.
      setTimeout(() => downloadPdf(planPdfRef.current, 'plan-' + fileNameFrom(result.data.data.title) + '.pdf'), 300)
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setAnalyzing(false)
  }

  const afterSend = (text) => {
    setSendOpen(false)
    setToast({ type: 'success', text: text })
    getTask()
  }

  if (error) return <div className='form-alert'>{error}</div>
  if (!task) return <p className='muted'>Loading the task...</p>

  const timeState = deadlineState(task.ends_at)
  const plan = task.plan

  return (
    <>
      <Link to='/member/tasks' className='back-link mb-16'>
        <ArrowLeft size={16} /> Back to my tasks
      </Link>

      {task.status === 'changes_requested' && (
        <div className='alert-box danger mb-16'>
          <strong>
            <AlertTriangle size={16} /> The company asked for changes
          </strong>
          <p>{task.revision_feedback}</p>
        </div>
      )}

      <section className={'card task-hero time-' + (task.status === 'under_review' ? 'sent' : timeState)}>
        <div>
          <div className='badges'>
            <Badge status={task.status} text={task.status_label} />
            <span className='badge'>{task.category}</span>
          </div>
          <h2>{task.title}</h2>
          <p className='muted'>
            <Building2 size={14} /> {task.company_name}
          </p>
        </div>
        <div className='task-hero-side'>
          <strong className='review-amount'>{formatMoney(task.budget)}</strong>
          <span className='muted'>Deadline {formatDate(task.deadline)}</span>
          {['in_progress', 'changes_requested'].includes(task.status) && <Countdown endsAt={task.ends_at} />}
        </div>
      </section>

      <div className='task-buttons'>
        <button className='btn btn-dark' type='button' disabled={analyzing} onClick={analyze}>
          <Sparkles size={16} /> {analyzing ? 'The AI is analysing the task...' : plan ? 'Analyse again' : 'Analyse with AI'}
        </button>
        {plan && (
          <button
            className='btn btn-outline'
            type='button'
            onClick={() => downloadPdf(planPdfRef.current, 'plan-' + fileNameFrom(task.title) + '.pdf')}
          >
            <FileDown size={16} /> Download my plan (PDF)
          </button>
        )}
        <button
          className='btn btn-outline'
          type='button'
          onClick={() => downloadPdf(taskPdfRef.current, 'task-' + fileNameFrom(task.title) + '.pdf')}
        >
          <Download size={16} /> Download task (PDF)
        </button>
        <button className='btn btn-outline' type='button' onClick={() => setAskOpen(true)}>
          <MessageCircle size={16} /> Message the company
        </button>
        {task.can_send && (
          <button className='btn btn-primary' type='button' onClick={() => setSendOpen(true)}>
            <Send size={16} /> Send work
          </button>
        )}
      </div>

      <div className='review-layout'>
        <div className='review-main'>
          <section className='card'>
            <div className='card-body'>
              <section className='detail-block'>
                <h4>Description</h4>
                <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                  {task.description}
                </div>
              </section>
              <section className='detail-block'>
                <h4>Requirements</h4>
                <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                  {task.requirements || '-'}
                </div>
              </section>
              <section className='detail-block'>
                <h4>Expected deliverables</h4>
                <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                  {task.expected_deliverables || '-'}
                </div>
              </section>
              {task.workflow_instructions && (
                <section className='detail-block'>
                  <h4>Workflow instructions</h4>
                  <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                    {task.workflow_instructions}
                  </div>
                </section>
              )}
              {task.coding_example && (
                <section className='detail-block'>
                  <h4>Coding example</h4>
                  <pre className='code-block'>{task.coding_example}</pre>
                </section>
              )}
            </div>
          </section>

          {/* The AI plan */}
          {plan && (
            <section className='card plan-card'>
              <div className='card-head'>
                <div>
                  <h2>
                    <Sparkles size={18} /> Your plan
                  </h2>
                  <p>
                    Made by the AI on {formatDateTime(plan.generated_at)} · {plan.time_left} left at that time
                  </p>
                </div>
              </div>
              <div className='card-body'>
                <p className='plan-overview'>{plan.overview}</p>
                {plan.how_to_start.length > 0 && (
                  <>
                    <h4 className='mt-16'>How to start</h4>
                    <ol className='plan-list'>
                      {plan.how_to_start.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ol>
                  </>
                )}
                <h4 className='mt-16'>Steps</h4>
                <div className='plan-steps'>
                  {plan.steps.map((step, i) => (
                    <div className='plan-step' key={i}>
                      <span className='plan-num'>{i + 1}</span>
                      <div>
                        <strong>{step.title}</strong>
                        <p>{step.details}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <h4 className='mt-16'>Schedule</h4>
                <div className='plan-schedule'>
                  {plan.schedule.map((item, i) => (
                    <div className='plan-day' key={i}>
                      <span className='plan-day-label'>{item.label}</span>
                      <strong>{item.focus}</strong>
                      <ul>
                        {item.tasks.map((t, j) => (
                          <li key={j}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>

        <aside className='review-side'>
          <section className='card'>
            <div className='card-head'>
              <div>
                <h2>Skills and tools</h2>
              </div>
            </div>
            <div className='card-body'>
              <div className='chip-list'>
                {task.required_skills.map((s) => (
                  <span className='chip purple' key={s}>
                    {s}
                  </span>
                ))}
                {task.programming_languages.map((s) => (
                  <span className='chip' key={'lang-' + s}>
                    {s}
                  </span>
                ))}
                {task.required_tools.map((s) => (
                  <span className='chip' key={'tool-' + s}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {task.submission_description && (
            <section className='card'>
              <div className='card-head'>
                <div>
                  <h2>What you sent</h2>
                  <p>Sent {formatDateTime(task.submitted_at)}</p>
                </div>
              </div>
              <div className='card-body'>
                <div className='submission-box'>{task.submission_description}</div>
                <div className='mt-16'>
                  <FileList link={task.submission_link} files={task.submission_files} />
                </div>
              </div>
            </section>
          )}

          {task.company && (
            <section className='card'>
              <div className='card-head'>
                <div>
                  <h2>About the company</h2>
                </div>
              </div>
              <div className='card-body'>
                <strong>{task.company.name}</strong>
                <p className='muted'>{task.company.industry}</p>
                <p className='mt-8'>{task.company.description}</p>
              </div>
            </section>
          )}
        </aside>
      </div>

      {/* Hidden pages used to make the PDF files */}
      <div className='pdf-holder' aria-hidden='true'>
        <div ref={taskPdfRef}>
          <TaskPdf task={task} />
        </div>
        {plan && (
          <div ref={planPdfRef}>
            <PlanPdf task={task} plan={plan} />
          </div>
        )}
      </div>

      {askOpen && (
        <MessageModal
          to={task.company_id}
          toName={task.company_name}
          taskId={task.id}
          taskTitle={task.title}
          hint='Ask the company about the work...'
          messagesLink='/member/messages'
          onClose={() => setAskOpen(false)}
        />
      )}
      {sendOpen && <SendWorkModal task={task} onClose={() => setSendOpen(false)} onSent={afterSend} />}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default TaskDetail
