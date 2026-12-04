import { useState } from 'react'
import { AnimatePresence, m, useTransform } from 'framer-motion'
import { formatINR } from '../lib/finance.js'
import { useMotionTokens, useSmooth } from './motion.js'
import { RollingINR } from './ui.jsx'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/* EMI: a ring split into principal and interest that reshapes as sliders move. */
export function LoanRing({ principal, interest }) {
  const t = useMotionTokens()
  const p = principal / (principal + interest || 1)
  const GAP = 0.012
  const draw = t.reduce ? t.spring : { ...t.soft, delay: 0.1 }
  return (
    <div className="relative size-32 shrink-0 sm:size-36">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <m.circle cx="60" cy="60" r="52" fill="none" stroke="var(--c-accent)" strokeWidth="9"
          initial={{ pathLength: t.reduce ? p - GAP : 0 }} animate={{ pathLength: Math.max(p - GAP, 0) }} transition={draw} />
        <m.circle cx="60" cy="60" r="52" fill="none" stroke="var(--c-body)" strokeWidth="9"
          initial={{ pathLength: t.reduce ? 1 - p - GAP : 0, rotate: p * 360 }}
          animate={{ pathLength: Math.max(1 - p - GAP, 0), rotate: p * 360 }} transition={draw} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-2xl font-semibold leading-none">{Math.round(p * 100)}%</span>
        <span className="mt-1 text-xs">principal</span>
      </div>
    </div>
  )
}

/* Share of the loan still owed after k of n months (independent of the amount). */
function balanceFraction(annualRate, n, k) {
  const i = annualRate / 1200
  if (i === 0) return 1 - k / n
  const f = Math.pow(1 + i, n)
  return (f - Math.pow(1 + i, k)) / (f - 1)
}

/* Schedule: the balance curve draws itself; a dot marks the chosen year and can be dragged along. */
export function BalanceCurve({ amount, rate, years }) {
  const t = useMotionTokens()
  const [picked, setPicked] = useState(null)
  const year = clamp(picked ?? Math.ceil(years / 2), 1, years)
  const W = 320, H = 132, PAD = 10, STEPS = 64

  const rS = useSmooth(rate)
  const nS = useSmooth(years * 12)
  const kS = useSmooth(year * 12, { stiffness: 220, damping: 30 })
  const yOf = (f) => PAD + (1 - f) * (H - 2 * PAD)

  const line = useTransform(() => {
    const r = rS.get(), n = nS.get()
    let d = ''
    for (let s = 0; s <= STEPS; s++) d += `${s ? 'L' : 'M'}${((s / STEPS) * W).toFixed(2)} ${yOf(balanceFraction(r, n, (n * s) / STEPS)).toFixed(2)}`
    return d
  })
  const area = useTransform(() => `${line.get()} L${W} ${H} L0 ${H} Z`)
  const cx = useTransform(() => (kS.get() / nS.get()) * W)
  const cy = useTransform(() => yOf(balanceFraction(rS.get(), nS.get(), kS.get())))

  const left = amount * balanceFraction(rate, years * 12, year * 12)
  const pick = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    setPicked(clamp(Math.round(((e.clientX - box.left) / box.width) * years), 1, years))
  }
  const onKey = (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (step) { e.preventDefault(); setPicked(clamp(year + step, 1, years)) }
  }

  return (
    <div>
      <p className="text-sm">After year <span className="num font-medium">{year}</span>, still to repay</p>
      <p className="mt-1.5 text-xl font-semibold"><RollingINR value={left} /></p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-4 w-full cursor-ew-resize touch-pan-y overflow-visible"
        role="slider" tabIndex={0}
        aria-label="Balance left over time. Use arrow keys to pick a year."
        aria-valuemin={1} aria-valuemax={years} aria-valuenow={year}
        aria-valuetext={`Year ${year}: ${formatINR(left)} left`}
        onPointerDown={pick} onPointerMove={(e) => (e.buttons || e.pointerType === 'mouse') && pick(e)} onKeyDown={onKey}
      >
        <line x1="0" x2={W} y1={H - PAD} y2={H - PAD} stroke="var(--c-line)" />
        <m.path d={area} fill="var(--c-accent)" initial={{ opacity: 0 }} animate={{ opacity: 0.08 }}
          transition={t.reduce ? t.spring : { duration: 0.6, delay: 0.9 }} />
        <m.path d={line} fill="none" stroke="var(--c-accent)" strokeWidth="2" strokeLinecap="round"
          initial={{ pathLength: t.reduce ? 1 : 0 }} animate={{ pathLength: 1 }}
          transition={t.reduce ? t.spring : { duration: 1.1, ease: [0.65, 0, 0.35, 1], delay: 0.15 }} />
        <m.line x1={cx} x2={cx} y1={cy} y2={H - PAD} stroke="var(--c-body)" strokeDasharray="2 3"
          initial={{ opacity: 0 }} animate={{ opacity: 0.6 }} transition={t.reduce ? t.spring : { delay: 0.8 }} />
        <m.circle cx={cx} cy={cy} fill="var(--c-accent)" stroke="var(--c-bg)" strokeWidth="2.5"
          initial={{ r: t.reduce ? 5 : 0 }} animate={{ r: 5 }}
          transition={t.reduce ? t.spring : { ...t.spring, delay: 0.15 + 1.1 * (year / years) }} />
      </svg>
      <div className="num mt-2 flex justify-between text-xs">
        <span>Start · {formatINR(amount)}</span>
        <span>Drag to pick a year</span>
        <span>Year {years}</span>
      </div>
    </div>
  )
}

