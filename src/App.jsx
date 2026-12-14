import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AnimatePresence, LazyMotion, domMax, m } from 'framer-motion'
import { useMotionTokens } from './components/motion.js'
import { FAQ } from './faq.js'
import Logo from './components/Logo.jsx'
import EmiTool from './tools/EmiTool.jsx'
import ScheduleTool from './tools/ScheduleTool.jsx'
import PrepaymentTool from './tools/PrepaymentTool.jsx'
import CompareTool from './tools/CompareTool.jsx'
import EducationTool from './tools/EducationTool.jsx'
import RoiTool from './tools/RoiTool.jsx'

const TOOLS = [
  { id: 'emi', label: 'EMI', Component: EmiTool },
  { id: 'schedule', label: 'Schedule', Component: ScheduleTool },
  { id: 'prepayment', label: 'Prepayment', Component: PrepaymentTool },
  { id: 'compare', label: 'Compare', Component: CompareTool },
  { id: 'education', label: 'Education loan', Component: EducationTool },
  { id: 'roi', label: 'ROI', Component: RoiTool },
]

function useTheme() {
  const [dark, setDarkState] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#000000' : '#FFFFFF'))
  }, [dark])
  // The new theme spreads out as a circle from the toggle button (where the browser supports it).
  const setDark = (next, origin) => {
    // Remember only a choice made with the toggle; everyone else starts in dark mode.
    try { localStorage.setItem('theme-choice', next ? 'dark' : 'light') } catch { /* private mode */ }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduce || !origin) return setDarkState(next)
    const r = origin.getBoundingClientRect()
    const x = r.left + r.width / 2, y = r.top + r.height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const vt = document.startViewTransition(() => {
      flushSync(() => setDarkState(next))
    })
    vt.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
  }
  return [dark, setDark]
}

// Old links: Tax saving lives on the Education loan tab; the salary check is on
// the EMI tab; Invest or prepay and Rate change are gone.
const MOVED = { tax: 'education', invest: 'emi', afford: 'emi', rate: 'emi' }

// A shared link (?amount=…&rate=…&years=…) opens with those loan numbers.
const initialLoan = () => {
  const q = new URLSearchParams(location.search)
  const num = (k, min, max, d) => { const v = Number(q.get(k)); return q.has(k) && v >= min && v <= max ? v : d }
  return { amount: num('amount', 100000, 50000000, 2500000), rate: num('rate', 1, 20, 8.1), years: Math.round(num('years', 1, 30, 24)) }
}

const initialTab = () => {
  const hash = location.hash.slice(1)
  const id = MOVED[hash] || hash
  return TOOLS.some((t) => t.id === id) ? id : 'emi'
}

function Tabs({ active, onChange }) {
  const t = useMotionTokens()
  const refs = useRef({})
  const onKeyDown = (e) => {
    const i = TOOLS.findIndex((t) => t.id === active)
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TOOLS.length - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    const id = TOOLS[(next + TOOLS.length) % TOOLS.length].id
    onChange(id)
    refs.current[id]?.focus()
  }
  return (
    <div role="tablist" aria-label="Loan tools" onKeyDown={onKeyDown}
      className="tab-scroll -mx-5 flex snap-x overflow-x-auto border-b border-line px-5 md:mx-0 md:grid md:grid-cols-6 md:overflow-visible md:px-0">
      {TOOLS.map((tool) => {
        const selected = tool.id === active
        return (
          <button
            key={tool.id}
            ref={(el) => { refs.current[tool.id] = el }}
            role="tab"
            id={`tab-${tool.id}`}
            aria-selected={selected}
            aria-controls="tool-panel"
            tabIndex={selected ? 0 : -1}
            onClick={(e) => { onChange(tool.id); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }}
            className={`relative -mb-px min-h-11 shrink-0 snap-start px-4 py-3 text-base font-medium whitespace-nowrap transition-colors duration-200 md:px-1 ${
              selected ? 'text-accent' : 'hover:text-head'
            }`}
          >
            {tool.label}
            {selected && (
              <m.span layoutId="tab-indicator" transition={t.spring} aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-accent" />
            )}
          </button>
        )
      })}
    </div>
  )
}

