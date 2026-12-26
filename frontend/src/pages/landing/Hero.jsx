import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Banknote,
  Briefcase,
  Building2,
  CheckCircle2,
  FileX,
  FolderOpen,
  HelpCircle,
  Mouse,
  Sparkles,
  TrendingUp,
  UserX,
  Wallet,
} from 'lucide-react'
import { useHeroStory } from './useHeroStory'

const BUILDINGS = [
  [1060, 470, 46, 132, '#141A33'],
  [1112, 430, 58, 172, '#171E3A'],
  [1176, 490, 40, 112, '#141A33'],
  [1222, 400, 64, 202, '#1A2140'],
  [1292, 455, 48, 147, '#151B36'],
  [1346, 420, 56, 182, '#182040'],
  [1406, 480, 40, 122, '#141A33'],
  [1452, 440, 54, 162, '#171E3A'],
  [1512, 500, 44, 102, '#141A33'],
]

/** Stars and lit windows; a fixed seed keeps the sky the same on every visit. */
const SCENE = (() => {
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const stars = Array.from({ length: 70 }, () => ({
    cx: (rand() * 1440).toFixed(1),
    cy: (rand() * 500).toFixed(1),
    r: (rand() * 1.4 + 0.3).toFixed(2),
    opacity: (rand() * 0.6 + 0.15).toFixed(2),
  }))
  const windows = []
  BUILDINGS.forEach(([x, y, w, h]) => {
    for (let wy = y + 12; wy < y + h - 14; wy += 16) {
      for (let wx = x + 8; wx < x + w - 8; wx += 12) {
        if (rand() > 0.55) continue
        windows.push({ x: wx, y: wy, fill: rand() > 0.35 ? '#D7FF64' : '#D9CCFF' })
      }
    }
  })
  return { stars, windows }
})()

