// Core loan maths. Totals use the unrounded EMI (as banks quote them);
// only the displayed EMI is rounded to the nearest rupee.

export function emi(principal, annualRate, months) {
  if (principal <= 0 || months <= 0) return 0
  const r = annualRate / 12 / 100
  if (r === 0) return principal / months
  const f = Math.pow(1 + r, months)
  return (principal * r * f) / (f - 1)
}

export function loanSummary(principal, annualRate, years) {
  const months = Math.round(years * 12)
  const monthly = emi(principal, annualRate, months)
  const total = monthly * months
  return { emi: monthly, months, principal, totalInterest: total - principal, totalPayable: total }
}

// Month-by-month amortisation with an optional one-time part payment
// made right after the EMI of month `prepayMonth`. The EMI stays the same,
// so a part payment shortens the loan.
export function amortise(principal, annualRate, months, prepay = 0, prepayMonth = 0) {
  const r = annualRate / 12 / 100
  const monthly = emi(principal, annualRate, months)
  const rows = []
  let balance = principal
  for (let m = 1; balance > 0.005 && m <= months; m++) {
    const interest = balance * r
    let principalPaid = Math.min(monthly - interest, balance)
    balance -= principalPaid
    let extra = 0
    if (prepay > 0 && m === prepayMonth) {
      extra = Math.min(prepay, balance)
      balance -= extra
    }
    rows.push({ month: m, interest, principal: principalPaid + extra, prepaid: extra, balance: Math.max(balance, 0) })
  }
  return rows
}

export function yearlySchedule(principal, annualRate, years) {
  const rows = amortise(principal, annualRate, Math.round(years * 12))
  const out = []
  rows.forEach((row) => {
    const y = Math.ceil(row.month / 12)
    if (!out[y - 1]) out[y - 1] = { year: y, principal: 0, interest: 0, balance: 0 }
    out[y - 1].principal += row.principal
    out[y - 1].interest += row.interest
    out[y - 1].balance = row.balance
  })
  return out
}

export function prepaymentEffect(principal, annualRate, years, amount, month) {
  const months = Math.round(years * 12)
  const base = amortise(principal, annualRate, months)
  const withPrepay = amortise(principal, annualRate, months, amount, month)
  const sum = (rows) => rows.reduce((s, r) => s + r.interest, 0)
  const baseInterest = sum(base)
  const newInterest = sum(withPrepay)
  return {
    emi: emi(principal, annualRate, months),
    baseInterest,
    newInterest,
    interestSaved: baseInterest - newInterest,
    newMonths: withPrepay.length,
    monthsSaved: months - withPrepay.length,
  }
}

