import { formatLabel } from '../utils'

// Colors of the status badges.
const colors = {
  active: 'success',
  approved: 'success',
  accepted: 'success',
  completed: 'success',
  paid: 'success',
  met: 'success',
  suspended: 'danger',
  rejected: 'danger',
  failed: 'danger',
  cancelled: 'danger',
  missing: 'danger',
  pending: 'warning',
  under_review: 'warning',
  changes_requested: 'danger',
  awaiting_admin_approval: 'info',
  partial: 'warning',
  received: 'info',
  open: 'info',
  in_progress: 'info',
  closed: '',
}

// Names that are clearer than the status itself.
const names = {
  under_review: 'Under review',
  awaiting_admin_approval: 'Awaiting admin approval',
  changes_requested: 'Changes requested',
  received: 'Payout pending',
  paid: 'Paid',
}

const Badge = ({ status, text }) => {
  if (!status && !text) return <span className='muted'>-</span>
  return <span className={'badge ' + (colors[status] || '')}>{text || names[status] || formatLabel(status)}</span>
}

export default Badge
