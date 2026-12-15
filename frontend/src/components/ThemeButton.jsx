import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { applyChartTheme } from './chartSetup'

// The light / dark button. The choice is saved in the browser, so it stays after a refresh.
const ThemeButton = ({ onDark }) => {
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light')

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark'

    // A short animation while the colors change.
    document.documentElement.classList.add('theme-changing')
    document.documentElement.setAttribute('data-theme', newTheme)
    setTimeout(() => document.documentElement.classList.remove('theme-changing'), 400)

    localStorage.setItem('theme', newTheme)
    applyChartTheme(newTheme)
    setTheme(newTheme)
  }

  return (
    <button
      type='button'
      className={onDark ? 'theme-btn on-dark' : 'theme-btn'}
      onClick={toggleTheme}
      title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
      aria-label='Change theme'
    >
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}

export default ThemeButton
