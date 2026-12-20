import type { DayPlan } from './types';

/** Number of exercises a plan carries. */
export const countExercises = (plan: DayPlan | null | undefined): number =>
  plan ? plan.blocks.reduce((n, b) => n + b.items.length, 0) : 0;

/** A session may only start when the plan has at least one exercise. */
export const canStart = (plan: DayPlan | null | undefined): boolean => countExercises(plan) > 0;