// Largest loan whose EMI fits the given monthly budget.
export function maxLoanForEmi(monthlyBudget, annualRate, months) {
  if (monthlyBudget <= 0 || months <= 0) return 0
  const r = annualRate / 12 / 100
  if (r === 0) return monthlyBudget * months
  const f = Math.pow(1 + r, months)
  return (monthlyBudget * (f - 1)) / (r * f)
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
export const formatINR = (n) => '₹' + inr.format(Math.round(n || 0))
export const formatNumber = (n) => inr.format(Math.round(n || 0))

export function formatMonths(total) {
  const y = Math.floor(total / 12)
  const m = total % 12
  const parts = []
  if (y) parts.push(`${y} ${y === 1 ? 'year' : 'years'}`)
  if (m) parts.push(`${m} ${m === 1 ? 'month' : 'months'}`)
  return parts.join(' ') || '0 months'
}

// "1 yr 5 mo", "2 yr", "7 mo"
export function formatSooner(saved) {
  const y = Math.floor(saved / 12)
  const m = saved % 12
  return [y && `${y} yr`, m && `${m} mo`].filter(Boolean).join(' ')
}

// ---------- Education loan ----------
// Built around how student loans (PM-Vidyalaxmi style) work:
// - Money is taken out bit by bit: a regular amount each month (or every 15 days)
//   during the course, plus one-off amounts such as term fees.
// - Moratorium = course + a period after it (1 year by default; some banks
//   give 6 months, 2 or 3 years). During it the bank charges simple interest
//   only on money already taken out; nothing compounds. Interest you don't pay
//   is added to the loan once, when EMIs start.
// - Any payment you make while studying clears that pending interest first;
//   anything extra reduces the loan itself.
// - Optional 3% interest subsidy during the moratorium (on up to ₹10 lakh).
// - Floating rate: one starting rate plus any number of changes, each from a
//   given loan year (year 1 = first year of the course). The EMI is reset
//   whenever the rate changes.
export const SUBSIDY_PCT = 3
export const SUBSIDY_CAP = 1000000
// Fees are entered one line per term. We assume 3 terms a year (as at the
// IIMs), each paid at its start: term 1 in month 1, term 2 in month 5, and so on.
export const TERMS_PER_YEAR = 3
export const termMonth = (term) => (term - 1) * (12 / TERMS_PER_YEAR) + 1

// A rate change starts in a given loan month (month 1 = first month of the
// course). Older entries that give only a year start in that year's first month.
const changeMonth = (c) => c.month ?? (c.year - 1) * 12 + 1
export function rateForMonth(rate, changes, month) {
  let r = rate
  ;[...(changes || [])].sort((a, b) => changeMonth(a) - changeMonth(b)).forEach((c) => { if (changeMonth(c) <= month) r = c.rate })
  return r
}
export const rateForYear = (rate, changes, year) => rateForMonth(rate, changes, (year - 1) * 12 + 1)

export function educationLoan({
  rate, rateChanges = [], courseYears, regular = 0, frequency = 'monthly', oneOffs = [],
  fees = [], others = [], payMonthly = 0, payments = [], subsidy = false, repayYears,
  moratoriumYears = 1, // moratorium after the course ends
  onRateChange = 'emi', // 'emi': new EMI, same end date. 'tenure': same EMI, loan ends earlier or later.
}) {
  // fees: one amount per term (line 1 = term 1). others: { month, amount } taken when needed.
  // payments: interest actually paid, one amount per month (line 1 = month 1).
  oneOffs = [
    ...oneOffs,
    ...fees.slice(0, Math.round(courseYears * TERMS_PER_YEAR)).map((amount, i) => ({ month: termMonth(i + 1), amount })),
    ...others,
  ]
  const courseMonths = Math.round(courseYears * 12)
  const graceMonths = Math.max(0, Math.round(moratoriumYears * 12))
  const moratoriumMonths = courseMonths + graceMonths
  const fortnightly = frequency === 'fortnightly'
  let owed = 0, taken = 0, pending = 0, interestStudy = 0, subsidyTotal = 0
  let paidInterest = 0, paidPrincipal = 0
  const cashInterest = [] // interest actually paid in each loan year
  for (let m = 0; m < moratoriumMonths; m++) {
    const year = Math.floor(m / 12) + 1
    const yRate = rateForMonth(rate, rateChanges, m + 1)
    let base = owed // amount owed for the whole month
    if (m < courseMonths && regular > 0) {
      if (fortnightly) { owed += 2 * regular; taken += 2 * regular; base += regular * 1.5 } // 2nd one only half the month
      else { owed += regular; taken += regular; base += regular }
    }
    oneOffs.forEach((o) => { if (o.month === m + 1 && o.amount > 0) { owed += o.amount; taken += o.amount; base += o.amount } })
    let interest = base * (yRate / 1200)
    if (subsidy) {
      const s = Math.min(interest, Math.min(base, SUBSIDY_CAP) * (SUBSIDY_PCT / 1200))
      interest -= s
      subsidyTotal += s
    }
    interestStudy += interest
    pending += interest
    let pay = payMonthly + (payments[m] || 0)
    const toInterest = Math.min(pay, pending)
    pending -= toInterest
    pay -= toInterest
    const toPrincipal = Math.min(pay, owed)
    owed -= toPrincipal
    paidInterest += toInterest
    paidPrincipal += toPrincipal
    cashInterest[year - 1] = (cashInterest[year - 1] || 0) + toInterest
  }
  for (let i = 0; i < Math.ceil(moratoriumMonths / 12); i++) cashInterest[i] = cashInterest[i] || 0
  const startBalance = owed + pending
  const startYear = Math.floor(moratoriumMonths / 12) + 1 // loan year in which EMIs start
  const totalMonths = Math.round(repayYears * 12)
  let balance = startBalance, repayInterest = 0, paidRepay = 0, firstEmi = 0, maxEmi = 0, maxEmiRate = rate
  let current = 0, currentRate = null, repayMonths = 0, yInterest = 0
  const years = []
  // 'study' = course years; 'grace' = moratorium years after the course (you can be earning then).
  for (let i = 0; i < cashInterest.length; i++) years.push({ year: i + 1, phase: i + 1 <= courseYears ? 'study' : 'grace', rate: rateForYear(rate, rateChanges, i + 1), emi: 0, interest: cashInterest[i] || 0 })
  // Month by month, so a rate change can start in any month.
  for (let k = 0; balance > 0.005 && k < totalMonths + 600; k++) {
    const r = rateForMonth(rate, rateChanges, moratoriumMonths + k + 1)
    const left = Math.max(12, totalMonths - k)
    if (k === 0) { current = emi(balance, r, totalMonths); firstEmi = current }
    else if (r !== currentRate && onRateChange === 'emi') current = emi(balance, r, Math.max(1, totalMonths - k))
    const interest = balance * (r / 1200)
    if (current <= interest + 0.01) current = emi(balance, r, left) // the EMI must at least cover the interest
    currentRate = r
    if (current > maxEmi + 0.005) { maxEmi = current; maxEmiRate = r }
    const p = Math.min(current, balance + interest)
    balance -= p - interest
    yInterest += interest
    repayInterest += interest
    paidRepay += p
    repayMonths++
    const loanMonth = moratoriumMonths + k + 1
    if (loanMonth % 12 === 0 || balance <= 0.005) {
      const year = Math.ceil(loanMonth / 12)
      const last = years.at(-1)
      // A moratorium that ends mid-year shares that loan year with the first EMIs.
      if (last && last.year === year) Object.assign(last, { phase: 'emi', rate: r, emi: current, interest: last.interest + yInterest, balance: Math.max(balance, 0) })
      else years.push({ year, phase: 'emi', rate: r, emi: current, interest: yInterest, balance: Math.max(balance, 0) })
      yInterest = 0
    }
  }
  return {
    courseMonths, graceMonths, moratoriumMonths, startYear, startMonth: moratoriumMonths + 1, taken,
    oneOffs: oneOffs.filter((o) => o.amount > 0 && o.month >= 1 && o.month <= moratoriumMonths),
    interestDuringStudy: interestStudy, subsidy: subsidyTotal,
    paidDuringStudy: paidInterest, principalPaidDuringStudy: paidPrincipal, addedToLoan: pending,
    startBalance, firstEmi, maxEmi, maxEmiRate, rateChanges: maxEmi > firstEmi + 0.5,
    repayMonths, plannedMonths: totalMonths,
    repayInterest, totalInterest: interestStudy + repayInterest,
    totalPaid: paidInterest + paidPrincipal + paidRepay, years,
  }
}

// ---------- Section 80E tax saving ----------
// Interest paid on an education loan is deductible, with no cap, in the year
// you start paying interest and the seven years after it (8 years in all).
// Only interest actually paid counts, and only out of taxable income (old regime).
// `years` comes from educationLoan(): interest paid in each loan year.
// Course years save tax only if you had taxable income then, but paying
// interest in them still starts the 8-year clock. Moratorium years after the
// course count, since you can be earning by then.
export function tax80E(years, slabPct, { incomeWhileStudying = false, cessPct = 4 } = {}) {
  const rate = (slabPct / 100) * (1 + cessPct / 100)
  const start = years.findIndex((y) => y.interest > 0.5)
  const rows = (start < 0 ? [] : years.slice(start, start + 8)).map((y) => {
    const counts = y.phase !== 'study' || incomeWhileStudying // after the course you can be earning
    return { year: y.year, phase: y.phase, interest: y.interest, saved: counts ? y.interest * rate : 0 }
  })
  const total = rows.reduce((s, r) => s + r.saved, 0)
  const lostYears = rows.filter((r) => r.saved === 0 && r.interest > 0.5).length
  return { rows, total, lostYears, firstYear: rows[0]?.year ?? null }
}

// ---------- Present value and ROI ----------
export const presentValue = (amount, ratePct, years) => amount / Math.pow(1 + ratePct / 100, years)

export function npv(ratePct, flows) {
  return flows.reduce((s, f, t) => s + f / Math.pow(1 + ratePct / 100, t), 0)
}

// IRR by bisection; returns null if the flows never break even.
export function irr(flows) {
  let lo = -99, hi = 1000
  const f = (r) => npv(r, flows)
  if (f(lo) * f(hi) > 0) return null
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid
  }
  return (lo + hi) / 2
}

