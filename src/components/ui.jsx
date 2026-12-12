import { useId, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { formatINR } from '../lib/finance.js'
import { itemVariants, listVariants, useMotionTokens } from './motion.js'

/* Rolling digits: each digit rolls independently, cascading from the right. */
function Digit({ d, delay, t }) {
  return (
    <span className="relative inline-block h-[1em] overflow-hidden">
      <span className="invisible">0</span>
      <m.span
        className="absolute inset-x-0 top-0 flex flex-col"
        initial={{ y: t.reduce ? `${-d * 10}%` : '0%' }}
        animate={{ y: `${-d * 10}%` }}
        transition={t.reduce ? t.spring : { ...t.spring, delay }}
      >
        {'0123456789'.split('').map((n) => <span key={n} className="h-[1em]">{n}</span>)}
      </m.span>
    </span>
  )
}

export function RollingINR({ value }) {
  const t = useMotionTokens()
  const digits = [...formatINR(value).slice(1)] // drop the ₹, keep digits and commas
  return (
    <span className="num inline-flex items-start leading-none">
      <span aria-hidden="true" className="inline-flex items-start">
        <span>₹</span>
        <AnimatePresence initial={false} mode="popLayout">
          {digits.map((ch, i) => {
            const pos = digits.length - 1 - i // key from the right so columns stay put
            return (
              <m.span key={`p${pos}`} className="inline-flex"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: t.exit }}>
                {ch === ',' ? <span className="h-[1em]">,</span> : <Digit d={Number(ch)} delay={pos * 0.03} t={t} />}
              </m.span>
            )
          })}
        </AnimatePresence>
      </span>
      <span className="sr-only">{formatINR(value)}</span>
    </span>
  )
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

/* A labelled number box paired with a slider. */
export function Field({ label, value, onChange, min, max, step, kind = 'money', hint, unit }) {
  const id = useId()
  const [draft, setDraft] = useState(null)
  const pct = ((clamp(value, min, max) - min) / (max - min)) * 100

  const show = (v) =>
    kind === 'money' ? formatINR(v) : String(Number(v.toFixed(2)))
  const fmtEnd = (v) =>
    kind === 'money' ? formatINR(v) : kind === 'percent' ? `${v}%` : kind === 'years' ? `${v} ${v === 1 ? 'yr' : 'yrs'}` : kind === 'count' ? String(v) : `${v} mo`

  const commit = (text) => {
    const n = parseFloat(String(text).replace(/[^\d.]/g, ''))
    if (!Number.isNaN(n)) onChange(clamp(kind === 'money' ? Math.round(n) : n, min, max))
    setDraft(null)
  }

  return (
    <div className="py-4">
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="text-[15px]">{label}</label>
        <div className="flex h-11 w-36 shrink-0 sm:w-40 items-center rounded-lg border border-line px-3 transition-colors duration-150 focus-within:border-accent hover:border-body">
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            className="num w-full min-w-0 bg-transparent text-right font-medium text-body outline-none"
            value={draft ?? show(value)}
            onFocus={(e) => { setDraft(show(value)); requestAnimationFrame(() => e.target.select()) }}
            onChange={(e) => {
              const text = e.target.value.replace(/[^\d.,₹]/g, '')
              setDraft(text)
              const n = parseFloat(text.replace(/[^\d.]/g, ''))
              if (!Number.isNaN(n) && n >= min && n <= max) onChange(n)
            }}
            onBlur={(e) => commit(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          />
          {kind === 'percent' && <span className="pl-1" aria-hidden="true">%</span>}
          {kind === 'years' && <span className="pl-1.5" aria-hidden="true">yrs</span>}
          {kind === 'months' && <span className="pl-1.5" aria-hidden="true">mo</span>}
          {kind === 'count' && unit && <span className="pl-1.5" aria-hidden="true">{unit}</span>}
        </div>
      </div>
      <input
        type="range"
        aria-label={label}
        className="mt-3"
        min={min}
        max={max}
        step={step}
        value={clamp(value, min, max)}
        style={{ '--pct': `${pct}%` }}
        onChange={(e) => { setDraft(null); onChange(Number(e.target.value)) }}
      />
      <div className="num flex justify-between text-xs">
        <span>{fmtEnd(min)}</span>
        {hint && <span>{hint}</span>}
        <span>{fmtEnd(max)}</span>
      </div>
    </div>
  )
}

export function Row({ label, value, strong }) {
  return (
    <Reveal className="flex items-baseline justify-between gap-4 border-t border-line py-3.5">
      <dt>{label}</dt>
      <dd className={`num text-right ${strong ? 'font-semibold' : 'font-medium'}`}>{value}</dd>
    </Reveal>
  )
}

/* A child of the results panel that joins the staggered reveal. */
export function Reveal({ children, className, as = 'div' }) {
  const t = useMotionTokens()
  const C = m[as]
  return <C variants={itemVariants(t)} className={className}>{children}</C>
}

/* Standard tool layout: inputs left, results right; stacked on small screens. */
export function ToolLayout({ title, intro, inputs, results }) {
  const t = useMotionTokens()
  return (
    <section aria-labelledby="tool-title">
      <h2 id="tool-title" className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
      <p className="mt-1.5 max-w-xl">{intro}</p>
      <div className="mt-8 grid gap-10 md:grid-cols-2 md:gap-14">
        <m.div className="card card-lift self-start px-5 py-4 sm:px-8 sm:py-6" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={t.enter}>{inputs}</m.div>
        <ResultsPanel>{results}</ResultsPanel>
      </div>
    </section>
  )
}

function ResultsPanel({ children }) {
  const t = useMotionTokens()
  return (
    <m.div className="card card-lift self-start p-5 sm:p-8"
      variants={listVariants(t)} initial="hidden" animate="show">
      {children}
    </m.div>
  )
}

export function Headline({ label, children, note }) {
  return (
    <Reveal className="pb-6">
      <p className="text-sm">{label}</p>
      <p className="mt-2 text-4xl font-semibold tracking-tight text-strong sm:text-5xl">{children}</p>
      {note && <p className="mt-2 text-sm">{note}</p>}
    </Reveal>
  )
}

export function GroupLabel({ children }) {
  return <h3 className="pt-6 text-sm font-semibold uppercase tracking-wider first:pt-4">{children}</h3>
}
