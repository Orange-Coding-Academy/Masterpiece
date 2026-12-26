import { useEffect, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const MOBILE_QUERY = '(max-width: 760px)'

/** Rebuilds the story when the screen crosses the phone breakpoint. */
function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches)
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY)
    const onChange = () => setMobile(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return mobile
}

/** One composed frame for visitors who prefer reduced motion. */
function staticHero(root) {
  root.classList.add('is-static')
  root.querySelector('#glow').setAttribute('opacity', '0.85')
  root.querySelector('#horizon-logo').setAttribute('opacity', '1')
  root.querySelector('#sky-dawn').setAttribute('opacity', '0.35')
  root.querySelector('#character').setAttribute('transform', 'translate(1080 600)')
  root.querySelectorAll('.seg-light').forEach((s) => s.setAttribute('opacity', '1'))
}

/**
 * Scroll-driven hero (GSAP + ScrollTrigger). Five scenes:
 * the struggle, a light on the horizon, building the bridge, crossing it, arriving.
 */
export function useHeroStory(ref) {
  const mobile = useIsMobile()

  useGSAP(
    () => {
      const root = ref.current
      const q = (sel) => root.querySelector(sel)
      const qa = (sel) => [...root.querySelectorAll(sel)]

      const svg = q('.scene')
      svg.setAttribute('viewBox', mobile ? '360 300 680 470' : '0 0 1440 900')
      svg.setAttribute('preserveAspectRatio', mobile ? 'xMidYMax meet' : 'xMidYMid slice')

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        staticHero(root)
        return
      }

      // Gentle floating for the struggle cards (independent of scrolling).
      qa('[data-struggle]').forEach((card, i) => {
        // Phones: smaller moves, so the two rows of cards never touch.
        const move = mobile ? 5 : 10
        gsap.to(card, { y: i % 2 ? -move : move, duration: 2.4 + i * 0.3, repeat: -1, yoyo: true, ease: 'sine.inOut' })
      })
      gsap.from('[data-struggle]', { autoAlpha: 0, scale: 0.85, duration: 0.9, stagger: 0.12, ease: 'back.out(1.6)', delay: 0.3 })
      gsap.from('.hero-intro > *', { autoAlpha: 0, y: 24, duration: 0.9, stagger: 0.1, ease: 'power3.out' })

      // Prepare the bridge so it can be "built" while scrolling.
      qa('.tower').forEach((t) => gsap.set(t, { strokeDasharray: 190, strokeDashoffset: 190 }))
      const cable = q('#cable')
      const cableLen = cable.getTotalLength()
      gsap.set(cable, { strokeDasharray: cableLen, strokeDashoffset: cableLen })
      gsap.set('.tower-cap', { scale: 0, transformOrigin: '50% 50%' })
      gsap.set('.hanger', { scaleY: 0, transformOrigin: '50% 100%' })
      gsap.set('.seg', { autoAlpha: 0, y: 80, rotation: -8, transformOrigin: '50% 50%' })
      gsap.set(['.seg-label', '.seg-num'], { autoAlpha: 0 })
      gsap.set('#glow', { scale: 0.35, transformOrigin: '50% 50%', opacity: 0 })
      gsap.set('#glow-ring', { scale: 0.4, transformOrigin: '50% 50%', opacity: 0 })
      gsap.set('#horizon-logo', { scale: 0.5, transformOrigin: '50% 50%', opacity: 0 })
      gsap.set('#city-windows', { opacity: 0.12 })
      gsap.set(['#leg-front', '#leg-back', '#arm'], { transformOrigin: '50% 0%' })
      gsap.set('#leg-front', { rotation: -20 })
      gsap.set('#leg-back', { rotation: 20 })
      // Desktop: the camera starts close to the graduate, then pulls back. Phones pan instead.
      if (!mobile) gsap.set('#world', { x: 380, scale: 1.15, svgOrigin: '330 560' })
      if (mobile) gsap.set('#character', { x: 390 })

      const steps = qa('.hero-progress [data-step]')
      const cue = q('.scroll-cue')
      const tl = gsap.timeline({
        defaults: { ease: 'power2.out' },
        scrollTrigger: {
          trigger: root,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * (mobile ? 4.2 : 5.2))}`,
          scrub: 0.8,
          pin: q('.hero-pin'),
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const t = self.progress * tl.duration()
            const scene = t < 1.8 ? 1 : t < 3.4 ? 2 : t < 5.6 ? 3 : t < 9 ? 4 : 5
            steps.forEach((s) => s.classList.toggle('active', Number(s.dataset.step) === scene && self.progress > 0.01))
            cue.style.opacity = self.progress > 0.02 ? 0 : 1
          },
        },
      })

      const caption = (n) => q(`[data-caption="${n}"]`)
      const swap = (from, to, at) => {
        tl.to(from, { autoAlpha: 0, y: -24, duration: 0.5, ease: 'power2.in' }, at)
        tl.fromTo(to, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.7 }, at + 0.4)
      }

      // Scene 1: the struggle
      swap('[data-intro]', caption(1), 0.2)
      tl.to('[data-struggle]', { scale: 1.06, duration: 0.6, stagger: 0.05 }, 0.5)

      // Scene 2: a lime light on the horizon
      tl.addLabel('discover', 1.6)
      tl.to(
        '[data-struggle]',
        { autoAlpha: 0, scale: 0.7, x: (i) => (i % 2 ? 60 : -60), duration: 0.8, stagger: 0.08, ease: 'power2.in' },
        1.6,
      )
      if (!mobile) tl.to('#world', { x: 0, scale: 1, svgOrigin: '330 560', duration: 1.8, ease: 'power1.inOut' }, 1.5)
      if (mobile) tl.to('#world', { x: -230, duration: 1.4, ease: 'power1.inOut' }, 1.6)
      tl.to('#glow', { opacity: 1, scale: 1, duration: 1.2, ease: 'power1.out' }, 1.9)
      tl.to('#glow-ring', { opacity: 0.8, scale: 1.6, duration: 1.2 }, 2.1)
      tl.to('#horizon-logo', { opacity: 1, scale: 1, duration: 0.8, ease: 'back.out(1.7)' }, 2.5)
      tl.to('#char-inner', { x: 4, duration: 0.6 }, 2.4)
      swap(caption(1), caption(2), 1.9)

      // Scene 3: the bridge assembles piece by piece
      tl.addLabel('build', 3.4)
      swap(caption(2), caption(3), 3.4)
      tl.to('#glow-ring', { opacity: 0, duration: 0.6 }, 3.4)
      if (mobile) tl.to('#world', { x: 0, duration: 1.0, ease: 'power1.inOut' }, 3.3)
      tl.to('.tower', { strokeDashoffset: 0, duration: 0.6, stagger: 0.15, ease: 'none' }, 3.5)
      tl.to('.tower-cap', { scale: 1, duration: 0.3, stagger: 0.15, ease: 'back.out(3)' }, 4.0)
      tl.to(cable, { strokeDashoffset: 0, duration: 0.8, ease: 'none' }, 3.9)
      tl.to('.seg', { autoAlpha: 1, y: 0, rotation: 0, duration: 0.55, stagger: 0.22, ease: 'back.out(1.4)' }, 3.9)
      tl.to('.hanger', { scaleY: 1, duration: 0.3, stagger: 0.08 }, 4.6)
      tl.to('.seg-label', { autoAlpha: 1, duration: 0.3, stagger: 0.15 }, 4.4)
      tl.to('.seg-num', { autoAlpha: 1, duration: 0.3, stagger: 0.15 }, 4.5)
      tl.to('#glow', { opacity: 0.75, duration: 0.8 }, 4.8)

      // Scene 4: crossing the bridge while opportunities appear
      const walkStart = 5.8
      const walkDur = 3.1
      const startX = mobile ? 390 : 330
      const endX = 1080
      swap(caption(3), caption(4), 5.6)
      tl.to('.seg-label, .seg-num', { autoAlpha: 0.35, duration: 0.4 }, 5.6)
      if (!mobile) tl.to('#world', { scale: 1.07, svgOrigin: '720 560', duration: walkDur, ease: 'none' }, walkStart)
      else tl.to('#world', { x: -90, duration: walkDur, ease: 'none' }, walkStart)
      tl.to('#character', { x: endX, duration: walkDur, ease: 'none' }, walkStart)
      tl.to('#leg-front', { rotation: 20, duration: walkDur / 14, repeat: 13, yoyo: true, ease: 'sine.inOut' }, walkStart)
      tl.to('#leg-back', { rotation: -20, duration: walkDur / 14, repeat: 13, yoyo: true, ease: 'sine.inOut' }, walkStart)
      tl.fromTo(
        '#arm',
        { rotation: 14 },
        { rotation: -14, duration: walkDur / 14, repeat: 13, yoyo: true, ease: 'sine.inOut' },
        walkStart,
      )
      tl.to('#char-inner', { y: -3, duration: walkDur / 28, repeat: 27, yoyo: true, ease: 'sine.inOut' }, walkStart)

      // Light up each stage as the graduate steps on it.
      qa('.seg').forEach((seg, i) => {
        const center = 440 + (i + 0.5) * (560 / 6)
        const at = walkStart + walkDur * ((center - startX) / (endX - startX))
        tl.to(seg.querySelector('.seg-light'), { opacity: 1, duration: 0.25 }, at - 0.1)
        tl.to(seg.querySelector('.seg-top'), { fill: '#3B2D7A', duration: 0.25 }, at - 0.1)
        tl.to(seg.querySelectorAll('.seg-label, .seg-num'), { autoAlpha: 1, duration: 0.25 }, at - 0.1)
      })

      // Task cards: real opportunities offered by companies.
      const cards = qa('[data-taskcard]')
      cards.forEach((card, i) => {
        const at = walkStart + 0.2 + (walkDur - 0.6) * (i / cards.length)
        tl.fromTo(
          card,
          { autoAlpha: 0, y: 30, scale: 0.92 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.5)' },
          at,
        )
        if (i < cards.length - 2) tl.to(card, { autoAlpha: 0.4, scale: 0.96, duration: 0.4 }, at + 1.1)
      })

      // Scene 5: reaching opportunity
      tl.addLabel('arrive', 9.0)
      swap(caption(4), caption(5), 9.0)
      tl.to('[data-taskcard]', { autoAlpha: 0, y: -20, duration: 0.5, stagger: 0.05 }, 9.0)
      tl.to('#sky-dawn', { opacity: mobile ? 0.35 : 0.55, duration: 1.3, ease: 'power1.inOut' }, 9.1)
      tl.to('#city-windows', { opacity: 1, duration: 1.0 }, 9.3)
      tl.to('#glow', { opacity: 1, scale: 1.25, duration: 1.2 }, 9.2)
      if (!mobile) tl.to('#world', { x: 70, scale: 1, svgOrigin: '720 560', duration: 1.4, ease: 'power1.inOut' }, 9.0)
      else tl.to('#world', { x: -170, duration: 1.4, ease: 'power1.inOut' }, 9.0)
      tl.to('#arm', { rotation: -160, duration: 0.5, ease: 'back.out(2)' }, 9.6)
      tl.to(['#leg-front', '#leg-back'], { rotation: 0, duration: 0.3 }, 9.2)
      tl.fromTo(
        '[data-outcome]',
        { autoAlpha: 0, y: 26, scale: 0.92 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.16, ease: 'back.out(1.5)' },
        9.6,
      )
      tl.to({}, { duration: 0.6 }) // hold the final frame briefly before un-pinning
    },
    { scope: ref, dependencies: [mobile], revertOnUpdate: true },
  )
}
