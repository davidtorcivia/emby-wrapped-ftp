/**
 * Fast IANA timezone utilities using cached Intl.DateTimeFormat instances.
 * Converts exact UTC instants into a user's local calendar date, weekday, hour, minute, second
 * while respecting historical DST transitions across the entire year.
 */

export interface LocalDateParts {
    year: number;
    month: number; // 0-11 (JS Date convention)
    day: number; // 1-31
    dayOfWeek: number; // 0-6 (Sun=0 .. Sat=6)
    hour: number; // 0-23
    minute: number; // 0-59
    second: number; // 0-59
    /** YYYY-MM-DD in the target timezone */
    dateKey: string;
}

const WEEKDAY_MAP: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
    let fmt = formatterCache.get(timeZone);
    if (!fmt) {
        fmt = new Intl.DateTimeFormat('en-US', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            weekday: 'short',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23'
        });
        formatterCache.set(timeZone, fmt);
    }
    return fmt;
}

/** Validate an IANA timezone string; returns null if invalid. */
export function normalizeTimeZone(tz: string | null | undefined): string | null {
    if (!tz || typeof tz !== 'string') return null;
    const trimmed = tz.trim();
    if (!trimmed || trimmed.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(trimmed)) return null;
    try {
        // Canonicalize via resolvedOptions().timeZone when supported
        const resolved = new Intl.DateTimeFormat('en-US', { timeZone: trimmed }).resolvedOptions().timeZone;
        return resolved || trimmed;
    } catch {
        return null;
    }
}

/** Default fallback timezone (host/env) when no user timezone is provided yet. */
export function getDefaultTimeZone(envTz?: string): string {
    return (
        normalizeTimeZone(envTz) ||
        normalizeTimeZone(process.env.TZ) ||
        normalizeTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone) ||
        'UTC'
    );
}

/** Convert a UTC timestamp (epoch ms) into local calendar parts in `timeZone`. */
export function getLocalDateParts(epochMs: number, timeZone: string): LocalDateParts {
    const parts = getFormatter(timeZone).formatToParts(new Date(epochMs));
    let year = 0,
        month = 0,
        day = 0,
        dayOfWeek = 0,
        hour = 0,
        minute = 0,
        second = 0;

    for (const p of parts) {
        switch (p.type) {
            case 'year':
                year = Number(p.value);
                break;
            case 'month':
                month = Number(p.value) - 1;
                break;
            case 'day':
                day = Number(p.value);
                break;
            case 'weekday':
                dayOfWeek = WEEKDAY_MAP[p.value] ?? 0;
                break;
            case 'hour': {
                const h = Number(p.value);
                hour = h === 24 ? 0 : h;
                break;
            }
            case 'minute':
                minute = Number(p.value);
                break;
            case 'second':
                second = Number(p.value);
                break;
        }
    }

    const mm = String(month + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return {
        year,
        month,
        day,
        dayOfWeek,
        hour,
        minute,
        second,
        dateKey: `${year}-${mm}-${dd}`
    };
}

/**
 * Parse a SQLite UTC datetime string ("YYYY-MM-DD HH:MM:SS" or ISO) into epoch ms.
 */
export function parseUtcDateTime(utcStr: string): number {
    const clean = utcStr.trim().replace(' ', 'T');
    return Date.parse(clean.endsWith('Z') ? clean : `${clean}Z`);
}

/**
 * Convert a wall-clock datetime (YYYY-MM-DD, HH:MM:SS) in a known IANA timezone to epoch ms.
 * Used as fallback when an Emby server cannot execute SQLite `datetime(DateCreated, 'utc')`.
 */
export function wallTimeToEpochMs(date: string, time: string, sourceTimeZone: string): number {
    const [y, m, d] = date.split('-').map(Number);
    const [hh = 0, mm = 0, ss = 0] = time.split(':').map(Number);
    const utcGuess = Date.UTC(y, m - 1, d, hh, mm, ss);
    // Two-pass fixed-point iteration handles DST boundaries cleanly.
    let epoch = utcGuess;
    for (let i = 0; i < 2; i++) {
        const local = getLocalDateParts(epoch, sourceTimeZone);
        const asUtc = Date.UTC(local.year, local.month, local.day, local.hour, local.minute, local.second);
        const diff = utcGuess - asUtc;
        epoch += diff;
        if (diff === 0) break;
    }
    return epoch;
}

/**
 * Split a play interval `[startMs, startMs + durationSec * 1000)` into contiguous chunks
 * aligned to local hour boundaries in `timeZone`.
 * Invariant: sum(chunk.minutes) === durationSec / 60 (exact, zero drift).
 */
export interface LocalTimeSlice {
    year: number;
    month: number; // 0-11
    dayOfWeek: number; // 0-6
    hour: number; // 0-23
    dateKey: string;
    minutes: number;
}

export function sliceIntervalByLocalHour(
    startMs: number,
    durationSeconds: number,
    timeZone: string
): LocalTimeSlice[] {
    if (durationSeconds <= 0) return [];
    const endMs = startMs + durationSeconds * 1000;
    const slices: LocalTimeSlice[] = [];
    let cursor = startMs;

    // Safety cap prevents infinite loops on malformed timestamps
    let guard = 0;
    while (cursor < endMs && guard < 48) {
        guard++;
        const local = getLocalDateParts(cursor, timeZone);
        // Remaining seconds until the next local hour boundary (accurate across DST and half-hour zones like IST!)
        const secsToNextHour = (59 - local.minute) * 60 + (60 - local.second);
        const nextBoundaryMs = cursor + Math.max(1, secsToNextHour) * 1000;
        const sliceEnd = Math.min(endMs, nextBoundaryMs);
        const sliceSeconds = (sliceEnd - cursor) / 1000;

        if (sliceSeconds > 0) {
            slices.push({
                year: local.year,
                month: local.month,
                dayOfWeek: local.dayOfWeek,
                hour: local.hour,
                dateKey: local.dateKey,
                minutes: sliceSeconds / 60
            });
        }
        cursor = sliceEnd;
    }

    return slices;
}

/** Difference in whole calendar days between two YYYY-MM-DD strings (a - b). */
export function calendarDayDiff(dateKeyA: string, dateKeyB: string): number {
    const [ya, ma, da] = dateKeyA.split('-').map(Number);
    const [yb, mb, db] = dateKeyB.split('-').map(Number);
    return Math.round((Date.UTC(ya, ma - 1, da) - Date.UTC(yb, mb - 1, db)) / 86_400_000);
}
