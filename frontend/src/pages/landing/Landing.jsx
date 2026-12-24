import axios from 'axios'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Banknote,
  BarChart3,
  Briefcase,
  Building2,
  CheckSquare,
  ClipboardCheck,
  Clapperboard,
  Code2,
  CreditCard,
  FilePlus2,
  GraduationCap,
  Languages,
  Layers,
  Megaphone,
  Menu,
  Palette,
  PenLine,
  PenTool,
  Search,
  SearchCheck,
  Send,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { API_URL } from '../../config'
import { homePageFor } from '../../utils'
import Logo from '../../components/Logo'
import ThemeButton from '../../components/ThemeButton'
import Hero from './Hero'
import { About, Companies, FinalCta, Problem, Students } from './Sections'

// The steps of "How it works".
const studentSteps = [
  { icon: <UserPlus />, title: 'Create an account', text: 'Sign up for free with your university details.' },
  { icon: <Search />, title: 'Discover tasks', text: 'Browse tasks that match your skills and schedule.' },
  { icon: <Send />, title: 'Apply for a task', text: 'Send a short cover letter and your proposed solution.' },
  { icon: <CheckSquare />, title: 'Complete the task', text: 'Deliver the work and respond to feedback.' },
  { icon: <Banknote />, title: 'Get paid & grow', text: 'Receive your payment and add the project to your portfolio.' },
]
const companySteps = [
  { icon: <Building2 />, title: 'Register', text: 'Create a company account with your business details.' },
  { icon: <ShieldCheck />, title: 'Get approved', text: 'Our team reviews every company before it can publish.' },
  { icon: <FilePlus2 />, title: 'Publish tasks', text: 'Describe the work, budget, deadline and skills needed.' },
  { icon: <Users />, title: 'Select talent', text: 'Review applications and pick the best student.' },
  { icon: <ClipboardCheck />, title: 'Review the work', text: 'Request changes or accept the delivered work.' },
  { icon: <CreditCard />, title: 'Pay for the task', text: 'Pay once, only for completed work you accepted.' },
]

// The icon of each category (by its slug).
const categoryIcons = {
  'web-development': <Code2 />,
  'mobile-development': <Smartphone />,
  'uiux-design': <PenTool />,
  'graphic-design': <Palette />,
  'digital-marketing': <Megaphone />,
  'content-writing': <PenLine />,
  'data-analysis': <BarChart3 />,
  'video-editing': <Clapperboard />,
  translation: <Languages />,
  'business-research': <SearchCheck />,
}

