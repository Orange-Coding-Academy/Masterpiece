import axios from 'axios'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  CheckCircle2,
  ClipboardList,
  DoorOpen,
  ExternalLink,
  Eye,
  GraduationCap,
  Hourglass,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, getErrorMessage, getFieldErrors, todayDate } from '../../utils'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import ConfirmBox from '../../components/ConfirmBox'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import TagInput from '../../components/TagInput'
import Toast from '../../components/Toast'

const tabs = [
  { value: '', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
]

// The empty training form. Every field matches a column of the "trainings" table.
const emptyForm = {
  title: '',
  category_id: '',
  mode: 'onsite',
  location: '',
  duration_weeks: '',
  seats: 1,
  start_date: '',
  deadline: '',
  description: '',
  what_you_will_learn: '',
  requirements: '',
  status: 'open',
}

const modes = [
  { value: 'onsite', label: 'On-site', text: 'At your office' },
  { value: 'remote', label: 'Remote', text: 'Online only' },
  { value: 'hybrid', label: 'Hybrid', text: 'Office and online' },
]

// Training opportunities: the company posts them and chooses the students who applied.
const CompanyTrainings = () => {
  const token = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }
  const [searchParams, setSearchParams] = useSearchParams()

  // The list
  const [trainings, setTrainings] = useState([])
  const [meta, setMeta] = useState(null)
  const [stats, setStats] = useState(null)
  const [categories, setCategories] = useState([])
  const [canPublish, setCanPublish] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  // The form
  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [skills, setSkills] = useState([])
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  // Details, applicants and confirm boxes
  const [details, setDetails] = useState(null)
  const [deleteTraining, setDeleteTraining] = useState(null)
  const [answer, setAnswer] = useState(null) // { application, action: accept | reject | complete }
  const [note, setNote] = useState('')
  const [toast, setToast] = useState(null)

  const getTrainings = async () => {
    setLoading(true)
    try {
      const result = await axios.get(API_URL + '/company/trainings', {
        headers: headers,
        params: { status: status, search: search, page: page },
      })
      setTrainings(result.data.data.items)
      setMeta(result.data.data.meta)
      setStats(result.data.data.stats)
      setCategories(result.data.data.categories)
      setCanPublish(result.data.data.can_publish)
      setError('')
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getTrainings()
  }, [status, search, page])

  // A link like /company/trainings?view=5 (from a notification) opens that training.
  useEffect(() => {
    const viewId = searchParams.get('view')
    if (viewId) {
      openDetails(viewId)
      setSearchParams({})
    }
  }, [])

  const openDetails = async (id) => {
    try {
      const result = await axios.get(API_URL + '/company/trainings/' + id, { headers: headers })
      setDetails(result.data.data)
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  const openAddForm = () => {
    setForm({ ...emptyForm, deadline: todayDate(14) })
    setSkills([])
    setEditId(null)
    setErrors({})
    setFormOpen(true)
  }

  const openEditForm = (training) => {
    setForm({
      title: training.title,
      category_id: training.category_id || '',
      mode: training.mode,
      location: training.location || '',
      duration_weeks: training.duration_weeks,
      seats: training.seats,
      start_date: training.start_date || '',
      deadline: training.deadline || '',
      description: training.description || '',
      what_you_will_learn: training.what_you_will_learn || '',
      requirements: training.requirements || '',
      status: training.status,
    })
    setSkills(training.skills)
    setEditId(training.id)
    setErrors({})
    setDetails(null)
    setFormOpen(true)
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const saveTraining = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    const data = { ...form, skills: skills }
    try {
      let result
      if (editId) {
        result = await axios.put(API_URL + '/company/trainings/' + editId, data, { headers: headers })
      } else {
        result = await axios.post(API_URL + '/company/trainings', data, { headers: headers })
      }
      setToast({ type: 'success', text: result.data.message })
      setFormOpen(false)
      getTrainings()
    } catch (err) {
      setErrors(getFieldErrors(err))
      if (!err.response || err.response.status !== 422) {
        setToast({ type: 'error', text: getErrorMessage(err) })
      }
    }
    setSaving(false)
  }

  const removeTraining = async () => {
    setSaving(true)
    try {
      const result = await axios.delete(API_URL + '/company/trainings/' + deleteTraining.id, { headers: headers })
      setToast({ type: 'success', text: result.data.message })
      setDetails(null)
      getTrainings()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setDeleteTraining(null)
    setSaving(false)
  }

  // Accept, reject or complete one student.
  const answerApplication = async () => {
    setSaving(true)
    try {
      const result = await axios.post(
        API_URL + '/company/training-applications/' + answer.application.id + '/' + answer.action,
        { note: note },
        { headers: headers },
      )
      setToast({ type: 'success', text: result.data.message })
      openDetails(details.id)
      getTrainings()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setAnswer(null)
    setNote('')
    setSaving(false)
  }

  const answerTexts = {
    accept: {
      title: 'Accept this student?',
      button: 'Accept student',
      message: 'The student gets a notification with your email to contact you.',
    },
    reject: { title: 'Reject this application?', button: 'Reject', message: 'The student gets a notification.' },
    complete: {
      title: 'Did the student finish the training?',
      button: 'Mark as completed',
      message: 'The training is added to the student\u2019s portfolio and they get a notification.',
    },
  }

  return (
    <>
      <div className='page-intro'>
        <p>Free training opportunities for students. They are shown to students right away. Choose the students who applied.</p>
        <button
          className='btn btn-primary'
          type='button'
          onClick={openAddForm}
          disabled={!canPublish}
          title={canPublish ? '' : 'Your company must be approved first'}
        >
          <Plus size={18} /> Add training
        </button>
      </div>

      <section className='stats'>
        <div className='stat dark'>
          <span className='stat-icon'>
            <ClipboardList size={20} />
          </span>
          <div>
            <p className='stat-label'>Trainings</p>
            <p className='stat-value'>{stats ? stats.total : '-'}</p>
          </div>
        </div>
        <div className='stat'>
          <span className='stat-icon'>
            <DoorOpen size={20} />
          </span>
          <div>
            <p className='stat-label'>Open</p>
            <p className='stat-value'>{stats ? stats.open : '-'}</p>
          </div>
        </div>
        <div className='stat'>
          <span className='stat-icon'>
            <Hourglass size={20} />
          </span>
          <div>
            <p className='stat-label'>Waiting for your answer</p>
            <p className='stat-value'>{stats ? stats.pending : '-'}</p>
          </div>
        </div>
        <div className='stat'>
          <span className='stat-icon'>
            <GraduationCap size={20} />
          </span>
          <div>
            <p className='stat-label'>Trainees now</p>
            <p className='stat-value'>{stats ? stats.trainees : '-'}</p>
          </div>
        </div>
        <div className='stat'>
          <span className='stat-icon'>
            <CheckCircle2 size={20} />
          </span>
          <div>
            <p className='stat-label'>Completed</p>
            <p className='stat-value'>{stats ? stats.completed : '-'}</p>
          </div>
        </div>
      </section>

      <section className='card table-card'>
        <div className='toolbar'>
          <div className='tabs'>
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type='button'
                className={status === tab.value ? 'tab active' : 'tab'}
                onClick={() => {
                  setStatus(tab.value)
                  setPage(1)
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <input
            className='input'
            type='search'
            placeholder='Search by training title...'
            style={{ maxWidth: 260 }}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>

        <table className='data-table'>
          <thead>
            <tr>
              <th>Training</th>
              <th>Applicants</th>
              <th>Seats</th>
              <th>Apply by</th>
              <th>Status</th>
              <th className='text-right'>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan='6' className='table-message'>
                  Loading...
                </td>
              </tr>
            )}
            {!loading && error && (
              <tr>
                <td colSpan='6' className='table-message error'>
                  {error}
                </td>
              </tr>
            )}
            {!loading && !error && trainings.length === 0 && (
              <tr>
                <td colSpan='6' className='table-message'>
                  No trainings yet. Add your first training opportunity.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              trainings.map((training) => (
                <tr key={training.id}>
                  <td data-label='Training'>
                    <span className='cell-title'>{training.title}</span>
                    <small className='muted cell-sub'>
                      {training.category || 'No category'} · {training.mode_label} · {training.duration_weeks} weeks
                    </small>
                  </td>
                  <td data-label='Applicants'>
                    {training.applications_count}
                    {training.pending_count > 0 && <span className='badge warning ml-6'>{training.pending_count} new</span>}
                  </td>
                  <td data-label='Seats'>
                    {training.seats - training.seats_left} / {training.seats}
                  </td>
                  <td data-label='Apply by'>
                    {formatDate(training.deadline)}
                    {training.is_expired && <small className='muted cell-sub'>Ended</small>}
                  </td>
                  <td data-label='Status'>
                    <Badge status={training.status === 'open' && training.is_expired ? 'closed' : training.status} />
                  </td>
                  <td data-label='Actions' className='text-right'>
                    <div className='row-actions'>
                      <button
                        className='icon-action'
                        type='button'
                        title='View and choose students'
                        onClick={() => openDetails(training.id)}
                      >
                        <Eye size={17} />
                      </button>
                      <button className='icon-action' type='button' title='Edit' onClick={() => openEditForm(training)}>
                        <Pencil size={17} />
                      </button>
                      {training.can_delete && (
                        <button
                          className='icon-action danger'
                          type='button'
                          title='Delete'
                          onClick={() => setDeleteTraining(training)}
                        >
                          <Trash2 size={17} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <Pagination meta={meta} onChange={setPage} />
      </section>

      {/* Training details + the students who applied */}
      {details && (
        <Modal
          title={details.title}
          size='lg'
          onClose={() => setDetails(null)}
          footer={
            <>
              <button
                className='btn btn-outline'
                type='button'
                onClick={() => openEditForm(trainings.find((t) => t.id === details.id) || details)}
              >
                <Pencil size={16} /> Edit
              </button>
              <button className='btn btn-dark' type='button' onClick={() => setDetails(null)}>
                Close
              </button>
            </>
          }
        >
          <div className='training-detail'>
            <div className='mini-stats'>
              <div className='mini-stat dark'>
                <span>Applicants</span>
                <strong>{details.applications.length}</strong>
              </div>
              <div className='mini-stat'>
                <span>Seats taken</span>
                <strong>
                  {details.seats - details.seats_left} / {details.seats}
                </strong>
              </div>
              <div className='mini-stat'>
                <span>Apply by</span>
                <strong className='mini-stat-small'>{formatDate(details.deadline)}</strong>
              </div>
              <div className='mini-stat'>
                <span>Where</span>
                <strong className='mini-stat-small'>
                  {details.mode_label}
                  {details.location ? ' · ' + details.location : ''}
                </strong>
              </div>
            </div>

            {/* The students who applied */}
            <section className='td-section'>
              <h4 className='td-title'>
                Students who applied
                {details.pending_count > 0 && <span className='badge warning'>{details.pending_count} waiting</span>}
              </h4>
              {details.applications.length === 0 && <p className='td-empty'>No students applied yet.</p>}
              <div className='trainee-list'>
                {details.applications.map((application) => (
                  <article key={application.id} className={'trainee status-' + application.status}>
                    <div className='trainee-head'>
                      <Avatar
                        name={application.student ? application.student.name : '?'}
                        url={application.student && application.student.avatar_url}
                      />
                      <div className='trainee-name'>
                        <strong>{application.student && application.student.name}</strong>
                        <small>
                          {application.student &&
                            [application.student.university, application.student.major].filter(Boolean).join(' · ')}
                        </small>
                      </div>
                      <Badge status={application.status} text={application.status_label} />
                    </div>

                    <p className='trainee-text'>{application.cover_letter}</p>
                    {application.company_note && <p className='trainee-note'>Your note: {application.company_note}</p>}

                    <div className='trainee-links'>
                      {application.student && application.student.portfolio_url && (
                        <a className='chip purple' href={application.student.portfolio_url} target='_blank' rel='noreferrer'>
                          Portfolio <ExternalLink size={12} />
                        </a>
                      )}
                      {application.links.map((link) => (
                        <a key={link} className='chip' href={link} target='_blank' rel='noreferrer'>
                          {link.replace('https://', '')} <ExternalLink size={12} />
                        </a>
                      ))}
                      {application.student && (application.status === 'accepted' || application.status === 'completed') && (
                        <a className='chip' href={'mailto:' + application.student.email}>
                          {application.student.email}
                        </a>
                      )}
                    </div>

                    {(application.status === 'pending' ||
                      application.status === 'accepted' ||
                      application.status === 'completed') && (
                      <div className='trainee-actions'>
                        {application.status === 'pending' && (
                          <>
                            <button
                              className='btn btn-danger-soft btn-sm'
                              type='button'
                              onClick={() => setAnswer({ application, action: 'reject' })}
                            >
                              Reject
                            </button>
                            <button
                              className='btn btn-primary btn-sm'
                              type='button'
                              disabled={details.seats_left === 0}
                              title={details.seats_left === 0 ? 'All seats are taken' : ''}
                              onClick={() => setAnswer({ application, action: 'accept' })}
                            >
                              Accept
                            </button>
                          </>
                        )}
                        {application.status === 'accepted' && (
                          <button
                            className='btn btn-dark btn-sm'
                            type='button'
                            onClick={() => setAnswer({ application, action: 'complete' })}
                          >
                            <CheckCircle2 size={14} /> Finished the training
                          </button>
                        )}
                        {application.status === 'completed' && (
                          <small className='muted'>Finished on {formatDate(application.completed_at)}</small>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>

            {/* About the training */}
            <section className='td-section'>
              <h4 className='td-title'>About the training</h4>
              <div className='td-box'>
                <p>{details.description}</p>
              </div>
              {details.what_you_will_learn && (
                <div className='td-box'>
                  <strong>What students will learn</strong>
                  <p>{details.what_you_will_learn}</p>
                </div>
              )}
              {details.requirements && (
                <div className='td-box'>
                  <strong>Who can apply</strong>
                  <p>{details.requirements}</p>
                </div>
              )}
              {details.skills.length > 0 && (
                <div className='td-box'>
                  <strong>Skills</strong>
                  <div className='chip-list'>
                    {details.skills.map((s) => (
                      <span className='chip purple' key={s}>
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        </Modal>
      )}

      {/* Add / edit form */}
      {formOpen && (
        <Modal
          title={editId ? 'Edit training' : 'Add a training'}
          size='lg'
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button className='btn btn-outline' type='button' onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button className='btn btn-primary' type='submit' form='training-form' disabled={saving}>
                {saving ? 'Saving...' : editId ? 'Save changes' : 'Publish training'}
              </button>
            </>
          }
        >
          <form id='training-form' className='form-grid' onSubmit={saveTraining}>
            <h4 className='form-section'>Basic information</h4>
            <div className={errors.title ? 'field has-error' : 'field'}>
              <label className='label'>Training title</label>
              <input
                className='input'
                name='title'
                placeholder='e.g. Front-end Developer Internship'
                value={form.title}
                onChange={handleChange}
              />
              <p className='field-error'>{errors.title}</p>
            </div>
            <div className='form-grid cols-2'>
              <div className={errors.category_id ? 'field has-error' : 'field'}>
                <label className='label'>
                  Category <span className='optional'>Optional</span>
                </label>
                <select className='select' name='category_id' value={form.category_id} onChange={handleChange}>
                  <option value=''>Choose a category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <p className='field-error'>{errors.category_id}</p>
              </div>
              <div className={errors.seats ? 'field has-error' : 'field'}>
                <label className='label'>Seats (students)</label>
                <input
                  className='input'
                  type='number'
                  min='1'
                  max='100'
                  name='seats'
                  value={form.seats}
                  onChange={handleChange}
                />
                <p className='field-error'>{errors.seats}</p>
              </div>
            </div>

            <div className='field'>
              <label className='label'>Where is the training?</label>
              <div className='choice-row'>
                {modes.map((m) => (
                  <label key={m.value} className={form.mode === m.value ? 'choice active' : 'choice'}>
                    <input type='radio' name='mode' value={m.value} checked={form.mode === m.value} onChange={handleChange} />
                    <span>
                      <strong>{m.label}</strong>
                      <small>{m.text}</small>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            {form.mode !== 'remote' && (
              <div className={errors.location ? 'field has-error' : 'field'}>
                <label className='label'>City</label>
                <input className='input' name='location' placeholder='e.g. Amman' value={form.location} onChange={handleChange} />
                <p className='field-error'>{errors.location}</p>
              </div>
            )}

            <div className='form-grid cols-2'>
              <div className={errors.duration_weeks ? 'field has-error' : 'field'}>
                <label className='label'>Duration (weeks)</label>
                <input
                  className='input'
                  type='number'
                  min='1'
                  max='52'
                  name='duration_weeks'
                  value={form.duration_weeks}
                  onChange={handleChange}
                />
                <p className='field-error'>{errors.duration_weeks}</p>
              </div>
              <div className={errors.deadline ? 'field has-error' : 'field'}>
                <label className='label'>Last day to apply</label>
                <input
                  className='input'
                  type='date'
                  min={todayDate(0)}
                  name='deadline'
                  value={form.deadline}
                  onChange={handleChange}
                />
                <p className='field-error'>{errors.deadline}</p>
              </div>
              <div className={errors.start_date ? 'field has-error' : 'field'}>
                <label className='label'>
                  Start date <span className='optional'>Optional</span>
                </label>
                <input className='input' type='date' name='start_date' value={form.start_date} onChange={handleChange} />
                <p className='field-error'>{errors.start_date}</p>
              </div>
              {editId && (
                <div className='field'>
                  <label className='label'>Status</label>
                  <select className='select' name='status' value={form.status} onChange={handleChange}>
                    <option value='open'>Open: students can apply</option>
                    <option value='closed'>Closed: no new applications</option>
                  </select>
                </div>
              )}
            </div>

            <h4 className='form-section'>About the training</h4>
            <div className={errors.description ? 'field has-error' : 'field'}>
              <label className='label'>Description</label>
              <textarea
                className='textarea'
                rows='4'
                name='description'
                placeholder='What the trainees will do with your team (at least 30 characters).'
                value={form.description}
                onChange={handleChange}
              ></textarea>
              <p className='field-error'>{errors.description}</p>
            </div>
            <div className={errors.what_you_will_learn ? 'field has-error' : 'field'}>
              <label className='label'>
                What students will learn <span className='optional'>Optional · one point per line</span>
              </label>
              <textarea
                className='textarea'
                rows='3'
                name='what_you_will_learn'
                value={form.what_you_will_learn}
                onChange={handleChange}
              ></textarea>
              <p className='field-error'>{errors.what_you_will_learn}</p>
            </div>
            <div className={errors.requirements ? 'field has-error' : 'field'}>
              <label className='label'>
                Who can apply <span className='optional'>Optional</span>
              </label>
              <textarea
                className='textarea'
                rows='3'
                name='requirements'
                placeholder='e.g. Students in their last year, basic JavaScript'
                value={form.requirements}
                onChange={handleChange}
              ></textarea>
              <p className='field-error'>{errors.requirements}</p>
            </div>
            <div className={errors.skills ? 'field has-error' : 'field'}>
              <label className='label'>
                Skills <span className='optional'>Optional · they go to the student's portfolio at the end</span>
              </label>
              <TagInput items={skills} setItems={setSkills} listId='training-skill-list' placeholder='e.g. React' />
              <p className='field-error'>{errors.skills}</p>
            </div>
          </form>
        </Modal>
      )}

      {answer && (
        <div className='modal-root open'>
          <div className='modal-overlay' onClick={() => setAnswer(null)}></div>
          <div className='modal size-sm' role='dialog' aria-modal='true'>
            <div className='modal-body form-grid'>
              <h3>{answerTexts[answer.action].title}</h3>
              <p className='muted'>
                {answer.application.student && answer.application.student.name}. {answerTexts[answer.action].message}
              </p>
              <div className='field'>
                <label className='label'>
                  Note to the student <span className='optional'>Optional</span>
                </label>
                <textarea className='textarea' rows='3' value={note} onChange={(e) => setNote(e.target.value)}></textarea>
              </div>
            </div>
            <div className='modal-footer'>
              <button className='btn btn-outline' type='button' onClick={() => setAnswer(null)}>
                Cancel
              </button>
              <button
                className={answer.action === 'reject' ? 'btn btn-danger' : 'btn btn-primary'}
                type='button'
                disabled={saving}
                onClick={answerApplication}
              >
                {saving ? 'Saving...' : answerTexts[answer.action].button}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTraining && (
        <ConfirmBox
          title={'Delete "' + deleteTraining.title + '"?'}
          message='The training and its applications will be deleted. Students who applied will get a notification.'
          confirmText='Delete training'
          danger
          loading={saving}
          onConfirm={removeTraining}
          onCancel={() => setDeleteTraining(null)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default CompanyTrainings
