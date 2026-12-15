// Small helper functions used in many pages.

// 150 -> "JOD 150.00"
export function formatMoney(amount) {
  const currency = localStorage.getItem('currency') || 'JOD'
  const number = Number(amount || 0)
  return currency + ' ' + number.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

// "2026-12-08T10:00:00Z" -> "8 Dec 2026"
export function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

// "2026-12-08T10:00:00Z" -> "8 Dec 2026, 13:00"
export function formatDateTime(value) {
  if (!value) return '-'
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// "in_progress" -> "In progress"
export function formatLabel(value) {
  if (!value) return '-'
  const text = String(value).replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// "Sara Ali" -> "SA"
export function getInitials(name) {
  if (!name) return '?'
  const parts = name.trim().split(' ')
  let letters = parts[0].charAt(0)
  if (parts.length > 1) letters = letters + parts[1].charAt(0)
  return letters.toUpperCase()
}

// "5 minutes ago", "2 days ago"
export function timeAgo(value) {
  if (!value) return ''
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return minutes + (minutes === 1 ? ' minute ago' : ' minutes ago')
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago')
  const days = Math.floor(hours / 24)
  if (days < 30) return days + (days === 1 ? ' day ago' : ' days ago')
  return formatDate(value)
}

// Today as "YYYY-MM-DD" (the format of <input type="date">)
export function todayDate(daysToAdd = 0) {
  const d = new Date()
  d.setDate(d.getDate() + daysToAdd)
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return d.getFullYear() + '-' + month + '-' + day
}

// The message to show when a request fails.
export function getErrorMessage(err) {
  if (!err.response) return 'Cannot reach the server. Make sure the backend is running (php artisan serve).'
  return err.response.data.message || 'Something went wrong.'
}

// The validation errors of a form: { email: "The email has already been taken." }
export function getFieldErrors(err) {
  const errors = {}
  if (err.response && err.response.data.errors) {
    const list = err.response.data.errors
    for (const field in list) {
      errors[field] = list[field][0]
    }
  }
  return errors
}

// The page each user goes to after logging in.
export function homePageFor(user) {
  if (user.role === 'admin') return '/admin'
  if (user.role === 'company' && user.approval_status !== 'rejected') return '/company'
  if (user.role === 'member') return '/member'
  return '/account'
}

// The color of the AI score: green when high, orange in the middle, red when low.
export function scoreColor(score) {
  if (score >= 80) return 'good'
  if (score >= 50) return 'medium'
  return 'low'
}

// A short sentence for students: what this status means and what to do now.
export const statusHelp = {
  pending: 'The company has not answered yet. You can still edit or delete it.',
  accepted: 'You got the task! Open it and start working.',
  rejected: 'The company chose another student. Try another task.',
  withdrawn: 'You deleted this application.',
  in_progress: 'Work on it and press Send before the deadline.',
  changes_requested: 'Read the company notes, fix your work and send it again.',
  under_review: 'You sent your work. Wait for the company to check it.',
  awaiting_admin_approval: 'The company approved and paid. The admin will send you the money soon.',
  completed: 'Done! You got paid and the task is in your portfolio.',
}
