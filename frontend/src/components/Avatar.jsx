import { getInitials } from '../utils'

// A picture, or the first letters of the name when there is no picture.
const Avatar = ({ name, url, size, square }) => {
  let className = 'avatar tone-' + (((name || '').length % 5) + 1)
  if (size) className += ' ' + size
  if (square) className += ' square'

  return <span className={className}>{url ? <img src={url} alt='' /> : getInitials(name)}</span>
}

export default Avatar