function ThemeToggle({ dark, setDark }) {
  const t = useMotionTokens()
  return (
    <m.button
      type="button"
      onClick={(e) => setDark(!dark, e.currentTarget)}
      whileTap={{ scale: t.reduce ? 1 : 0.92 }}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line text-head transition-colors duration-200 hover:border-head"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <m.svg key={dark ? 'sun' : 'moon'} aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
          initial={{ rotate: t.reduce ? 0 : -90, scale: t.reduce ? 1 : 0.4, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: t.reduce ? 0 : 90, scale: t.reduce ? 1 : 0.4, opacity: 0, transition: t.exit }}
          transition={t.spring}>
          {dark ? (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </>
          ) : (
            <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
          )}
        </m.svg>
      </AnimatePresence>
    </m.button>
  )
}

function Faq() {
  return (
    <section aria-labelledby="faq-title" className="mt-24 sm:mt-32">
      <h2 id="faq-title" className="text-xl font-semibold tracking-tight sm:text-2xl">EMI in simple words</h2>
      <div className="card mt-6 px-5 sm:px-8">
        {FAQ.map(({ q, a }, i) => (
          <m.details key={q} className="border-b border-line last:border-b-0"
            initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: i * 0.05 }}>
            <summary className="flex min-h-11 items-center justify-between gap-6 py-4 font-medium">
              {q}
              <svg aria-hidden="true" viewBox="0 0 20 20" className="faq-icon size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M4 10h12" /><path d="M10 4v12" />
              </svg>
            </summary>
            <p className="faq-answer max-w-2xl pb-5">{a}</p>
          </m.details>
        ))}
      </div>
    </section>
  )
}

export default function App() {
  const [dark, setDark] = useTheme()
  const [tab, setTab] = useState(initialTab)
  const [loan, setLoan] = useState(initialLoan)
  const [edu, setEdu] = useState({
    fees: [400000, 600000], others: [], rate: 7, rateChanges: [],
    courseYears: 2, payments: [], subsidy: false, moratoriumYears: 1, repayYears: 15, onRateChange: 'emi',
  })
  const t = useMotionTokens()

  const select = (id) => {
    setTab(id)
    history.replaceState(null, '', `${location.pathname}${location.search}${id === 'emi' ? '' : `#${id}`}`)
  }

  useEffect(() => {
    const onHash = () => setTab(initialTab())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const { Component } = TOOLS.find((t) => t.id === tab)

  return (
    <LazyMotion features={domMax} strict>
    <div className="bg-glow" aria-hidden="true" />
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <header className="flex h-20 items-center justify-between gap-3">
        <a href="./" className="group flex items-center gap-2.5 text-head" aria-label="Magnitude, home">
          <Logo className="size-8 transition-transform duration-300 group-hover:-rotate-6" />
          <span className="text-lg font-semibold tracking-tight">Magnitude</span>
        </a>
        <ThemeToggle dark={dark} setDark={setDark} />
      </header>

      <main className="pb-4">
        <div className="pt-6 pb-10 sm:pt-10 sm:pb-12">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">EMI calculator</h1>
          <p className="mt-3 max-w-xl text-[17px]">Plan your home, car, personal or education loan.</p>
        </div>

        <Tabs active={tab} onChange={select} />

        {/* Tools cross-fade with a slight lift when switching. */}
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={tab}
            id="tool-panel"
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
            className="pt-10 sm:pt-12"
            initial={{ opacity: 0, y: t.reduce ? 0 : 10 }}
            animate={{ opacity: 1, y: 0, transition: t.enter }}
            exit={{ opacity: 0, y: t.reduce ? 0 : -6, transition: t.exit }}
          >
            <Component loan={loan} setLoan={setLoan} edu={edu} setEdu={setEdu} />
          </m.div>
        </AnimatePresence>

        <Faq />
      </main>

      <footer className="pb-10 pt-4 text-sm">
        Estimates for planning only. Check final figures with your bank.
      </footer>
    </div>
    </LazyMotion>
  )
}
