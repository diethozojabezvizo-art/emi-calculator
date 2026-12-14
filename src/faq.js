// Single source for the FAQ: rendered on the page and injected into
// index.html as FAQPage structured data at build time (see vite.config.js).
export const FAQ = [
  {
    q: 'What is an EMI?',
    a: 'EMI stands for Equated Monthly Instalment. It is the fixed amount you pay the bank every month until your loan is fully repaid. Each EMI has two parts: interest on the amount you still owe, and a portion of the loan itself (the principal).',
  },
  {
    q: 'How is EMI calculated?',
    a: 'Banks use the formula EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1), where P is the loan amount, r is the monthly interest rate (yearly rate ÷ 12 ÷ 100) and n is the number of monthly instalments. For example, ₹25,00,000 at 8.1% for 24 years gives an EMI of ₹19,715.',
  },
  {
    q: 'Why do I pay more interest in the early years?',
    a: 'Interest is charged on the balance you still owe. At the start the balance is highest, so most of each EMI goes to interest. As the balance falls, more of each EMI goes towards the principal.',
  },
  {
    q: 'Does a part payment finish my loan sooner or lower my EMI?',
    a: 'Most banks keep the EMI the same and finish the loan sooner, which saves the most interest. Some let you pay less each month instead, with the same end date. Part payments on floating-rate home loans taken by individuals usually carry no penalty in India.',
  },
  {
    q: 'How much loan can I afford?',
    a: 'A common rule is to keep all your EMIs together under 40% to 50% of your monthly take-home pay. Banks check this ratio, called FOIR, before approving a loan.',
  },
  {
    q: 'Are these results exact?',
    a: 'They are close estimates for planning. Your bank’s figures may differ slightly because of processing fees, the exact disbursement date and how it rounds each instalment.',
  },
]
