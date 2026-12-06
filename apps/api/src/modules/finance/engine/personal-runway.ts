// ============================================================================
// FILE: /apps/api/src/modules/finance/engine/personal-runway.ts
// ============================================================================
// Personal runway calculator (FEAT-049 in the generated features backlog).
// Pure: no DB, no clock, no network. Answers one question honestly: given
// what the owner personally spends each month, what the portfolio
// actually pays them, and what they have saved, how many months can they
// keep going?
//
// Policy (every choice has a written reason):
//   - All three inputs are supplied by the owner, never guessed. The
//     engine has no way to know someone's personal expenses or which
//     income is take-home versus reinvested, so inventing a number would
//     make the answer look more certain than it is.
//   - If income covers expenses, runway is reported as null (indefinite)
//     and the verdict is 'self-sustaining'. null, not Infinity: Infinity
//     does not survive JSON serialization and would arrive as null anyway.
//   - Otherwise runway = savings / (expenses - income), rounded to one
//     decimal. Verdict tiers: under 6 months 'critical', 6 to under 12
//     'watch', 12 or more 'healthy' - the common planning rule of thumb
//     of keeping at least six months of cushion.
//   - A stress test is always included: the same math if portfolio income
//     fell 25%. Income from autonomous businesses is the volatile input,
//     so showing the downside beside the base case is the honest way to
//     present it.
//   - Negative or non-finite inputs are refused with a plain reason
//     rather than silently clamped; a negative savings figure is the one
//     exception worth naming, because debt is real and a clamped zero
//     would hide it.

export interface RunwayInput {
  savings: number;
  monthlyPersonalExpenses: number;
  monthlyPortfolioNetIncome: number;
}

export type RunwayVerdict = 'self-sustaining' | 'healthy' | 'watch' | 'critical';

export interface RunwayScenario {
  monthlyBurn: number;
  runwayMonths: number | null;
  verdict: RunwayVerdict;
}

export interface RunwayResult {
  base: RunwayScenario;
  incomeDown25Percent: RunwayScenario;
  rationale: string;
}

export type RunwayVerdictResult =
  | { ok: true; value: RunwayResult }
  | { ok: false; reason: string };

const HEALTHY_MONTHS = 12;
const WATCH_MONTHS = 6;
const STRESS_INCOME_FACTOR = 0.75;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function scenario(savings: number, expenses: number, income: number): RunwayScenario {
  const burn = expenses - income;
  if (burn <= 0) {
    return { monthlyBurn: 0, runwayMonths: null, verdict: 'self-sustaining' };
  }
  if (savings <= 0) {
    return { monthlyBurn: round1(burn), runwayMonths: 0, verdict: 'critical' };
  }
  const months = round1(savings / burn);
  const verdict: RunwayVerdict =
    months >= HEALTHY_MONTHS ? 'healthy' : months >= WATCH_MONTHS ? 'watch' : 'critical';
  return { monthlyBurn: round1(burn), runwayMonths: months, verdict };
}

export function calculatePersonalRunway(input: RunwayInput): RunwayVerdictResult {
  const { savings, monthlyPersonalExpenses, monthlyPortfolioNetIncome } = input || ({} as RunwayInput);

  for (const [label, value] of [
    ['savings', savings],
    ['monthlyPersonalExpenses', monthlyPersonalExpenses],
    ['monthlyPortfolioNetIncome', monthlyPortfolioNetIncome],
  ] as const) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return { ok: false, reason: label + ' must be a finite number.' };
    }
  }
  if (monthlyPersonalExpenses < 0) {
    return { ok: false, reason: 'monthlyPersonalExpenses cannot be negative.' };
  }
  if (monthlyPortfolioNetIncome < 0) {
    return { ok: false, reason: 'monthlyPortfolioNetIncome cannot be negative - record a loss as zero income and put the loss in expenses.' };
  }

  const base = scenario(savings, monthlyPersonalExpenses, monthlyPortfolioNetIncome);
  const stressed = scenario(savings, monthlyPersonalExpenses, monthlyPortfolioNetIncome * STRESS_INCOME_FACTOR);

  let rationale: string;
  if (base.verdict === 'self-sustaining') {
    rationale = stressed.verdict === 'self-sustaining'
      ? 'Portfolio income covers personal expenses, even if it dropped 25%.'
      : 'Portfolio income covers personal expenses today, but a 25% drop would start eating into savings.';
  } else {
    rationale =
      'Spending exceeds portfolio income by ' + base.monthlyBurn + ' per month; at that rate savings last ' +
      base.runwayMonths + ' months.';
  }
  if (savings < 0) {
    rationale += ' Savings are negative, so this is debt, not a cushion.';
  }

  return { ok: true, value: { base, incomeDown25Percent: stressed, rationale } };
}
