/** Shared by the child support and alimony math. */
import { STATES } from '../data/legal-state-links-2026';

export const stateName = (code: string) => STATES.find((s) => s.code === code)?.name ?? code;
