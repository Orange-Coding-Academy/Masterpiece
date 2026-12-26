import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardCheck, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { API_URL } from '../../config'
import { formatDate, formatMoney, getErrorMessage, getFieldErrors, todayDate } from '../../utils'
import Badge from '../../components/Badge'
import ConfirmBox from '../../components/ConfirmBox'
import FileList from '../../components/FileList'
import MessageModal from '../../components/MessageModal'
import Modal from '../../components/Modal'
import Pagination from '../../components/Pagination'
import TagInput from '../../components/TagInput'
import Toast from '../../components/Toast'

// The filter tabs on top of the list.
const tabs = [
  { value: '', label: 'All', countKey: 'all' },
  { value: 'draft', label: 'Drafts', countKey: 'draft' },
  { value: 'open', label: 'Open', countKey: 'open' },
  { value: 'in_progress', label: 'In progress', countKey: 'in_progress' },
  { value: 'under_review', label: 'Under review', countKey: 'under_review' },
  { value: 'changes_requested', label: 'Changes requested', countKey: 'changes_requested' },
  { value: 'awaiting_admin_approval', label: 'Paid', countKey: 'awaiting_admin_approval' },
  { value: 'completed', label: 'Completed', countKey: 'completed' },
]

// The empty task form. Every field matches a column of the "tasks" table.
const emptyForm = {
  title: '',
  category_id: '',
  description: '',
  requirements: '',
  expected_deliverables: '',
  budget: '',
  deadline: '',
  estimated_days: '',
  workflow_instructions: '',
  coding_example: '',
  status: 'open',
}

