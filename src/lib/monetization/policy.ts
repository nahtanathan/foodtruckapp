export type UnitAllowance = { enabled: boolean; grandfathered: boolean; proActive: boolean } | null;
/** Never gate existing records, replacements, or restores. Only new active unit creation. */
export function canCreateUnit(state: UnitAllowance, activeUnits: number): boolean {
  if (!state?.enabled || state.grandfathered) return true;
  return activeUnits < (state.proActive ? 2 : 1);
}
