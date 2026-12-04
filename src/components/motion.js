import { useEffect } from 'react'
import { useMotionValue, useReducedMotion, useSpring } from 'framer-motion'

// One shared rhythm for the whole site.
// Springs are critically damped (no bounce) so data never overshoots its true value.
export const SPRING = { type: 'spring', stiffness: 160, damping: 26, mass: 0.9 }
export const SPRING_SOFT = { type: 'spring', stiffness: 90, damping: 22 }
export const EASE_OUT = [0.22, 1, 0.36, 1]
export const ENTER = { duration: 0.32, ease: EASE_OUT }
export const EXIT = { duration: 0.18, ease: [0.4, 0, 1, 1] } // exits ~60% of enter
export const STAGGER = 0.045
export const INSTANT = { duration: 0 }

/** Transitions to use, or instant ones when the visitor prefers reduced motion. */
export function useMotionTokens() {
  const reduce = useReducedMotion()
  return reduce
    ? { reduce, spring: INSTANT, soft: INSTANT, enter: INSTANT, exit: INSTANT, stagger: 0 }
    : { reduce, spring: SPRING, soft: SPRING_SOFT, enter: ENTER, exit: EXIT, stagger: STAGGER }
}

/** A number that glides to each new value (or jumps, under reduced motion). */
export function useSmooth(value, config = { stiffness: 140, damping: 26 }) {
  const reduce = useReducedMotion()
  const spring = useSpring(value, config)
  const raw = useMotionValue(value)
  useEffect(() => {
    raw.set(value)
    if (reduce) spring.jump(value)
    else spring.set(value)
  }, [value, reduce, raw, spring])
  return reduce ? raw : spring
}

/* Variants for staggered reveals. */
export const listVariants = (t) => ({
  hidden: {},
  show: { transition: { staggerChildren: t.stagger, delayChildren: t.reduce ? 0 : 0.05 } },
})
export const itemVariants = (t) => ({
  hidden: { opacity: 0, y: t.reduce ? 0 : 8 },
  show: { opacity: 1, y: 0, transition: t.enter },
})
