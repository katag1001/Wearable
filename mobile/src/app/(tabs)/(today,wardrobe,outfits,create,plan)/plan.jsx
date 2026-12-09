// The Plan tab (context/planning-feature.md): the plannable days, today
// picked to start with. The page itself is PlanDays (shared with the
// outfit screen's Plan, plan-outfit.jsx). Logic: usePlanDates.

import { usePlanDates } from "@core/hooks/usePlanDates.js";

import { PlanDays } from "../../../components/plan/PlanDays";

export default function PlanScreen() {
  const dates = usePlanDates();

  return <PlanDays dates={dates} />;
}
