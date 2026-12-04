import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion'
import { FAQ } from './faq.js'
import EmiTool from './tools/EmiTool.jsx'
import ScheduleTool from './tools/ScheduleTool.jsx'
import PrepaymentTool from './tools/PrepaymentTool.jsx'
import CompareTool from './tools/CompareTool.jsx'
import AffordabilityTool from './tools/AffordabilityTool.jsx'
import RateChangeTool from './tools/RateChangeTool.jsx'

const TOOLS = [
  { id: 'emi', label: 'EMI', Component: EmiTool },
  { id: 'schedule', label: 'Schedule', Component: ScheduleTool },
  { id: 'prepayment', label: 'Prepayment', Component: PrepaymentTool },
  { id: 'compare', label: 'Compare', Component: CompareTool },
  { id: 'afford', label: 'Affordability', Component: AffordabilityTool },
  { id: 'rate', label: 'Rate change', Component: RateChangeTool },
]

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#000000' : '#FFFFFF'))
    try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch { /* private mode */ }
  }, [dark])
  return [dark, setDark]
}

const initialTab = () => {
  const id = location.hash.slice(1)
  return TOOLS.some((t) => t.id === id) ? id : 'emi'
}

function Tabs({ active, onChange }) {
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
      className="grid grid-cols-3 border-b border-line sm:flex sm:gap-8">
      {TOOLS.map((t) => {
        const selected = t.id === active
        return (
          <button
            key={t.id}
            ref={(el) => { refs.current[t.id] = el }}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={selected}
            aria-controls="tool-panel"
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={`-mb-px min-h-11 border-b-2 px-1 py-3 text-[15px] font-medium whitespace-nowrap ${
              selected ? 'border-accent text-accent' : 'border-transparent hover:text-head'
            }`}
          >
            {t.label}
          </button>
        )
      })}
    </div>
  )
}

function ThemeToggle({ dark, setDark }) {
  return (
    <button
      type="button"
      onClick={() => setDark(!dark)}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="flex size-11 items-center justify-center rounded-full border border-line text-head hover:border-head"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : (
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
        )}
      </svg>
    </button>
  )
}

function Faq() {
  return (
    <section aria-labelledby="faq-title" className="mt-24 sm:mt-32">
      <h2 id="faq-title" className="text-xl font-semibold tracking-tight sm:text-2xl">EMI in simple words</h2>
      <div className="mt-6 border-t border-line">
        {FAQ.map(({ q, a }) => (
          <details key={q} className="border-b border-line">
            <summary className="flex min-h-11 items-center justify-between gap-6 py-4 font-medium">
              {q}
              <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M4 10h12" /><path className="faq-icon-v" d="M10 4v12" />
              </svg>
            </summary>
            <p className="max-w-2xl pb-5">{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

export default function App() {
  const [dark, setDark] = useTheme()
  const [tab, setTab] = useState(initialTab)
  const [loan, setLoan] = useState({ amount: 2500000, rate: 8.1, years: 24 })
  const reduce = useReducedMotion()

  const select = (id) => {
    setTab(id)
    history.replaceState(null, '', id === 'emi' ? location.pathname : `#${id}`)
  }

  useEffect(() => {
    const onHash = () => setTab(initialTab())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const { Component } = TOOLS.find((t) => t.id === tab)

  return (
    <LazyMotion features={domAnimation} strict>
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <header className="flex h-20 items-center justify-between">
        <a href="./" className="text-lg font-semibold tracking-tight text-head">EMI Calculator</a>
        <ThemeToggle dark={dark} setDark={setDark} />
      </header>

      <main className="pb-16">
        <div className="pt-6 pb-10 sm:pt-10 sm:pb-12">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">EMI calculator for India</h1>
          <p className="mt-3 max-w-xl text-[17px]">Plan your home, car or personal loan. Simple tools, in rupees, with nothing to sign up for.</p>
        </div>

        <Tabs active={tab} onChange={select} />

        {/* Animation 2 of 2: a gentle fade when switching tools. */}
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={tab}
            id="tool-panel"
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
            className="pt-10 sm:pt-12"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.22, ease: 'easeOut' }}
          >
            <Component loan={loan} setLoan={setLoan} />
          </m.div>
        </AnimatePresence>

        <Faq />
      </main>

      <footer className="border-t border-line py-8 text-sm">
        Estimates for planning only. Check final figures with your bank.
      </footer>
    </div>
    </LazyMotion>
  )
}