// MBA return: you pay the full cost and give up your current salary for the
// course years, then earn the post-MBA salary instead of the old one.
// Both salaries grow each year; gains are measured over the chosen horizon.
// NPV compares the degree with investing the same money in the market instead.
export function mbaReturn({ cost, courseYears, oldSalary, newSalary, oldGrowth, newGrowth, horizon, marketReturn }) {
  const flows = []
  for (let t = 0; t < courseYears; t++) {
    const lost = oldSalary * Math.pow(1 + oldGrowth / 100, t)
    flows.push(-(cost / courseYears) - lost)
  }
  for (let k = 0; k < horizon; k++) {
    const t = courseYears + k
    const before = oldSalary * Math.pow(1 + oldGrowth / 100, t)
    const after = newSalary * Math.pow(1 + newGrowth / 100, k)
    flows.push(after - before)
  }
  const invested = -flows.slice(0, courseYears).reduce((s, f) => s + f, 0)
  let running = 0, payback = null
  flows.forEach((f, t) => {
    const prev = running
    running += f
    if (payback === null && prev < 0 && running >= 0) payback = t - 1 + (-prev / f) - courseYears + 1
  })
  return {
    flows, invested, npv: npv(marketReturn, flows), irr: irr(flows),
    totalGain: flows.reduce((s, f) => s + f, 0), payback,
  }
}

