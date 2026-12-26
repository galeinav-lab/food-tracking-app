/**
 * Timezone-aware date helpers built on Intl.DateTimeFormat (no extra deps).
 *
 * The pattern for converting "calendar date in some tz" → "UTC instant":
 *   1. Pretend the YYYY-MM-DD is midnight UTC (a "guess").
 *   2. Ask Intl what wall-clock time that UTC instant maps to in the target tz.
 *   3. The difference is the tz offset at that moment. Subtract it from the guess
 *      to land on midnight in that tz, expressed as UTC.
 *   4. The clock may change between the guess and that midnight, so read the offset
 *      again there and use that one.
 */

/** Format a Date as YYYY-MM-DD in the given IANA timezone. */
export function toDateStringInTz(date: Date, timeZone: string): string {
    // "en-CA" formats numeric dates as YYYY-MM-DD.
    return new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(date);
}

/** Offset of `timeZone` at the given UTC instant, in milliseconds. */
function tzOffsetMs(date: Date, timeZone: string): number {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    }).formatToParts(date);

    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const asIfUtc = Date.UTC(
        get("year"),
        get("month") - 1,
        get("day"),
        get("hour") === 24 ? 0 : get("hour"), // Intl quirk: "24" on midnight
        get("minute"),
        get("second")
    );
    return asIfUtc - date.getTime();
}

/**
 * UTC instant for midnight at the start of `yyyymmdd` in the given timezone.
 * Used as the lower bound for a "logs on this day" range query.
 */
export function startOfDayUtc(yyyymmdd: string, timeZone: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(yyyymmdd)) {
        throw new Error(`Invalid date string: ${yyyymmdd}`);
    }
    const guess = new Date(`${yyyymmdd}T00:00:00Z`);
    const first = new Date(guess.getTime() - tzOffsetMs(guess, timeZone));
    const start = new Date(guess.getTime() - tzOffsetMs(first, timeZone));
    // Where the clock skips midnight itself, `start` can land on the day before.
    return toDateStringInTz(start, timeZone) === yyyymmdd ? start : first;
}

/** UTC instant for midnight at the END of `yyyymmdd` (= start of the next day). */
export function endOfDayUtc(yyyymmdd: string, timeZone: string): Date {
    // Not start + 24 hours: a day with a clock change has 23 or 25.
    return startOfDayUtc(addDaysToDateString(yyyymmdd, 1), timeZone);
}

/**
 * Calendar arithmetic on a "YYYY-MM-DD" string (no timezone shift — treats the
 * string as a bare calendar date). e.g. addDaysToDateString("2026-06-11", -29).
 */
export function addDaysToDateString(yyyymmdd: string, days: number): string {
    const [y, m, d] = yyyymmdd.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + days);
    return dt.toISOString().slice(0, 10);
}

/** Add whole months (may be negative) to a "YYYY-MM-DD" string (calendar arithmetic). */
export function addMonthsToDateString(yyyymmdd: string, months: number): string {
    const [y, m, d] = yyyymmdd.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCMonth(dt.getUTCMonth() + months);
    return dt.toISOString().slice(0, 10);
}

/** True for a real calendar date written as YYYY-MM-DD ("2026-02-31" is not one). */
export function isDateString(value: string): boolean {
    return /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value) && addDaysToDateString(value, 0) === value;
}

/**
 * The SUNDAY→SATURDAY week containing the given calendar date.
 * getWeekRange("2026-06-17") // a Wednesday → { start: "2026-06-14", end: "2026-06-20" }
 *
 * Works on bare "YYYY-MM-DD" strings: the date is anchored at UTC midnight purely
 * to ask `getUTCDay()` which weekday that calendar date is (0 = Sunday) — a
 * calendar date's weekday is timezone-independent, so this is safe for Israel
 * (or any tz). The tz only matters for deciding what "today" is, which callers
 * resolve first via toDateStringInTz. Sunday start is deliberate (not the Monday
 * convention): start = date − weekday, end = start + 6.
 */
export function getWeekRange(yyyymmdd: string): { start: string; end: string } {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(yyyymmdd)) {
        throw new Error(`Invalid date string: ${yyyymmdd}`);
    }
    const [y, m, d] = yyyymmdd.split("-").map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
    const start = addDaysToDateString(yyyymmdd, -weekday);
    return { start, end: addDaysToDateString(start, 6) };
}