const Landing = () => {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [howTab, setHowTab] = useState('students')
  const [categories, setCategories] = useState([])

  // The logged in user (if there is one), to show "My account" instead of "Login".
  const savedUser = localStorage.getItem('user')
  const user = localStorage.getItem('token') && savedUser ? JSON.parse(savedUser) : null

  useEffect(() => {
    document.body.className = 'page-landing'
    document.title = 'TaskBridge · Bridge the gap between talent and opportunity'

    // The menu gets a dark background after scrolling a little.
    const onScroll = () => setScrolled(window.scrollY > 24)
    window.addEventListener('scroll', onScroll)

    const getCategories = async () => {
      try {
        const result = await axios.get(API_URL + '/categories')
        setCategories(result.data.data)
      } catch (err) {
        console.log(err)
      }
    }
    getCategories()

    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Sections with the class "reveal" fade in when they appear on the screen.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12 },
    )
    document.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [categories])

  const steps = howTab === 'students' ? studentSteps : companySteps

  return (
    <>
      {/* Navigation bar */}
      <header className={'site-nav' + (scrolled ? ' scrolled' : '') + (menuOpen ? ' menu-open' : '')}>
        <div className='nav-inner'>
          <Logo />
          <nav className='nav-links'>
            <a href='#top' onClick={() => setMenuOpen(false)}>
              Home
            </a>
            <a href='#how' onClick={() => setMenuOpen(false)}>
              How It Works
            </a>
            <a href='#students' onClick={() => setMenuOpen(false)}>
              For Students
            </a>
            <a href='#companies' onClick={() => setMenuOpen(false)}>
              For Companies
            </a>
            <a href='#about' onClick={() => setMenuOpen(false)}>
              About
            </a>
            <Link to='/tasks'>Find tasks</Link>
            <Link to='/trainings'>Trainings</Link>
            <div className='nav-actions-mobile'>
              {user ? (
                <Link to={homePageFor(user)} className='btn btn-primary btn-block'>
                  My account
                </Link>
              ) : (
                <>
                  <Link to='/login' className='btn btn-on-dark btn-block'>
                    Login
                  </Link>
                  <Link to='/register' className='btn btn-primary btn-block'>
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </nav>
          <div className='nav-actions'>
            <ThemeButton onDark />
            {user ? (
              <Link to={homePageFor(user)} className='btn btn-primary btn-sm'>
                My account <ArrowRight />
              </Link>
            ) : (
              <>
                <Link to='/login' className='nav-login'>
                  Login
                </Link>
                <Link to='/register' className='btn btn-primary btn-sm'>
                  Get Started
                </Link>
              </>
            )}
          </div>
          <button className='nav-toggle' type='button' aria-label='Menu' onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      <main>
        <Hero />
        <Problem />
        <About />

        {/* How it works */}
        <section className='section section-light' id='how'>
          <div className='container'>
            <div className='section-head reveal'>
              <p className='section-kicker'>How it works</p>
              <h2>Simple steps on both sides of the bridge.</h2>
            </div>
            <div className='how-tabs'>
              <button className={howTab === 'students' ? 'how-tab active' : 'how-tab'} onClick={() => setHowTab('students')}>
                <GraduationCap /> For students
              </button>
              <button className={howTab === 'companies' ? 'how-tab active' : 'how-tab'} onClick={() => setHowTab('companies')}>
                <Building2 /> For companies
              </button>
            </div>
            <ol className='steps'>
              {steps.map((step, index) => (
                <li className='step' key={step.title}>
                  <span className='step-num'>{String(index + 1).padStart(2, '0')}</span>
                  {step.icon}
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Categories from the database */}
        <section className='section section-canvas' id='categories'>
          <div className='container'>
            <div className='section-head split reveal'>
              <div>
                <p className='section-kicker'>Explore task categories</p>
                <h2>Work across the skills companies need.</h2>
              </div>
              <Link className='btn btn-dark' to='/register/student'>
                Join as a student <ArrowRight />
              </Link>
            </div>
            <div className='category-grid'>
              {categories.map((category) => (
                <article className='category-card reveal' key={category.id}>
                  <span className='category-icon'>{categoryIcons[category.slug] || <Layers />}</span>
                  <h3>{category.name}</h3>
                  <p>{category.description || 'Professional tasks published by companies.'}</p>
                  <p className='category-meta'>
                    <Briefcase />
                    {category.open_tasks_count > 0 ? category.open_tasks_count + ' open tasks' : 'New tasks published regularly'}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <Students />
        <Companies />
        <FinalCta />
      </main>

      {/* Footer */}
      <footer className='site-footer'>
        <div className='container footer-grid'>
          <div className='footer-brand'>
            <Logo />
            <p>Bridge the gap between talent and opportunity.</p>
          </div>
          <div>
            <h4>Platform</h4>
            <a href='#how'>How It Works</a>
            <a href='#categories'>Task categories</a>
            <a href='#about'>About</a>
          </div>
          <div>
            <h4>Join</h4>
            <Link to='/register/student'>For students</Link>
            <Link to='/register/company'>For companies</Link>
            <Link to='/login'>Login</Link>
          </div>
          <div>
            <h4>Contact</h4>
            <span>support@taskbridge.example</span>
            <span>Amman, Jordan</span>
          </div>
        </div>
        <div className='container footer-bottom'>
          <span>&copy; {new Date().getFullYear()} TaskBridge. Masterpiece project, Orange Coding Academy.</span>
          <span>Built with Laravel &amp; React</span>
        </div>
      </footer>
    </>
  )
}

export default Landing