const CompanyTasks = () => {
  const token = localStorage.getItem('token')

  // The list
  const [tasks, setTasks] = useState([])
  const [meta, setMeta] = useState(null)
  const [counts, setCounts] = useState({})
  const [canPublish, setCanPublish] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  // Categories and skills for the form
  const [categories, setCategories] = useState([])
  const [skillOptions, setSkillOptions] = useState([])

  // The form
  const [formOpen, setFormOpen] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [skills, setSkills] = useState([])
  const [tools, setTools] = useState([])
  const [languages, setLanguages] = useState([])
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const [details, setDetails] = useState(null)
  const [deleteTask, setDeleteTask] = useState(null)
  const [toast, setToast] = useState(null)
  const [askCategory, setAskCategory] = useState(false)

  const getTasks = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await axios.get(API_URL + '/company/tasks', {
        headers: { Authorization: `Bearer ${token}` },
        params: { status: status, search: search, page: page },
      })
      setTasks(result.data.data.items)
      setMeta(result.data.data.meta)
      setCounts(result.data.data.counts)
      setCanPublish(result.data.data.can_publish)
    } catch (err) {
      setError(getErrorMessage(err))
    }
    setLoading(false)
  }

  useEffect(() => {
    getTasks()
  }, [status, search, page])

  // Load the categories and skills one time.
  useEffect(() => {
    const getOptions = async () => {
      try {
        const result = await axios.get(API_URL + '/company/tasks/options', { headers: { Authorization: `Bearer ${token}` } })
        setCategories(result.data.data.categories)
        setSkillOptions(result.data.data.skills)
      } catch (err) {
        console.log(err)
      }
    }
    getOptions()
  }, [])

  const getTask = async (id) => {
    const result = await axios.get(API_URL + '/company/tasks/' + id, { headers: { Authorization: `Bearer ${token}` } })
    return result.data.data
  }

  const openDetails = async (id) => {
    try {
      setDetails(await getTask(id))
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  const openAddForm = () => {
    setEditId(null)
    setForm(emptyForm)
    setSkills([])
    setTools([])
    setLanguages([])
    setErrors({})
    setFormOpen(true)
  }

  // Fill the form with the task information.
  const openEditForm = async (id) => {
    try {
      const task = await getTask(id)
      setForm({
        title: task.title,
        category_id: task.category_id || '',
        description: task.description || '',
        requirements: task.requirements || '',
        expected_deliverables: task.expected_deliverables || '',
        budget: task.budget,
        deadline: task.deadline || '',
        estimated_days: task.estimated_days || '',
        workflow_instructions: task.workflow_instructions || '',
        coding_example: task.coding_example || '',
        status: task.status === 'draft' ? 'draft' : 'open',
      })
      setSkills(task.required_skills)
      setTools(task.required_tools)
      setLanguages(task.programming_languages)
      setEditId(id)
      setErrors({})
      setDetails(null)
      setFormOpen(true)
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const saveTask = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    const data = { ...form, required_skills: skills, required_tools: tools, programming_languages: languages }
    try {
      let result
      if (editId) {
        result = await axios.put(API_URL + '/company/tasks/' + editId, data, { headers: { Authorization: `Bearer ${token}` } })
      } else {
        result = await axios.post(API_URL + '/company/tasks', data, { headers: { Authorization: `Bearer ${token}` } })
      }
      setToast({ type: 'success', text: result.data.message })
      setFormOpen(false)
      getTasks()
    } catch (err) {
      setErrors(getFieldErrors(err))
      if (!err.response || err.response.status !== 422) {
        setToast({ type: 'error', text: getErrorMessage(err) })
      }
    }
    setSaving(false)
  }

  const removeTask = async () => {
    setSaving(true)
    try {
      const result = await axios.delete(API_URL + '/company/tasks/' + deleteTask.id, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setToast({ type: 'success', text: result.data.message })
      setDetails(null)
      getTasks()
    } catch (err) {
      setToast({ type: 'error', text: getErrorMessage(err) })
    }
    setDeleteTask(null)
    setSaving(false)
  }

  return (
    <>
      <div className='page-intro'>
        <p>
          All the tasks your company published. You can edit or delete a task while it is open and no student has been accepted.
        </p>
        <button
          className='btn btn-primary'
          type='button'
          onClick={openAddForm}
          disabled={!canPublish}
          title={canPublish ? '' : 'Your company must be approved first'}
        >
          <Plus size={18} /> Add new task
        </button>
      </div>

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
                <span className='tab-count'>{counts[tab.countKey] || 0}</span>
              </button>
            ))}
          </div>
          <input
            className='input'
            type='search'
            placeholder='Search by task title...'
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
              <th>Task</th>
              <th className='text-right'>Budget</th>
              <th>Applications</th>
              <th>Student</th>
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
            {!loading && !error && tasks.length === 0 && (
              <tr>
                <td colSpan='6' className='table-message'>
                  No tasks here yet.
                </td>
              </tr>
            )}
            {!loading &&
              !error &&
              tasks.map((task) => (
                <tr key={task.id}>
                  <td data-label='Task'>
                    <span className='cell-title'>{task.title}</span>
                    <small className='muted cell-sub'>
                      {task.category || 'No category'} · deadline {formatDate(task.deadline)}
                    </small>
                  </td>
                  <td data-label='Budget' className='text-right'>
                    <span className='money'>{formatMoney(task.budget)}</span>
                  </td>
                  <td data-label='Applications'>{task.applications_count}</td>
                  <td data-label='Student'>{task.assigned_student || <span className='muted'>Not chosen yet</span>}</td>
                  <td data-label='Status'>
                    <Badge status={task.status} text={task.status_label} />
                  </td>
                  <td data-label='Actions' className='text-right'>
                    <div className='row-actions'>
                      <button className='icon-action' type='button' title='View' onClick={() => openDetails(task.id)}>
                        <Eye size={17} />
                      </button>
                      {task.can_edit && (
                        <>
                          <button className='icon-action' type='button' title='Edit' onClick={() => openEditForm(task.id)}>
                            <Pencil size={17} />
                          </button>
                          <button className='icon-action danger' type='button' title='Delete' onClick={() => setDeleteTask(task)}>
                            <Trash2 size={17} />
                          </button>
                        </>
                      )}
                      {task.status === 'under_review' && (
                        <Link className='icon-action primary' to={'/company/reviews/' + task.id} title='Review the work'>
                          <ClipboardCheck size={17} />
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <Pagination meta={meta} onChange={setPage} />
      </section>

      {/* Task details */}
      {details && (
        <Modal
          title={details.title}
          size='lg'
          onClose={() => setDetails(null)}
          footer={
            <>
              {details.can_edit && (
                <>
                  <button
                    className='btn btn-danger-soft'
                    type='button'
                    style={{ marginRight: 'auto' }}
                    onClick={() => setDeleteTask(details)}
                  >
                    <Trash2 size={16} /> Delete
                  </button>
                  <button className='btn btn-outline' type='button' onClick={() => openEditForm(details.id)}>
                    <Pencil size={16} /> Edit
                  </button>
                </>
              )}
              <Link className='btn btn-outline' to='/company/applications'>
                Applications
              </Link>
              <button className='btn btn-dark' type='button' onClick={() => setDetails(null)}>
                Close
              </button>
            </>
          }
        >
          <div className='mini-stats'>
            <div className='mini-stat dark'>
              <span>Budget</span>
              <strong>{formatMoney(details.budget)}</strong>
            </div>
            <div className='mini-stat'>
              <span>Applications</span>
              <strong>{details.applications_count}</strong>
            </div>
            <div className='mini-stat'>
              <span>Deadline</span>
              <strong style={{ fontSize: 16 }}>{formatDate(details.deadline)}</strong>
            </div>
            <div className='mini-stat'>
              <span>Status</span>
              <strong style={{ fontSize: 16 }}>{details.status_label}</strong>
            </div>
          </div>

          <dl className='detail-grid'>
            <div className='detail-item'>
              <dt>Category</dt>
              <dd>{details.category || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Estimated days</dt>
              <dd>{details.estimated_days || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Student</dt>
              <dd>{details.assigned_student || 'Not chosen yet'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Published</dt>
              <dd>{formatDate(details.created_at)}</dd>
            </div>
            <div className='detail-item wide'>
              <dt>Required skills</dt>
              <dd>
                <div className='chip-list'>
                  {details.required_skills.length === 0 && '-'}
                  {details.required_skills.map((s) => (
                    <span className='chip purple' key={s}>
                      {s}
                    </span>
                  ))}
                </div>
              </dd>
            </div>
            <div className='detail-item'>
              <dt>Required tools</dt>
              <dd>{details.required_tools.join(', ') || '-'}</dd>
            </div>
            <div className='detail-item'>
              <dt>Programming languages</dt>
              <dd>{details.programming_languages.join(', ') || '-'}</dd>
            </div>
          </dl>

          <section className='detail-block'>
            <h4>Description</h4>
            <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
              {details.description}
            </div>
          </section>
          <section className='detail-block'>
            <h4>Requirements</h4>
            <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
              {details.requirements}
            </div>
          </section>
          <section className='detail-block'>
            <h4>Expected deliverables</h4>
            <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
              {details.expected_deliverables}
            </div>
          </section>
          {details.workflow_instructions && (
            <section className='detail-block'>
              <h4>Workflow instructions</h4>
              <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                {details.workflow_instructions}
              </div>
            </section>
          )}
          {details.coding_example && (
            <section className='detail-block'>
              <h4>Coding example</h4>
              <pre className='code-block'>{details.coding_example}</pre>
            </section>
          )}
          {details.submission_description && (
            <section className='detail-block'>
              <h4>Student's work</h4>
              <div className='detail-text' style={{ whiteSpace: 'pre-line' }}>
                {details.submission_description}
              </div>
              <FileList link={details.submission_link} files={details.submission_files} />
            </section>
          )}
        </Modal>
      )}

      {/* Add / edit form */}
      {formOpen && (
        <Modal
          title={editId ? 'Edit task' : 'Add a new task'}
          size='lg'
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button className='btn btn-outline' type='button' onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button className='btn btn-primary' type='submit' form='task-form' disabled={saving}>
                {saving ? 'Saving...' : form.status === 'draft' ? 'Save draft' : editId ? 'Save changes' : 'Publish task'}
              </button>
            </>
          }
        >
          <form id='task-form' className='form-grid' onSubmit={saveTask}>
            <h4 className='form-section'>Basic information</h4>
            <div className={errors.title ? 'field has-error' : 'field'}>
              <label className='label'>Task title</label>
              <input
                className='input'
                name='title'
                placeholder='e.g. Design a logo for a coffee shop'
                value={form.title}
                onChange={handleChange}
              />
              <p className='field-error'>{errors.title}</p>
            </div>

            <div className='form-grid cols-2'>
              <div className={errors.category_id ? 'field has-error' : 'field'}>
                <label className='label'>Category</label>
                <select className='select' name='category_id' value={form.category_id} onChange={handleChange}>
                  <option value=''>Choose a category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <p className='field-error'>{errors.category_id}</p>
                <p className='hint'>
                  Not in the list?{' '}
                  <button type='button' className='link-btn' onClick={() => setAskCategory(true)}>
                    Ask the admin to add a category
                  </button>
                </p>
              </div>
              <div className={errors.budget ? 'field has-error' : 'field'}>
                <label className='label'>Budget ({localStorage.getItem('currency') || 'JOD'})</label>
                <input
                  className='input'
                  type='number'
                  min='5'
                  step='0.01'
                  name='budget'
                  value={form.budget}
                  onChange={handleChange}
                />
                <p className='field-error'>{errors.budget}</p>
              </div>
              <div className={errors.deadline ? 'field has-error' : 'field'}>
                <label className='label'>Deadline</label>
                <input
                  className='input'
                  type='date'
                  min={todayDate(1)}
                  name='deadline'
                  value={form.deadline}
                  onChange={handleChange}
                />
                <p className='field-error'>{errors.deadline}</p>
              </div>
              <div className={errors.estimated_days ? 'field has-error' : 'field'}>
                <label className='label'>
                  Estimated days <span className='optional'>Optional</span>
                </label>
                <input
                  className='input'
                  type='number'
                  min='1'
                  max='365'
                  name='estimated_days'
                  value={form.estimated_days}
                  onChange={handleChange}
                />
                <p className='field-error'>{errors.estimated_days}</p>
              </div>
            </div>

            <h4 className='form-section'>What the student must do</h4>
            <div className={errors.description ? 'field has-error' : 'field'}>
              <label className='label'>Description</label>
              <textarea
                className='textarea'
                rows='4'
                name='description'
                placeholder='Explain the task in a few sentences (at least 30 characters).'
                value={form.description}
                onChange={handleChange}
              ></textarea>
              <p className='field-error'>{errors.description}</p>
            </div>
            <div className={errors.requirements ? 'field has-error' : 'field'}>
              <label className='label'>Requirements</label>
              <textarea
                className='textarea'
                rows='4'
                name='requirements'
                placeholder={
                  'Write each requirement on a new line, for example:\n- Responsive design\n- Contact form with validation'
                }
                value={form.requirements}
                onChange={handleChange}
              ></textarea>
              <p className='hint'>The AI review checks the student's work against these requirements, so write them clearly.</p>
              <p className='field-error'>{errors.requirements}</p>
            </div>
            <div className={errors.expected_deliverables ? 'field has-error' : 'field'}>
              <label className='label'>Expected deliverables</label>
              <textarea
                className='textarea'
                rows='3'
                name='expected_deliverables'
                placeholder='e.g. Source code (zip or GitHub link) and a short README'
                value={form.expected_deliverables}
                onChange={handleChange}
              ></textarea>
              <p className='field-error'>{errors.expected_deliverables}</p>
            </div>

            <h4 className='form-section'>Skills and tools</h4>
            <div className={errors.required_skills ? 'field has-error' : 'field'}>
              <label className='label'>
                Required skills <span className='optional'>Optional · up to 10</span>
              </label>
              <TagInput
                items={skills}
                setItems={setSkills}
                suggestions={skillOptions}
                listId='skill-list'
                placeholder='e.g. Laravel'
              />
              <p className='field-error'>{errors.required_skills}</p>
            </div>
            <div className='form-grid cols-2'>
              <div className={errors.required_tools ? 'field has-error' : 'field'}>
                <label className='label'>
                  Required tools <span className='optional'>Optional</span>
                </label>
                <TagInput items={tools} setItems={setTools} listId='tool-list' placeholder='e.g. Figma, VS Code' />
                <p className='field-error'>{errors.required_tools}</p>
              </div>
              <div className={errors.programming_languages ? 'field has-error' : 'field'}>
                <label className='label'>
                  Programming languages <span className='optional'>Optional</span>
                </label>
                <TagInput
                  items={languages}
                  setItems={setLanguages}
                  listId='language-list'
                  placeholder='e.g. PHP'
                  suggestions={[
                    'PHP',
                    'JavaScript',
                    'TypeScript',
                    'Python',
                    'Java',
                    'C#',
                    'SQL',
                    'HTML',
                    'CSS',
                    'Dart',
                    'Kotlin',
                    'Swift',
                  ]}
                />
                <p className='field-error'>{errors.programming_languages}</p>
              </div>
            </div>

            <h4 className='form-section'>Extra help for the student</h4>
            <div className={errors.workflow_instructions ? 'field has-error' : 'field'}>
              <label className='label'>
                Workflow instructions <span className='optional'>Optional</span>
              </label>
              <textarea
                className='textarea'
                rows='3'
                name='workflow_instructions'
                placeholder='e.g. Share a first draft after 2 days, then apply the feedback.'
                value={form.workflow_instructions}
                onChange={handleChange}
              ></textarea>
              <p className='field-error'>{errors.workflow_instructions}</p>
            </div>
            <div className={errors.coding_example ? 'field has-error' : 'field'}>
              <label className='label'>
                Coding example <span className='optional'>Optional</span>
              </label>
              <textarea
                className='textarea mono'
                rows='4'
                name='coding_example'
                placeholder='Paste a short example of the code style you expect.'
                value={form.coding_example}
                onChange={handleChange}
              ></textarea>
              <p className='field-error'>{errors.coding_example}</p>
            </div>

            <h4 className='form-section'>Publishing</h4>
            <div className='choice-row'>
              <label className={form.status === 'open' ? 'choice active' : 'choice'}>
                <input type='radio' name='status' value='open' checked={form.status === 'open'} onChange={handleChange} />
                <span>
                  <strong>Publish now</strong>
                  <small>Students can see it and apply.</small>
                </span>
              </label>
              <label className={form.status === 'draft' ? 'choice active' : 'choice'}>
                <input type='radio' name='status' value='draft' checked={form.status === 'draft'} onChange={handleChange} />
                <span>
                  <strong>Save as draft</strong>
                  <small>Only you can see it. Publish it later.</small>
                </span>
              </label>
            </div>
          </form>
        </Modal>
      )}

      {deleteTask && (
        <ConfirmBox
          title={'Delete "' + deleteTask.title + '"?'}
          message='The task and its applications will be deleted. Students who applied will get a notification. This cannot be undone.'
          confirmText='Delete task'
          danger
          loading={saving}
          onConfirm={removeTask}
          onCancel={() => setDeleteTask(null)}
        />
      )}

      {askCategory && (
        <MessageModal
          to='admin'
          toName='TaskBridge admin'
          subject='Request: new category'
          hint='Which category do you need, and what kind of tasks will you publish in it?'
          messagesLink='/company/messages'
          onClose={() => setAskCategory(false)}
        />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default CompanyTasks
