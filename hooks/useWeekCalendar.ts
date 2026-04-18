import { useEffect, useMemo, useState } from "react";
import { useDB } from "@/db/DatabaseProvider";
import { useDataContext } from "@/providers/DataProvider";
import * as entryRepository from "@/db/repositories/entryRepository";
import { buildYearWeeks, getISOWeekYear, type YearWeek } from "@/utils/week";
import type { DayEntry } from "@/types";

function pickCover(entries: DayEntry[]): DayEntry | undefined {
  if (entries.length === 0) return undefined;
  const favorite = entries.find((e) => e.is_favorite === 1);
  if (favorite) return favorite;
  return [...entries].sort((a, b) =>
    a.created_at.localeCompare(b.created_at)
  )[0];
}

export function useWeekCalendar() {
  const db = useDB();
  const { invalidationKey } = useDataContext();

  const currentYear = useMemo(() => getISOWeekYear(new Date()), []);
  const weeks = useMemo<YearWeek[]>(() => buildYearWeeks(currentYear), [currentYear]);

  const [entriesByWeek, setEntriesByWeek] = useState<Map<string, DayEntry[]>>(
    new Map()
  );
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      try {
        const first = weeks[0];
        const last = weeks[weeks.length - 1];
        if (!first || !last) return;
        const map = await entryRepository.getByWeekDateRangeGrouped(
          db,
          first.startDateKey,
          last.endDateKey
        );
        if (cancelled) return;
        setEntriesByWeek(map);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [db, invalidationKey, weeks]);

  const coverByWeek = useMemo(() => {
    const map = new Map<string, DayEntry>();
    for (const [weekKey, entries] of entriesByWeek) {
      const cover = pickCover(entries);
      if (cover) map.set(weekKey, cover);
    }
    return map;
  }, [entriesByWeek]);

  return { weeks, coverByWeek, entriesByWeek, isLoading, currentYear };
}
