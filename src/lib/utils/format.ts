/**
 * Format minutes into human-readable duration
 */
export function formatDuration(minutes: number): { days: number; hours: number; minutes: number; formatted: string } {
    const total = Math.max(0, Math.round(minutes));
    const days = Math.floor(total / 1440);
    const hours = Math.floor((total % 1440) / 60);
    const mins = total % 60;

    let formatted = '';
    if (days > 0) {
        formatted = `${days} day${days !== 1 ? 's' : ''}`;
        if (hours > 0) formatted += `, ${hours} hour${hours !== 1 ? 's' : ''}`;
    } else if (hours > 0) {
        formatted = `${hours} hour${hours !== 1 ? 's' : ''}`;
        if (mins > 0) formatted += `, ${mins} min`;
    } else {
        formatted = `${mins} minute${mins !== 1 ? 's' : ''}`;
    }

    return { days, hours, minutes: mins, formatted };
}

/**
 * Format large numbers with commas
 */
export function formatNumber(n: number): string {
    return n.toLocaleString('en-US');
}

/**
 * Get a concrete comparison for watch time
 */
export function getTimeComparison(minutes: number): string {
    const hours = minutes / 60;

    if (minutes >= 10000) {
        const friendsCount = Math.floor(hours / 80);
        const lotrCount = Math.floor(minutes / 726);
        const crossCountry = Math.floor(hours / 41);
        if (friendsCount > 0) return `Equivalent to watching all of Friends ${friendsCount} time${friendsCount === 1 ? '' : 's'}.`;
        if (lotrCount > 0) return `Equivalent to watching the Lord of the Rings Extended Edition ${lotrCount} time${lotrCount === 1 ? '' : 's'}.`;
        return `Equivalent to ${crossCountry} nonstop drives from New York to Los Angeles.`;
    }

    if (minutes >= 5000) {
        const marathons = Math.floor(hours / 4.5);
        const nycTokyoFlights = Math.floor(hours / 14);
        if (marathons > 0) return `Equivalent to running ${marathons} marathons.`;
        if (nycTokyoFlights > 0) return `Equivalent to ${nycTokyoFlights} flights from New York to Tokyo.`;
    }

    if (minutes >= 2000) {
        const workWeeks = Math.floor(hours / 40);
        const roadTrips = Math.floor(hours / 12);
        if (workWeeks > 0) return `Equivalent to ${workWeeks} full-time workweek${workWeeks === 1 ? '' : 's'}.`;
        if (roadTrips > 0) return `Equivalent to ${roadTrips} twelve-hour road trips.`;
    }

    if (minutes >= 1000) {
        const workDays = Math.floor(hours / 8);
        const harryPotter = Math.floor(minutes / 1179);
        if (harryPotter > 0) return `Equivalent to watching the Harry Potter series ${harryPotter} time${harryPotter === 1 ? '' : 's'}.`;
        if (workDays > 0) return `Equivalent to ${workDays} full workday${workDays === 1 ? '' : 's'} of viewing.`;
    }

    if (minutes >= 500) {
        const movies = Math.floor(minutes / 120);
        return `Roughly ${movies} feature films.`;
    }

    const sitcomEpisodes = Math.max(1, Math.floor(minutes / 22));
    return `Roughly ${sitcomEpisodes} sitcom episodes.`;
}

/**
 * Get hour label (12-hour format)
 */
export function formatHour(hour: number): string {
    if (hour === 0) return '12 AM';
    if (hour === 12) return '12 PM';
    if (hour < 12) return `${hour} AM`;
    return `${hour - 12} PM`;
}

/**
 * Get day name
 */
export function formatDay(day: number): string {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[day];
}

/**
 * Get short day name
 */
export function formatDayShort(day: number): string {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return days[day];
}

/**
 * Get month name
 */
export function formatMonth(month: number): string {
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];
    return months[month];
}

/**
 * Get short month name
 */
export function formatMonthShort(month: number): string {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[month];
}

/**
 * Format date nicely
 */
export function formatDate(dateStr: string): string {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const [y, m, d] = dateStr.split('-').map(Number);
        return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'UTC'
        });
    }
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
    });
}

/**
 * Esoteric unicode decorators
 */
export const UNICODE = {
    diamond: '◈',
    diamondEmpty: '◇',
    star: '⁂',
    dots: '∴',
    therefore: '∵',
    bullet: '⋄',
    triangleUp: '△',
    triangleDown: '▽',
    sparkle: '✧',
    asterism: '⁂',
    sunWithRays: '⊹',
    circle: '○',
    circleFilled: '●',
    halfMoonLeft: '◐',
    halfMoonRight: '◑',
    square: '□',
    squareFilled: '■',
    arrow: '→',
    arrowDouble: '⇒',
    separator: '·',
    dash: '—',
    music: '♪',
    musicDouble: '♫',
    heart: '♡',
    heartFilled: '♥',
    infinity: '∞',
    wave: '∿'
} as const;

export function plural(n: number, word: string): string {
    return n === 1 ? word : `${word}s`;
}

/** Whole hours, or minutes when under an hour, so light viewers don't see "0 hours" or "1 hours". */
export function hoursOrMinutes(minutes: number): { value: number; unit: string } {
    const m = Math.max(0, Math.round(minutes));
    if (m < 60) {
        return { value: m, unit: plural(m, 'minute') };
    }
    const h = Math.round(m / 60);
    return { value: h, unit: plural(h, 'hour') };
}

/** "41m" under an hour, otherwise rounded "3h": for tight labels. */
export function shortDuration(minutes: number): string {
    const m = Math.max(0, Math.round(minutes));
    return m < 60 ? `${m}m` : `${Math.round(m / 60)}h`;
}

/** "41m" or "1h 43m": for subtitles. */
export function hoursMinutes(minutes: number): string {
    const m = Math.max(0, Math.round(minutes));
    return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

/**
 * Characters per line when a headline may wrap to at most 3 lines; feed it to
 * CSS as --chars to size condensed type to the column instead of the viewport.
 */
export function headlineChars(text: string): number {
    const n = Math.max(text.length, 5);
    const lines = n <= 11 ? 1 : n <= 24 ? 2 : 3;
    const longestWord = Math.max(...text.split(/\s+/).map(w => w.length));
    return Math.max(Math.ceil(n / lines), longestWord, 5);
}