/* Prepayment: one dot per month; months you no longer pay drop away, latest first. */
export function MonthGrid({ total, kept, prepayMonth }) {
  const t = useMotionTokens()
  return (
    <div>
      <div className="grid max-w-[320px] gap-[3px]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}
        role="img" aria-label={`${kept} of ${total} monthly payments remain after the part payment.`}>
        {Array.from({ length: total }, (_, i) => {
          const month = i + 1
          const saved = month > kept
          return (
            <m.span
              key={month}
              className={`aspect-square rounded-full ${month === prepayMonth ? 'bg-accent' : 'bg-body'}`}
              initial={false}
              animate={{ scale: saved ? 0.35 : month === prepayMonth ? 1.15 : 1, opacity: saved ? 0.22 : 1 }}
              transition={t.reduce ? t.spring : { ...t.spring, delay: Math.min((total - month) * 0.004, 0.9) }}
            />
          )
        })}
      </div>
      <p className="mt-3 text-xs">Each dot is one month · each row is two years</p>
    </div>
  )
}

/* Compare: two stacked bars (principal + interest) growing side by side. */
export function CompareBars({ a, b }) {
  const t = useMotionTokens()
  const max = Math.max(a.totalPayable, b.totalPayable) || 1
  const HEIGHT = 144
  const bar = (s, i) => {
    const tr = t.reduce ? t.spring : { ...t.soft, delay: 0.15 + i * 0.12 }
    const totalScale = s.totalPayable / max
    return (
      <div key={i} className="flex flex-col items-center">
        <div className="relative w-full max-w-[84px]" style={{ height: HEIGHT }}>
          <m.span className="num absolute inset-x-0 bottom-0 block text-center text-xs font-medium"
            initial={{ y: t.reduce ? -totalScale * HEIGHT - 6 : -6 }} animate={{ y: -totalScale * HEIGHT - 6 }} transition={tr}>
            {formatINR(s.totalPayable)}
          </m.span>
          <m.div className="absolute inset-x-0 bottom-0 h-full origin-bottom bg-body"
            initial={{ scaleY: t.reduce ? totalScale : 0 }} animate={{ scaleY: totalScale }} transition={tr} />
          <m.div className="absolute inset-x-0 bottom-0 h-full origin-bottom bg-accent"
            initial={{ scaleY: t.reduce ? s.principal / max : 0 }} animate={{ scaleY: s.principal / max }} transition={tr} />
        </div>
      </div>
    )
  }
  return (
    <div className="pt-6" aria-hidden="true">
      <div className="grid grid-cols-2 gap-3 border-b border-line sm:gap-4">{[a, b].map(bar)}</div>
    </div>
  )
}

/* Affordability: salary split into existing EMIs, the new EMI and what is left, with the safe-limit marker. */
export function IncomeBar({ salary, existing, newEmi, share }) {
  const t = useMotionTokens()
  const s = salary || 1
  return (
    <div role="img" aria-label={`Existing EMIs ${Math.round((existing / s) * 100)}%, new EMI ${Math.round((newEmi / s) * 100)}% of salary. Safe limit ${share}%.`}>
      <div className="relative h-3 overflow-x-clip">
        <div className="absolute inset-0 overflow-hidden rounded-full bg-line">
          <m.div className="absolute inset-0 origin-left bg-accent" initial={false}
            animate={{ scaleX: clamp((existing + newEmi) / s, 0, 1) }} transition={t.soft} />
          <m.div className="absolute inset-0 origin-left bg-body" initial={false}
            animate={{ scaleX: clamp(existing / s, 0, 1) }} transition={t.soft} />
        </div>
        <m.div className="absolute -inset-y-1.5 left-0 w-full" initial={false} animate={{ x: `${share}%` }} transition={t.spring}>
          <span className="absolute inset-y-0 -ml-px w-0.5 rounded-full bg-head" />
        </m.div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        <span className="flex items-center gap-2"><i className="size-2.5 rounded-full bg-body" />Existing EMIs</span>
        <span className="flex items-center gap-2"><i className="size-2.5 rounded-full bg-accent" />New loan EMI</span>
        <span className="flex items-center gap-2"><i className="h-3 w-0.5 rounded-full bg-head" />{share}% limit</span>
      </div>
    </div>
  )
}

/* Rate change: a centre-zero beam that leans right when the EMI rises and left when it falls. */
export function ChangeBeam({ pct }) {
  const t = useMotionTokens()
  const RANGE = 20 // ±20% fills each half
  const amount = clamp(Math.abs(pct) / RANGE, 0, 1)
  return (
    <div aria-hidden="true">
      <div className="relative h-3 rounded-full bg-line">
        <m.div className="absolute inset-y-0 left-1/2 w-1/2 origin-left rounded-r-full bg-accent" initial={false}
          animate={{ scaleX: pct > 0 ? amount : 0 }} transition={t.soft} />
        <m.div className="absolute inset-y-0 right-1/2 w-1/2 origin-right rounded-l-full bg-accent" initial={false}
          animate={{ scaleX: pct < 0 ? amount : 0 }} transition={t.soft} />
        <span className="absolute -inset-y-1.5 left-1/2 -ml-px w-0.5 rounded-full bg-head" />
      </div>
      <div className="num mt-2 flex justify-between text-xs">
        <span>EMI −{RANGE}%</span>
        <AnimatePresence mode="popLayout" initial={false}>
          <m.span key={Math.sign(Math.round(pct * 10))} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: t.exit }} transition={t.enter} className="font-medium">
            {Math.abs(pct) < 0.05 ? 'No change' : `${pct > 0 ? '+' : '−'}${Math.abs(pct).toFixed(1)}% a month`}
          </m.span>
        </AnimatePresence>
        <span>+{RANGE}%</span>
      </div>
    </div>
  )
}