// ---------- Step-up EMI ----------
// The EMI starts lower and rises by a fixed % each year, set so the loan
// still ends on time. Finds the starting EMI by bisection.
function stepUpRun(principal, annualRate, years, growthPct, start) {
  const r = annualRate / 1200
  let bal = principal, interest = 0, paid = 0
  const emis = []
  for (let y = 0; y < years; y++) {
    const e = start * Math.pow(1 + growthPct / 100, y)
    emis.push(e)
    for (let k = 0; k < 12; k++) {
      const i = bal * r
      interest += i
      const pay = Math.min(e, bal + i)
      paid += pay
      bal = bal + i - pay
    }
  }
  return { bal, interest, paid, emis }
}

export function stepUpEmi(principal, annualRate, years, growthPct) {
  const flat = emi(principal, annualRate, Math.round(years * 12))
  let lo = 0, hi = flat
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2
    if (stepUpRun(principal, annualRate, years, growthPct, mid).bal > 0) lo = mid; else hi = mid
  }
  const run = stepUpRun(principal, annualRate, years, growthPct, hi)
  return { firstEmi: hi, lastEmi: run.emis.at(-1), emis: run.emis, totalInterest: run.interest, flatEmi: flat, flatInterest: flat * years * 12 - principal }
}

// Year-by-year step-up schedule: the monthly EMI in each year, what you pay,
// how it splits into interest and principal, and the balance at year end.
export function stepUpYears(principal, annualRate, years, growthPct) {
  const { firstEmi } = stepUpEmi(principal, annualRate, years, growthPct)
  const r = annualRate / 1200
  let bal = principal
  const rows = []
  for (let y = 0; y < years; y++) {
    const e = firstEmi * Math.pow(1 + growthPct / 100, y)
    let paid = 0, interest = 0
    for (let k = 0; k < 12; k++) {
      const i = bal * r
      const pay = Math.min(e, bal + i)
      interest += i
      paid += pay
      bal = bal + i - pay
    }
    rows.push({ year: y + 1, emi: e, paid, interest, principal: paid - interest, balance: Math.max(bal, 0) })
  }
  return rows
}

