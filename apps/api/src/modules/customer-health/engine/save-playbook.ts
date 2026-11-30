// ============================================================================
// FILE: /apps/api/src/modules/customer-health/engine/save-playbook.ts
// ============================================================================
// Churn SAVE PLAYBOOK (completes BizStack 183 "churn-prediction agent with
// save playbooks"). Pure: takes the ChurnRisk the scoring engine already
// produced and turns each named factor into one concrete, ordered action.
// No DB, no clock, no network — the caller decides who sends the message.
//
// Policy (every choice has a written reason):
//   - One action per fired factor, never a generic "reach out" blob — the
//     whole point of a playbook is that it names what to DO about each
//     specific signal, not just that something is wrong.
//   - Priority 1 = fire first. Severity-of-relationship signals (an
//     already-stated complaint, or an invoice seriously overdue) outrank
//     softer behavioral signals (inactivity, a milder spend dip), because a
//     customer who already told you something is wrong is the easiest save
//     and the most urgent one to not drop.
//   - An unrecognized factor name is skipped, not guessed at — a playbook
//     that invents an action for a signal it doesn't understand is worse
//     than one that says nothing about it.
//   - band 'low' with zero factors still gets a playbook: "keep monitoring"
//     is itself the correct action, not an absence of one.

import { ChurnRisk } from './churn-engine';

export interface PlaybookAction {
  factor: string;
  action: string;
  priority: number; // 1 = act on this first.
}

export interface SavePlaybook {
  band: ChurnRisk['band'];
  headline: string;
  actions: PlaybookAction[];
}

interface FactorPlay {
  action: string;
  priority: number;
}

const FACTOR_PLAYS: Record<string, FactorPlay> = {
  'churn-factor-nps-detractor': {
    action:
      'Follow up directly on their low satisfaction score — ask specifically what would change their experience, and close the loop once it is addressed.',
    priority: 1,
  },
  'churn-factor-overdue-severity': {
    action:
      'Escalate personally before the next dunning step fires — this invoice is seriously overdue; confirm there is no blocker on their side before pursuing collection.',
    priority: 1,
  },
  'churn-factor-overdue-invoices': {
    action:
      'Reach out about the open invoice ahead of the automated reminder — offer a short grace period or a payment plan rather than letting a letter be the first contact.',
    priority: 2,
  },
  'churn-factor-declining-spend': {
    action:
      'Check in about reduced usage — surface a relevant lower-commitment option or a targeted upsell before they quietly let the relationship lapse.',
    priority: 2,
  },
  'churn-factor-inactivity': {
    action:
      'Send a personal check-in asking if anything changed on their end; offer a short call rather than another automated touch.',
    priority: 3,
  },
};

const BAND_HEADLINES: Record<ChurnRisk['band'], string> = {
  low: 'No save action needed yet — keep monitoring on the normal cadence.',
  medium: 'Worth a proactive, personal touch this week before it becomes urgent.',
  high: 'Act now — this customer is at real risk of leaving without direct intervention.',
};

export function buildSavePlaybook(risk: ChurnRisk): SavePlaybook {
  const actions: PlaybookAction[] = risk.factors
    .map((factor): PlaybookAction | null => {
      const play = FACTOR_PLAYS[factor];
      return play ? { factor, action: play.action, priority: play.priority } : null;
    })
    .filter((a): a is PlaybookAction => a !== null)
    .sort((a, b) => a.priority - b.priority || a.factor.localeCompare(b.factor));

  return {
    band: risk.band,
    headline: BAND_HEADLINES[risk.band],
    actions,
  };
}
