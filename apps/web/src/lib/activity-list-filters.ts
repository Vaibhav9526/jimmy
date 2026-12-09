import type { RunActivityRow } from "@jimmy/contracts";
import type { ActivityListFilters } from "@jimmy/core/activity-filters";
import {
  filterActivityRuns as filterRuns,
  runMatchesActivityFilters as matchesFilters,
} from "@jimmy/core/activity-filters";
import { activityPreview } from "@jimmy/i18n/activity";

export type { ActivityListFilters, ActivityStatusFilter } from "@jimmy/core/activity-filters";
export {
  activityFiltersActive,
  clearActivityFilterField,
  emptyActivityFilters,
} from "@jimmy/core/activity-filters";

export function runMatchesActivityFilters(run: RunActivityRow, filters: ActivityListFilters) {
  return matchesFilters(run, filters, activityPreview);
}

export function filterActivityRuns(runs: RunActivityRow[], filters: ActivityListFilters) {
  return filterRuns(runs, filters, activityPreview);
}
