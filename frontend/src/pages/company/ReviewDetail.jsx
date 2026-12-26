import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CreditCard, MessageCircle, Plus, RotateCcw, Sparkles, X } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDateTime, formatMoney, getErrorMessage, getFieldErrors, scoreColor } from '../../utils'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import FileList from '../../components/FileList'
import MessageModal from '../../components/MessageModal'
import Modal from '../../components/Modal'
import Toast from '../../components/Toast'

const verdicts = {
  meets: 'Meets the requirements',
  partially_meets: 'Partly meets the requirements',
  does_not_meet: 'Does not meet the requirements',
}

const checkNames = { met: 'Done', partial: 'Partly', missing: 'Missing' }

/*
 * One submitted task:
 *  - left: the student's work (text, link, files) and what the company asked for
 *  - right: the AI review and the decision (approve & pay / request changes)
 */
const ReviewDetail = () => {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const token = localStorage.getItem('token')

  const [task, setTask] = useState(null)
  const [error, setError] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [paying, setPaying] = useState(false)
  const [changesOpen, setChangesOpen] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [feedbackError, setFeedbackError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)
  const [messageOpen, setMessageOpen] = useState(false)

  useEffect(() => {
    const getTask = async () => {
      try {
        const result = await axios.get(API_URL + '/company/reviews/' + id, { headers: { Authorization: `Bearer ${token}` } })
        setTask(result.data.data)
      } catch (err) {
        setError(getErrorMessage(err))
      }
    }
    getTask()
    // The company came back from Stripe without paying.
    if (searchParams.get('payment') === 'cancelled') {
      setToast({ type: 'error', text: 'The payment was cancelled. Nothing was charged.' })
    }
  }, [id])

  // Ask the AI to check the work.
  const analyze = async () => {
    setAnalyzing(true)
    try {
      const result = await axios.post(
        API_URL + '/company/reviews/' + id + '/analyze',
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setTask(result.data.data)
      setToast({ type: 'success', text: result.data.message })
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setAnalyzing(false)
  }

  // Go to the Stripe page. Stripe sends the company back to /company/payments/result after paying.
  const approveAndPay = async () => {
    setPaying(true)
    try {
      const result = await axios.post(
        API_URL + '/company/reviews/' + id + '/pay',
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      )
      window.location.href = result.data.data.checkout_url
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
      setPaying(false)
    }
  }

  const requestChanges = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFeedbackError('')
    try {
      const result = await axios.post(
        API_URL + '/company/reviews/' + id + '/changes',
        { feedback: feedback },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setTask(result.data.data)
      setChangesOpen(false)
      setToast({ type: 'success', text: result.data.message })
    } catch (err) {
      setFeedbackError(getFieldErrors(err).feedback || getErrorMessage(err))
    }
    setSaving(false)
  }

  // Add one AI suggestion to the changes text.
  const addSuggestion = (text) => {
    if (feedback) setFeedback(feedback + '\n- ' + text)
    else setFeedback('- ' + text)
  }

  if (error) return <div className='form-alert'>{error}</div>
  if (!task) return <p className='muted'>Loading the submitted work...</p>

  const ai = task.ai

  return (
    <>
      <Link to='/company/reviews' className='back-link mb-16'>
        <ArrowLeft size={16} /> Back to task review
      </Link>

      <section className='card review-head'>
        <div>
          <h2>{task.title}</h2>
          <p className='muted'>
            {task.category || 'No category'} · sent {formatDateTime(task.submitted_at)}
          </p>
        </div>
        <div className='review-head-side'>
          <Badge status={task.status} text={task.status_label} />
          <strong className='review-amount'>{formatMoney(task.budget)}</strong>
        </div>
      </section>

      <div className='review-layout'>
        {/* Left side */}
        <div className='review-main'>
          <section className='card'>
            <div className='card-body'>
              <div className='detail-header' style={{ marginBottom: 0 }}>
                <Avatar name={task.student.name} url={task.student.avatar_url} size='lg' />
                <div>
                  <h3>{task.student.name}</h3>
                  <p className='sub'>
                    {task.student.university || 'Student'} · {task.student.email}
                  </p>
                </div>
                {task.student.id && (
                  <button className='btn btn-outline btn-sm ml-auto' type='button' onClick={() => setMessageOpen(true)}>
                    <MessageCircle size={16} /> Message the student
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className='card'>
            <div className='card-head'>
              <div>
                <h2>The student's work</h2>
                <p>The description, the link and the files the student sent.</p>
              </div>
            </div>
            <div className='card-body'>
              <div className='submission-box'>{task.submission || 'No description was sent.'}</div>
              <h4 className='mt-16 mb-8'>Link and files</h4>
              <FileList link={task.submission_link} files={task.submission_files} />
            </div>
          </section>

          <section className='card'>
            <div className='card-head'>
              <div>
                <h2>What you asked for</h2>
                <p>The AI compares the work with these requirements.</p>
              </div>
            </div>
            <div className='card-body'>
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
              <section className='detail-block'>
                <h4>Description</h4>
                <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                  {task.description}
                </div>
              </section>
              {task.required_skills.length > 0 && (
                <section className='detail-block'>
                  <h4>Required skills</h4>
                  <div className='chip-list'>
                    {task.required_skills.map((s) => (
                      <span className='chip purple' key={s}>
                        {s}
                      </span>
                    ))}
                  </div>
                </section>
              )}
              {task.revision_feedback && (
                <section className='detail-block'>
                  <h4>Changes you asked for before</h4>
                  <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                    {task.revision_feedback}
                  </div>
                </section>
              )}
            </div>
          </section>
        </div>

        {/* Right side */}
        <aside className='review-side'>
          <section className='card ai-card'>
            <div className='card-head'>
              <div>
                <h2>
                  <Sparkles size={18} /> AI review
                </h2>
                <p>How well the work matches your requirements.</p>
              </div>
            </div>
            <div className='card-body'>
              {!ai && (
                <div className='ai-empty'>
                  <p>
                    The AI has not checked this work yet. It reads the description, the code files, the zip files, the PDF files
                    and the GitHub link.
                  </p>
                  {task.can_review && (
                    <button className='btn btn-dark btn-block' type='button' disabled={analyzing} onClick={analyze}>
                      <Sparkles size={16} /> {analyzing ? 'Analysing... (this can take a minute)' : 'Analyse with AI'}
                    </button>
                  )}
                </div>
              )}

              {ai && (
                <>
                  <div className={'score-ring ' + scoreColor(ai.score)} style={{ '--score': ai.score }}>
                    <span>
                      <strong>{ai.score}%</strong>
                      <small>match</small>
                    </span>
                  </div>
                  <p className={'verdict ' + scoreColor(ai.score)}>{verdicts[ai.verdict]}</p>
                  {ai.summary && <p className='ai-summary'>{ai.summary}</p>}

                  {/* Each requirement one by one */}
                  {ai.requirements_check && ai.requirements_check.length > 0 && (
                    <div className='ai-checks'>
                      <h4>Requirement by requirement</h4>
                      {ai.requirements_check.map((check, index) => (
                        <div className='ai-check' key={index}>
                          <div className='ai-check-top'>
                            <strong>{check.requirement}</strong>
                            <Badge status={check.status} text={checkNames[check.status]} />
                          </div>
                          {check.note && <p className='muted'>{check.note}</p>}
                        </div>
                      ))}
                    </div>
                  )}

                  {ai.met_requirements.length > 0 && (
                    <div className='ai-list good'>
                      <h4>Covered</h4>
                      <ul>
                        {ai.met_requirements.map((item, i) => (
                          <li key={i}>
                            <Check size={14} /> {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {ai.missing_requirements.length > 0 && (
                    <div className='ai-list low'>
                      <h4>Missing or weak</h4>
                      <ul>
                        {ai.missing_requirements.map((item, i) => (
                          <li key={i}>
                            <X size={14} /> {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {ai.suggestions.length > 0 && (
                    <div className='ai-list'>
                      <h4>You could ask for</h4>
                      <ul>
                        {ai.suggestions.map((item, i) => (
                          <li key={i}>
                            <ArrowRight size={14} /> {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Which files the AI read */}
                  {ai.files_checked && ai.files_checked.length > 0 && (
                    <div className='ai-list'>
                      <h4>Files the AI checked ({ai.files_checked.length})</h4>
                      <ul>
                        {ai.files_checked.map((name, i) => (
                          <li key={i} className='mono'>
                            {name}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {ai.files_skipped && ai.files_skipped.length > 0 && (
                    <div className='ai-list low'>
                      <h4>Not checked</h4>
                      <ul>
                        {ai.files_skipped.map((name, i) => (
                          <li key={i}>{name}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className='hint'>
                    Checked {formatDateTime(ai.reviewed_at)}. The AI helps you decide; the final decision is yours.
                  </p>
                  {task.can_review && (
                    <button className='btn btn-ghost btn-sm' type='button' disabled={analyzing} onClick={analyze}>
                      <RotateCcw size={14} /> {analyzing ? 'Analysing...' : 'Check again'}
                    </button>
                  )}
                </>
              )}
            </div>
          </section>

          {task.can_review && (
            <section className='card decision-card'>
              <div className='card-body'>
                <h3>Your decision</h3>
                <p className='muted'>
                  Approve the work to pay {formatMoney(task.budget)} with Stripe, or send it back to the student with the changes
                  you need.
                </p>
                <button className='btn btn-primary btn-lg btn-block' type='button' disabled={paying} onClick={approveAndPay}>
                  <CreditCard size={18} /> {paying ? 'Opening Stripe...' : 'Approve & pay ' + formatMoney(task.budget)}
                </button>
                <button className='btn btn-outline btn-block mt-8' type='button' onClick={() => setChangesOpen(true)}>
                  <RotateCcw size={16} /> Request changes
                </button>
              </div>
            </section>
          )}

          {(task.status === 'completed' || task.status === 'awaiting_admin_approval') && (
            <section className='card decision-card done'>
              <div className='card-body'>
                <h3>
                  <CheckCircle2 size={18} /> Approved and paid
                </h3>
                <p className='muted'>
                  {task.payment
                    ? 'You paid ' + formatMoney(task.payment.amount) + ' on ' + formatDateTime(task.payment.received_at) + '.'
                    : 'This task is completed.'}
                  {task.status === 'awaiting_admin_approval' ? ' TaskBridge will now send the money to the student.' : ''}
                </p>
              </div>
            </section>
          )}

          {task.status === 'changes_requested' && (
            <section className='card decision-card'>
              <div className='card-body'>
                <h3>Waiting for the student</h3>
                <p className='muted'>You asked for changes. The task comes back here when the student sends the new version.</p>
              </div>
            </section>
          )}
        </aside>
      </div>

      {changesOpen && (
        <Modal
          title='Request changes'
          onClose={() => setChangesOpen(false)}
          footer={
            <>
              <button className='btn btn-outline' type='button' onClick={() => setChangesOpen(false)}>
                Cancel
              </button>
              <button className='btn btn-dark' type='submit' form='changes-form' disabled={saving}>
                {saving ? 'Sending...' : 'Send to the student'}
              </button>
            </>
          }
        >
          <form id='changes-form' onSubmit={requestChanges}>
            <div className={feedbackError ? 'field has-error' : 'field'}>
              <label className='label'>What should the student change?</label>
              <textarea
                className='textarea'
                rows='6'
                placeholder='e.g. Please add the PNG version of the logo.'
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
              ></textarea>
              <p className='field-error'>{feedbackError}</p>
            </div>
            {ai && ai.suggestions.length > 0 && (
              <div className='mt-16'>
                <p className='hint'>Ideas from the AI review (click to add):</p>
                <div className='chip-list mt-8'>
                  {ai.suggestions.map((s, i) => (
                    <button key={i} type='button' className='chip chip-add' onClick={() => addSuggestion(s)}>
                      <Plus size={12} /> {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        </Modal>
      )}

      {messageOpen && (
        <MessageModal
          to={task.student.id}
          toName={task.student.name}
          taskId={task.id}
          taskTitle={task.title}
          messagesLink='/company/messages'
          onClose={() => setMessageOpen(false)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default ReviewDetail
