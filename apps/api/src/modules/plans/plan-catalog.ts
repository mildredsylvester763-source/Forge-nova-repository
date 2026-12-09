// ============================================================================
// FILE: /apps/api/src/modules/plans/plan-catalog.ts
// ============================================================================
// The seam between anything that needs to know what a plan allows and the
// place plans are stored. Consumers ask for a plan by key; they never care
// where it came from.

import { PlanDefinition } from './engine/entitlements';

export interface PlanCatalog {
  getPlan(planKey: string): Promise<PlanDefinition | null>;
}

export const PLAN_CATALOG = Symbol('PLAN_CATALOG');
