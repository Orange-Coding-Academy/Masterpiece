import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './components/chartSetup'
import './styles/base.css'
import './styles/landing.css'
import './styles/auth.css'
import './styles/admin.css'
import './styles/company.css'
import './styles/extra.css'
import './styles/member.css'
import './styles/messages.css'
import './styles/theme.css'

// Use the theme the user chose last time (light or dark).
document.documentElement.setAttribute('data-theme', localStorage.getItem('theme') || 'light')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