/** Scroll-driven story: a graduate crosses the bridge from "experience required" to opportunity. */
export default function Hero() {
  const ref = useRef(null)
  useHeroStory(ref)

  // Phones: the floating "struggle" cards sit right under the text and buttons, wherever they end.
  // We save where the intro text ends (in px from the top of the hero) in the --intro-bottom CSS variable.
  useEffect(() => {
    const hero = ref.current
    const pin = hero && hero.querySelector('.hero-pin')
    const intro = hero && hero.querySelector('[data-intro]')
    if (!pin || !intro) return
    const measure = () => {
      const bottom = intro.getBoundingClientRect().bottom - pin.getBoundingClientRect().top
      pin.style.setProperty('--intro-bottom', Math.round(bottom) + 'px')
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(intro)
    observer.observe(pin)
    return () => observer.disconnect()
  }, [])

  return (
    <section ref={ref} className='hero' id='top' aria-label='TaskBridge story'>
      <div className='hero-pin'>
        <div className='hero-stage' aria-hidden='true'>
          <svg
            className='scene'
            viewBox='0 0 1440 900'
            preserveAspectRatio='xMidYMid slice'
            role='img'
            aria-label='Illustration: a graduate crosses a bridge from uncertainty to opportunity'
          >
            <defs>
              <linearGradient id='sky' x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0' stopColor='#060C20' />
                <stop offset='.62' stopColor='#0D1430' />
                <stop offset='1' stopColor='#060C20' />
              </linearGradient>
              <linearGradient id='dawn' x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0' stopColor='#2A1F5C' />
                <stop offset='.45' stopColor='#5B3FC4' />
                <stop offset='.7' stopColor='#B9A6FF' />
                <stop offset='.78' stopColor='#E9FFB0' />
                <stop offset='1' stopColor='#1B2032' />
              </linearGradient>
              <radialGradient id='glowGrad'>
                <stop offset='0' stopColor='#D7FF64' stopOpacity='.95' />
                <stop offset='.18' stopColor='#D7FF64' stopOpacity='.45' />
                <stop offset='.5' stopColor='#8B5CF6' stopOpacity='.18' />
                <stop offset='1' stopColor='#8B5CF6' stopOpacity='0' />
              </radialGradient>
              <radialGradient id='fog' cx='.5' cy='0' r='1'>
                <stop offset='0' stopColor='#8B5CF6' stopOpacity='.22' />
                <stop offset='1' stopColor='#060C20' stopOpacity='0' />
              </radialGradient>
              <linearGradient id='chasm' x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0' stopColor='#0B1128' />
                <stop offset='1' stopColor='#03060F' />
              </linearGradient>
              <linearGradient id='cliffL' x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0' stopColor='#1F2540' />
                <stop offset='1' stopColor='#0A0F22' />
              </linearGradient>
              <linearGradient id='cliffR' x1='0' y1='0' x2='0' y2='1'>
                <stop offset='0' stopColor='#262D4D' />
                <stop offset='1' stopColor='#0B1024' />
              </linearGradient>
              <filter id='soft' x='-50%' y='-50%' width='200%' height='200%'>
                <feGaussianBlur stdDeviation='6' />
              </filter>
            </defs>
            <g id='world'>
              <rect x='-700' width='2840' height='900' fill='url(#sky)' />
              <rect id='sky-dawn' x='-700' width='2840' height='900' fill='url(#dawn)' opacity='0' />
              <g id='stars'>
                {SCENE.stars.map((s, i) => (
                  <circle key={i} className='star' cx={s.cx} cy={s.cy} r={s.r} opacity={s.opacity} />
                ))}
              </g>
              {/* Distant light: TaskBridge on the horizon */}
              <circle id='glow' cx='1230' cy='470' r='300' fill='url(#glowGrad)' opacity='0' />
              <circle id='glow-ring' cx='1230' cy='470' r='70' fill='none' stroke='#D7FF64' strokeWidth='1.5' opacity='0' />
              <g id='horizon-logo' opacity='0'>
                <rect x='1196' y='436' width='68' height='68' rx='18' fill='#060C20' stroke='rgba(215,255,100,.6)' />
                <path
                  d='M1209 482 C1220 460 1240 460 1251 482'
                  fill='none'
                  stroke='#D7FF64'
                  strokeWidth='4'
                  strokeLinecap='round'
                />
                <path d='M1206 483 H1254' stroke='#D9CCFF' strokeWidth='3.4' strokeLinecap='round' />
                <path d='M1219 470 V483 M1230 466 V483 M1241 470 V483' stroke='#8B5CF6' strokeWidth='2.6' strokeLinecap='round' />
              </g>
              {/* Hills */}
              <path
                d='M-700 548 C-480 520 -260 556 0 560 C140 520 260 540 380 520 C520 500 600 548 760 532 C900 518 1000 548 1120 530 C1260 510 1360 540 1440 528 C1640 512 1900 540 2140 530 V620 H-700 Z'
                fill='#11172F'
                opacity='.9'
              />
              {/* Opportunity city (lights turn on in the last scene) */}
              <g id='city'>
                {BUILDINGS.map(([x, y, w, h, fill]) => (
                  <rect key={x} x={x} y={y} width={w} height={h} fill={fill} />
                ))}
                <g id='city-windows'>
                  {SCENE.windows.map((r, i) => (
                    <rect key={i} x={r.x} y={r.y} width='5' height='7' fill={r.fill} />
                  ))}
                </g>
              </g>
              {/* Chasm and cliffs */}
              <rect x='380' y='600' width='680' height='300' fill='url(#chasm)' />
              <ellipse cx='720' cy='610' rx='320' ry='160' fill='url(#fog)' />
              <path id='cliff-left' d='M-700 600 H446 L470 636 L452 700 L476 760 L440 900 H-700 Z' fill='url(#cliffL)' />
              <path d='M-700 600 H446' stroke='#3A4270' strokeWidth='2' />
              <path id='cliff-right' d='M994 600 H2140 V900 H1010 L984 820 L1006 742 L978 660 Z' fill='url(#cliffR)' />
              <path d='M994 600 H2140' stroke='#3A4270' strokeWidth='2' />
              {/* The bridge: six segments = six stages */}
              <g id='bridge'>
                <line id='tower-left' className='tower' x1='440' y1='600' x2='440' y2='410' />
                <line id='tower-right' className='tower' x1='1000' y1='600' x2='1000' y2='410' />
                <circle className='tower-cap' cx='440' cy='410' r='5' />
                <circle className='tower-cap' cx='1000' cy='410' r='5' />
                <path id='cable' d='M440 420 Q720 600 1000 420' fill='none' />
                <g id='hangers'>
                  <line className='hanger' x1='533.3' y1='470' x2='533.3' y2='593' />
                  <line className='hanger' x1='626.7' y1='500' x2='626.7' y2='593' />
                  <line className='hanger' x1='720.0' y1='510' x2='720.0' y2='593' />
                  <line className='hanger' x1='813.3' y1='500' x2='813.3' y2='593' />
                  <line className='hanger' x1='906.7' y1='470' x2='906.7' y2='593' />
                </g>
                <g className='seg' data-seg='0'>
                  <path d='M441.0 600 L532.3 600 L527.3 616 L446.0 616 Z' fill='#1B2032' />
                  <rect className='seg-top' x='441.0' y='593' width='91.3' height='8' rx='2' fill='#2E3557' />
                  <rect className='seg-light' x='441.0' y='593' width='91.3' height='3' rx='1.5' fill='#D7FF64' opacity='0.15' />
                  <text className='seg-label' x='486.7' y='644' textAnchor='middle'>
                    Discover
                  </text>
                  <text className='seg-num' x='486.7' y='662' textAnchor='middle'>
                    01
                  </text>
                </g>
                <g className='seg' data-seg='1'>
                  <path d='M534.3 600 L625.7 600 L620.7 616 L539.3 616 Z' fill='#1B2032' />
                  <rect className='seg-top' x='534.3' y='593' width='91.3' height='8' rx='2' fill='#2E3557' />
                  <rect className='seg-light' x='534.3' y='593' width='91.3' height='3' rx='1.5' fill='#D7FF64' opacity='0.15' />
                  <text className='seg-label' x='580.0' y='644' textAnchor='middle'>
                    Apply
                  </text>
                  <text className='seg-num' x='580.0' y='662' textAnchor='middle'>
                    02
                  </text>
                </g>
                <g className='seg' data-seg='2'>
                  <path d='M627.7 600 L719.0 600 L714.0 616 L632.7 616 Z' fill='#1B2032' />
                  <rect className='seg-top' x='627.7' y='593' width='91.3' height='8' rx='2' fill='#2E3557' />
                  <rect className='seg-light' x='627.7' y='593' width='91.3' height='3' rx='1.5' fill='#D7FF64' opacity='0.15' />
                  <text className='seg-label' x='673.3' y='644' textAnchor='middle'>
                    Learn
                  </text>
                  <text className='seg-num' x='673.3' y='662' textAnchor='middle'>
                    03
                  </text>
                </g>
                <g className='seg' data-seg='3'>
                  <path d='M721.0 600 L812.3 600 L807.3 616 L726.0 616 Z' fill='#1B2032' />
                  <rect className='seg-top' x='721.0' y='593' width='91.3' height='8' rx='2' fill='#2E3557' />
                  <rect className='seg-light' x='721.0' y='593' width='91.3' height='3' rx='1.5' fill='#D7FF64' opacity='0.15' />
                  <text className='seg-label' x='766.7' y='644' textAnchor='middle'>
                    Complete
                  </text>
                  <text className='seg-num' x='766.7' y='662' textAnchor='middle'>
                    04
                  </text>
                </g>
                <g className='seg' data-seg='4'>
                  <path d='M814.3 600 L905.7 600 L900.7 616 L819.3 616 Z' fill='#1B2032' />
                  <rect className='seg-top' x='814.3' y='593' width='91.3' height='8' rx='2' fill='#2E3557' />
                  <rect className='seg-light' x='814.3' y='593' width='91.3' height='3' rx='1.5' fill='#D7FF64' opacity='0.15' />
                  <text className='seg-label' x='860.0' y='644' textAnchor='middle'>
                    Earn
                  </text>
                  <text className='seg-num' x='860.0' y='662' textAnchor='middle'>
                    05
                  </text>
                </g>
                <g className='seg' data-seg='5'>
                  <path d='M907.7 600 L999.0 600 L994.0 616 L912.7 616 Z' fill='#1B2032' />
                  <rect className='seg-top' x='907.7' y='593' width='91.3' height='8' rx='2' fill='#2E3557' />
                  <rect className='seg-light' x='907.7' y='593' width='91.3' height='3' rx='1.5' fill='#D7FF64' opacity='0.15' />
                  <text className='seg-label' x='953.3' y='644' textAnchor='middle'>
                    Grow
                  </text>
                  <text className='seg-num' x='953.3' y='662' textAnchor='middle'>
                    06
                  </text>
                </g>
              </g>
              {/* The graduate */}
              <g id='character' transform='translate(330 600)'>
                <ellipse id='char-shadow' cx='2' cy='2' rx='28' ry='5' fill='#000' opacity='.4' />
                <g id='char-inner'>
                  <g id='leg-back'>
                    <rect x='-9' y='-50' width='11' height='46' rx='5' fill='#252B4C' />
                    <rect x='-10' y='-8' width='17' height='8' rx='4' fill='#B7A6F5' />
                  </g>
                  <g id='leg-front'>
                    <rect x='-1' y='-50' width='11' height='46' rx='5' fill='#323A63' />
                    <rect x='-1' y='-8' width='18' height='8' rx='4' fill='#F7F8FC' />
                  </g>
                  <rect x='-28' y='-94' width='15' height='38' rx='6' fill='#2B2F5C' />
                  <path id='hoodie' d='M-16 -46 L-17 -84 Q-17 -98 -2 -98 L6 -98 Q19 -98 19 -84 L18 -46 Z' fill='#8B5CF6' />
                  <path d='M-15 -86 L-6 -70' stroke='#2B2F5C' strokeWidth='3' strokeLinecap='round' />
                  <path d='M4 -96 L5 -80' stroke='#D7FF64' strokeWidth='1.6' strokeLinecap='round' />
                  <g id='arm'>
                    <rect x='-2' y='-90' width='10' height='40' rx='5' fill='#7748E6' />
                    <circle cx='3' cy='-51' r='5' fill='#E2B08A' />
                  </g>
                  <rect x='-2' y='-102' width='9' height='7' rx='3' fill='#D9A27E' />
                  <circle cx='3' cy='-112' r='14' fill='#E8B996' />
                  <path
                    d='M-11 -112 Q-13 -127 3 -127 Q15 -127 17 -118 L9 -119 Q3 -116 -4 -118 Q-8 -112 -10 -104 Z'
                    fill='#1B1F33'
                  />
                  <circle cx='10' cy='-112' r='1.6' fill='#1B1F33' />
                  <path d='M9 -105 Q12 -104 14 -106' stroke='#9A5E44' strokeWidth='1.3' fill='none' strokeLinecap='round' />
                  <g id='cap'>
                    <path d='M-15 -125 L4 -133 L23 -125 L4 -117 Z' fill='#0E1428' stroke='#D9CCFF' strokeWidth='1' />
                    <path d='M-7 -122 V-116 Q4 -112 15 -116 V-122' fill='#0E1428' />
                    <path d='M21 -125 V-114' stroke='#D7FF64' strokeWidth='1.6' />
                    <circle cx='21' cy='-113' r='2.2' fill='#D7FF64' />
                  </g>
                </g>
              </g>
            </g>
          </svg>
          <div className='float-card struggle s1' data-struggle=''>
            <FileX />
            <span>Application rejected</span>
          </div>
          <div className='float-card struggle s2' data-struggle=''>
            <Briefcase />
            <span>Experience required</span>
          </div>
          <div className='float-card struggle s3' data-struggle=''>
            <UserX />
            <span>No previous experience</span>
          </div>
          <div className='float-card struggle s4' data-struggle=''>
            <Wallet />
            <span>Rent due in 5 days</span>
          </div>
          <div className='float-card struggle s5 question' data-struggle=''>
            <HelpCircle />
            <span>Where do I start?</span>
          </div>
          <article className='task-card t1' data-taskcard=''>
            <div className='task-card-top'>
              <span className='task-cat'>UI/UX Design</span>
              <span className='task-budget'>JOD 180</span>
            </div>
            <h3>Design a mobile application</h3>
            <div className='task-skills'>
              <span>Figma</span>
              <span>UX</span>
            </div>
          </article>
          <article className='task-card t2' data-taskcard=''>
            <div className='task-card-top'>
              <span className='task-cat'>Web Development</span>
              <span className='task-budget'>JOD 120</span>
            </div>
            <h3>Build a landing page</h3>
            <div className='task-skills'>
              <span>HTML</span>
              <span>CSS</span>
              <span>JS</span>
            </div>
          </article>
          <article className='task-card t3' data-taskcard=''>
            <div className='task-card-top'>
              <span className='task-cat'>Data Analysis</span>
              <span className='task-budget'>JOD 95</span>
            </div>
            <h3>Analyze business data</h3>
            <div className='task-skills'>
              <span>Excel</span>
              <span>Power BI</span>
            </div>
          </article>
          <article className='task-card t4' data-taskcard=''>
            <div className='task-card-top'>
              <span className='task-cat'>Digital Marketing</span>
              <span className='task-budget'>JOD 140</span>
            </div>
            <h3>Create a marketing campaign</h3>
            <div className='task-skills'>
              <span>SEO</span>
              <span>Copywriting</span>
            </div>
          </article>
          <article className='task-card t5' data-taskcard=''>
            <div className='task-card-top'>
              <span className='task-cat'>Web Development</span>
              <span className='task-budget'>JOD 260</span>
            </div>
            <h3>Develop a Laravel API</h3>
            <div className='task-skills'>
              <span>PHP</span>
              <span>Laravel</span>
              <span>MySQL</span>
            </div>
          </article>
          <div className='outcome o1' data-outcome=''>
            <CheckCircle2 />
            <div>
              <strong>Task completed</strong>
              <span>Approved by the company</span>
            </div>
          </div>
          <div className='outcome o2' data-outcome=''>
            <Sparkles />
            <div>
              <strong>+3 new skills</strong>
              <span>Figma · Research · Laravel</span>
            </div>
          </div>
          <div className='outcome o3' data-outcome=''>
            <Banknote />
            <div>
              <strong>Income earned</strong>
              <span>Paid to your account</span>
            </div>
          </div>
          <div className='outcome o4' data-outcome=''>
            <FolderOpen />
            <div>
              <strong>Portfolio updated</strong>
              <span>Real projects, real clients</span>
            </div>
          </div>
          <div className='outcome o5' data-outcome=''>
            <TrendingUp />
            <div>
              <strong>Confidence growing</strong>
              <span>Ready for the next step</span>
            </div>
          </div>
        </div>
        <div className='hero-copy'>
          <div className='hero-intro' data-intro=''>
            <p className='eyebrow'>
              <span className='eyebrow-dot' />
              Bridge the gap between talent and opportunity
            </p>
            <h1>
              Your future starts{' '}
              <span className='nowrap'>
                with a <em>task.</em>
              </span>
            </h1>
            <p className='lead'>
              TaskBridge connects ambitious students and recent graduates with real business tasks, helping them gain experience,
              earn income, and build their future.
            </p>
            <div className='hero-ctas'>
              <Link className='btn btn-primary btn-lg' to='/register/student'>
                Start Your Journey <ArrowRight />
              </Link>
              <Link className='btn btn-on-dark btn-lg' to='/register/company'>
                <Building2 /> Find Talent
              </Link>
            </div>
          </div>
          <div className='scene-caption' data-caption='1'>
            <p className='scene-kicker'>
              <span>01</span> The struggle
            </p>
            <h2>“Experience required.” But where do you get it?</h2>
            <p>Every application asks for experience you can only get from a job. The loop feels impossible to break.</p>
          </div>
          <div className='scene-caption' data-caption='2'>
            <p className='scene-kicker'>
              <span>02</span> A light in the distance
            </p>
            <h2>Then TaskBridge appears on the horizon.</h2>
            <p>Real companies. Small, paid tasks. A path built for people who are just getting started.</p>
          </div>
          <div className='scene-caption' data-caption='3'>
            <p className='scene-kicker'>
              <span>03</span> Building the bridge
            </p>
            <h2>Discover. Apply. Learn. Complete. Earn. Grow.</h2>
            <p>Every step you take is a piece of the bridge, and each one holds your weight.</p>
          </div>
          <div className='scene-caption' data-caption='4'>
            <p className='scene-kicker'>
              <span>04</span> Crossing over
            </p>
            <h2>Real tasks from real companies, one at a time.</h2>
            <p>Pick what matches your skills, deliver great work, and move forward with every task.</p>
          </div>
          <div className='scene-caption final' data-caption='5'>
            <p className='scene-kicker'>
              <span>05</span> Opportunity
            </p>
            <h2 className='final-headline'>Your future starts with a task.</h2>
            <p>Completed work, new skills, income and a portfolio that speaks for you.</p>
            <div className='hero-ctas'>
              <Link className='btn btn-primary btn-lg' to='/register/student'>
                Start Your Journey <ArrowRight />
              </Link>
              <Link className='btn btn-on-dark btn-lg' to='/register/company'>
                Find Talent
              </Link>
            </div>
          </div>
        </div>
        <div className='hero-progress' aria-hidden='true'>
          <span data-step='1'>Struggle</span>
          <span data-step='2'>Discover</span>
          <span data-step='3'>Build</span>
          <span data-step='4'>Cross</span>
          <span data-step='5'>Arrive</span>
        </div>
        <a className='scroll-cue' href='#problem'>
          <span>Scroll to follow the journey</span>
          <Mouse />
        </a>
      </div>
    </section>
  )
}
