import { m } from 'framer-motion'
import { useMotionTokens } from './motion.js'

/*
  Magnitude mark: two see-through peaks, blue and violet, overlapping to form
  an M. The peaks rise into place on load, one after the other.
*/
const PEAKS = [
  { d: 'M4.5 25.5 11.5 7l7 18.5z', fill: '#2563eb', opacity: 0.92 },
  { d: 'M13.5 25.5 20.5 7l7 18.5z', fill: '#8b5cf6', opacity: 0.82 },
]

export default function Logo({ className = 'size-8' }) {
  const t = useMotionTokens()
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {PEAKS.map((p, i) => (
        <m.path key={i} d={p.d} fill={p.fill} stroke={p.fill} strokeWidth="2" strokeLinejoin="round"
          style={{ transformBox: 'fill-box', transformOrigin: 'bottom' }}
          initial={{ scaleY: t.reduce ? 1 : 0.2, opacity: t.reduce ? p.opacity : 0 }}
          animate={{ scaleY: 1, opacity: p.opacity }}
          transition={t.reduce ? t.spring : { ...t.soft, delay: 0.1 + i * 0.12 }} />
      ))}
    </svg>
  )
}
