import { useEffect, useId, useRef, useState } from 'react'
import { animate } from 'framer-motion/dom'
import { useReducedMotion } from 'framer-motion'
import { formatINR } from '../lib/finance.js'

/* Animation 1 of 2: the EMI figure counts smoothly to its new value. */
export function AnimatedINR({ value }) {
  const ref = useRef(null)
  const shown = useRef(value)
  const reduce = useReducedMotion()
  // React renders the first value only; after that the text is driven by the animation.
  const [initial] = useState(() => formatINR(value))

  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (reduce) {
      shown.current = value
      node.textContent = formatINR(value)
      return
    }
    const controls = animate(shown.current, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        shown.current = v
        node.textContent = formatINR(v)
      },
    })
    return () => controls.stop()
  }, [value, reduce])

  return (
    <>
      <span ref={ref} aria-hidden="true" className="num">{initial}</span>
      <span className="sr-only">{formatINR(value)}</span>
    </>
  )
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

/* A labelled number box paired with a slider. */
export function Field({ label, value, onChange, min, max, step, kind = 'money', hint }) {
  const id = useId()
  const [draft, setDraft] = useState(null)
  const pct = ((clamp(value, min, max) - min) / (max - min)) * 100

  const show = (v) =>
    kind === 'money' ? formatINR(v) : String(Number(v.toFixed(2)))
  const fmtEnd = (v) =>
    kind === 'money' ? formatINR(v) : kind === 'percent' ? `${v}%` : kind === 'years' ? `${v} ${v === 1 ? 'yr' : 'yrs'}` : `${v} mo`

  const commit = (text) => {
    const n = parseFloat(String(text).replace(/[^\d.]/g, ''))
    if (!Number.isNaN(n)) onChange(clamp(kind === 'money' ? Math.round(n) : n, min, max))
    setDraft(null)
  }

  return (
    <div className="py-4">
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="text-[15px]">{label}</label>
        <div className="flex h-11 w-36 shrink-0 sm:w-40 items-center rounded-lg border border-line px-3 focus-within:border-accent">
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
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-3.5">
      <dt>{label}</dt>
      <dd className={`num text-right ${strong ? 'font-semibold' : 'font-medium'}`}>{value}</dd>
    </div>
  )
}

/* Static two-part bar showing how the total splits between principal and interest. */
export function SplitBar({ principal, interest }) {
  const total = principal + interest || 1
  const p = (principal / total) * 100
  return (
    <div className="mt-6">
      <div className="flex h-2 overflow-hidden rounded-full bg-line" role="img"
        aria-label={`Principal ${Math.round(p)}%, interest ${Math.round(100 - p)}%`}>
        <div className="bg-accent" style={{ width: `${p}%` }} />
      </div>
      <div className="mt-3 flex gap-6 text-sm">
        <span className="flex items-center gap-2"><i className="size-2.5 rounded-full bg-accent" />Principal {Math.round(p)}%</span>
        <span className="flex items-center gap-2"><i className="size-2.5 rounded-full bg-line" />Interest {Math.round(100 - p)}%</span>
      </div>
    </div>
  )
}

/* Standard tool layout: inputs left, results right; stacked on small screens. */
export function ToolLayout({ title, intro, inputs, results }) {
  return (
    <section aria-labelledby="tool-title">
      <h2 id="tool-title" className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
      <p className="mt-1.5 max-w-xl">{intro}</p>
      <div className="mt-8 grid gap-10 md:grid-cols-2 md:gap-14">
        <div className="-my-4">{inputs}</div>
        <div className="self-start rounded-2xl border border-line p-5 sm:p-8">{results}</div>
      </div>
    </section>
  )
}

export function Headline({ label, children, note }) {
  return (
    <div className="pb-6">
      <p className="text-sm">{label}</p>
      <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">{children}</p>
      {note && <p className="mt-2 text-sm">{note}</p>}
    </div>
  )
}

export function GroupLabel({ children }) {
  return <h3 className="pt-6 text-sm font-semibold uppercase tracking-wider first:pt-4">{children}</h3>
}
