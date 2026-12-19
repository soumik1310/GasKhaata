
import { getDefaultDays } from "../data/cylinderDefaults.js";

const DAY_MS = 86400000;

export const MIN_REFILLS_FOR_HISTORY = 3;
export const URGENT_DAYS = 3;
export const DUE_SOON_DAYS = 7;

const startOfDay = (date) => {
  const convertedDate = new Date(date);

  const year = convertedDate.getUTCFullYear();
  const month = convertedDate.getUTCMonth();
  const day = convertedDate.getUTCDate();

  const midnightTimestamp = Date.UTC(year, month, day);

  return midnightTimestamp;
};

const refillTimes = (household) => {
  const refills = household.refills || [];

  const timestamps = refills.map((refill) => {
    return startOfDay(refill.date);
  });

  timestamps.sort((first, second) => {
    return first - second;
  });

  return timestamps;
};

export function getCycle(household) {
  const timestamps = refillTimes(household);

  if (timestamps.length >= MIN_REFILLS_FOR_HISTORY) {
    const gaps = [];

    for (let i = 1; i < timestamps.length; i++) {
      const currentTimestamp = timestamps[i];
      const previousTimestamp = timestamps[i - 1];

      const difference = currentTimestamp - previousTimestamp;
      const gapInDays = difference / DAY_MS;

      if (gapInDays > 0) {
        gaps.push(gapInDays);
      }
    }

    if (gaps.length > 0) {
      const totalGap = gaps.reduce((total, gap) => {
        return total + gap;
      }, 0);

      const averageGap = totalGap / gaps.length;

      return {
        days: averageGap,
        source: "history"
      };
    }
  }

  if (household.expectedCycleDays) {
    return {
      days: household.expectedCycleDays,
      source: "supplier"
    };
  }

  const defaultDays = getDefaultDays(household.cylinderType);

  return {
    days: defaultDays,
    source: "default"
  };
}

export function getStatus(daysLeft) {
  if (daysLeft < 0) {
    return "Overdue";
  }

  if (daysLeft <= URGENT_DAYS) {
    return "Urgent";
  }

  if (daysLeft <= DUE_SOON_DAYS) {
    return "Due Soon";
  }

  return "Safe";
}

export function predictRunout(household, today = new Date()) {
  const timestamps = refillTimes(household);

  if (timestamps.length === 0) {
    return {
      status: "No data",
      cycleDays: null,
      source: null,
      refillCount: 0,
      lastRefill: null,
      runoutDate: null,
      daysLeft: null
    };
  }

  const lastRefillTimestamp = timestamps[timestamps.length - 1];

  const cycle = getCycle(household);

  const cycleDays = Math.round(cycle.days);

  const runoutTimestamp = lastRefillTimestamp + (cycleDays * DAY_MS);

  const todayTimestamp = startOfDay(today);

  const difference = runoutTimestamp - todayTimestamp;

  const daysLeft = Math.round(difference / DAY_MS);

  return {
    status: getStatus(daysLeft),
    cycleDays: cycleDays,
    source: cycle.source,
    refillCount: timestamps.length,
    lastRefill: new Date(lastRefillTimestamp),
    runoutDate: new Date(runoutTimestamp),
    daysLeft: daysLeft
  };
}