// ---------- Part payments: once, every year or every month ----------
// Banks add 18% GST on top of any prepayment charge.
export const GST_ON_CHARGE = 0.18
// `start` is the EMI number after which the first part payment is made.
// lower = 'tenure' keeps the EMI and ends the loan sooner (what most banks do);
// lower = 'emi' keeps the end date and recalculates a smaller EMI after each payment.
export function prepaymentPlan(principal, annualRate, years, { amount, start, every = 'once', lower = 'tenure', chargePct = 0 }) {
  const months = Math.round(years * 12)
  const r = annualRate / 1200
  const baseEmi = emi(principal, annualRate, months)
  const baseInterest = baseEmi * months - principal
  const paysIn = (m) => m >= start && (every === 'month' || (every === 'year' ? (m - start) % 12 === 0 : m === start))
  let balance = principal, monthly = baseEmi, interest = 0, prepaid = 0, charge = 0, m = 0
  while (balance > 0.005 && m < months) {
    m++
    const i = balance * r
    interest += i
    balance -= Math.min(monthly - i, balance)
    if (amount > 0 && balance > 0.005 && paysIn(m)) {
      const extra = Math.min(amount, balance)
      balance -= extra
      prepaid += extra
      charge += (extra * chargePct) / 100
      if (lower === 'emi' && balance > 0.005) monthly = emi(balance, annualRate, months - m)
    }
  }
  return {
    emi: baseEmi, newEmi: lower === 'emi' ? monthly : baseEmi,
    baseInterest, newInterest: interest, interestSaved: baseInterest - interest,
    newMonths: m, monthsSaved: months - m, totalPrepaid: prepaid,
    charge, gst: charge * GST_ON_CHARGE, totalCharge: charge * (1 + GST_ON_CHARGE),
    netSaved: baseInterest - interest - charge * (1 + GST_ON_CHARGE),
  }
}

// ---------- True cost with fees ----------
// A processing fee is paid on day one, so you get less money than you repay
// EMIs on. The true rate is the yearly rate (monthly rate × 12, the way banks
// quote rates) at which the money you actually receive equals your EMIs.
export function trueRate(principal, annualRate, months, fee) {
  const monthly = emi(principal, annualRate, months)
  const received = principal - fee
  if (fee <= 0 || received <= 0) return annualRate
  const pv = (rm) => (rm === 0 ? monthly * months : (monthly * (1 - Math.pow(1 + rm, -months))) / rm)
  let lo = 0, hi = 1
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2
    if (pv(mid) > received) lo = mid; else hi = mid
  }
  return ((lo + hi) / 2) * 1200
}

// ---------- Dated schedule ----------
// `startMonth` is "YYYY-MM", the month of the first EMI. Rows are grouped by
// Indian financial year (April to March), the way banks issue interest
// certificates for tax claims.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function monthLabel(y, m) { return `${MONTHS[m]} ${y}` }

export function datedSchedule(principal, annualRate, years, startMonth) {
  const [y0, m0] = startMonth.split('-').map(Number)
  const rows = amortise(principal, annualRate, Math.round(years * 12)).map((row, i) => {
    const idx = m0 - 1 + i
    const y = y0 + Math.floor(idx / 12)
    const m = idx % 12
    const fy = m >= 3 ? y : y - 1
    return { ...row, y, m, label: monthLabel(y, m), fy: `FY ${fy}-${String((fy + 1) % 100).padStart(2, '0')}` }
  })
  const byFy = []
  rows.forEach((row) => {
    let g = byFy.at(-1)
    if (!g || g.fy !== row.fy) { g = { fy: row.fy, from: row.label, principal: 0, interest: 0, balance: 0, emis: 0 }; byFy.push(g) }
    g.principal += row.principal
    g.interest += row.interest
    g.balance = row.balance
    g.to = row.label
    g.emis++
  })
  return { rows, byFy, last: rows.at(-1)?.label }
}
