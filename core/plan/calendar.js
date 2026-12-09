// core/plan/calendar.js
//
// The Plan tab's days: the dates that can be planned, from today to
// PLAN_MONTHS_AHEAD months on, as the date strip shows them. Pure. Dates
// are the user's local "YYYY-MM-DD" (core/utils/dates.js).

import { addDaysToPlanDate, fromPlanDate, toPlanDate } from "../utils/dates.js";

// How far ahead a day can be planned.
export const PLAN_MONTHS_AHEAD = 3;

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// The last day that can be planned, from today: the same day
// PLAN_MONTHS_AHEAD months on, or that month's last day if it's shorter.
export const lastPlannableDate = (today) => {
  const start = fromPlanDate(today);
  const monthEnd = new Date(start.getFullYear(), start.getMonth() + PLAN_MONTHS_AHEAD + 1, 0);

  monthEnd.setDate(Math.min(start.getDate(), monthEnd.getDate()));

  return toPlanDate(monthEnd);
};

/*
 * Every plannable day, today first: [{ date, weekday ("Today", "Fri"),
 * day (27), month ("Dec" on today and each month's 1st, else null),
 * isToday, planned }]. `plannedDates`: a Set of dates with a plan.
 */
export const plannableDays = (today, { plannedDates = new Set() } = {}) => {
  const lastDate = lastPlannableDate(today);
  const days = [];

  for (let date = today; date <= lastDate; date = addDaysToPlanDate(date, 1)) {
    const day = fromPlanDate(date);
    const isToday = date === today;

    days.push({
      date,
      weekday: isToday ? "Today" : WEEKDAY_SHORT[day.getDay()],
      day: day.getDate(),
      month: isToday || day.getDate() === 1 ? MONTH_SHORT[day.getMonth()] : null,
      isToday,
      planned: plannedDates.has(date),
    });
  }

  return days;
};

// "Friday" (the Plan tab's top line).
export const weekdayName = (planDate) =>
  fromPlanDate(planDate).toLocaleDateString("en-GB", { weekday: "long" });

// "14 November" (under it).
export const dayAndMonth = (planDate) =>
  fromPlanDate(planDate).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

// "Fri 14 Nov" (the outfit screen's "Planned for ...").
export const shortDayTitle = (planDate) =>
  fromPlanDate(planDate).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

// "Friday 14 November".
export const dayTitle = (planDate) =>
  fromPlanDate(planDate).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
