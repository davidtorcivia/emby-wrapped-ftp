import { WRAPPED_YEAR } from '$lib/config';
import { getPlaybackActivity } from './jellyfin';
import { hoursMinutes, shortDuration } from '$lib/utils/format';
import { emby, type PlaybackActivity, type EmbyItem } from './emby';
import { env } from '$env/dynamic/private';
import {
    calendarDayDiff,
    getDefaultTimeZone,
    getLocalDateParts,
    normalizeTimeZone,
    parseUtcDateTime,
    sliceIntervalByLocalHour,
    wallTimeToEpochMs
} from './timezone';

export interface TopItem {
    id: string;
    name: string;
    imageUrl: string;
    tmdbImageUrl?: string;
    minutes: number;
    count: number;
    episodes?: number;
    seriesId?: string;
    rating?: number;
    year?: number;
    backdropUrl?: string;
}

export interface GenreStat {
    name: string;
    minutes: number;
    percentage: number;
    /** Posters of the most-watched titles in this genre. */
    posters?: string[];
}

/** A title as art: poster plus (when Emby has one) wide backdrop. */
export interface TitleArt {
    name: string;
    imageUrl: string;
    backdropUrl?: string;
}

export interface HeatmapData {
    hours: number[];
    days: number[];
    months: number[];
}

export interface BingeSession {
    showName: string;
    showId: string;
    episodeCount: number;
    startTime: string;
    endTime: string;
    totalMinutes: number;
    /** Episode stills in watch order (only episodes that have one). */
    stills: string[];
    backdropUrl?: string;
}

export interface MusicStats {
    totalMinutes: number;
    trackCount: number;
    topArtists: { name: string; minutes: number; count: number }[];
    topAlbums: { name: string; artist: string; minutes: number }[];
}

export interface DecadeStat {
    label: string;
    minutes: number;
    percentage: number;
}

export interface PersonStat {
    name: string;
    minutes: number;
    titles: number;
    imageUrl?: string;
}

export interface AwardCandidate {
    name: string;
    imageUrl: string;
    minutes: number;
    count: number;
    rating?: number;
}

export interface AwardStat {
    key: string;
    category: string;
    title: string;
    value: string;
    subtitle: string;
    imageUrl?: string;
    accent: 'cyan' | 'violet' | 'gold' | 'rose';
}

export interface UserStats {
    userId: string;
    username: string;
    year: number;
    /** IANA timezone used to calculate local hours, days, months, streaks and binges. */
    timeZone: string;
    generatedAt: string;

    totalMinutes: number;
    totalDays: number;
    liveTvMinutes: number;
    totalPlays: number;
    uniqueItems: number;
    rewatchedItems: number;

    moviesWatched: number;
    episodesWatched: number;
    uniqueShows: number;
    uniqueMovies: number;

    topMovies: TopItem[];
    topShows: TopItem[];
    topGenres: GenreStat[];
    totalGenresExplored: number;

    heatmap: HeatmapData;
    /** Most-watched title of each month, null for empty months. */
    monthTitles: ({ name: string; imageUrl: string } | null)[];
    /** Distinct posters of the year's titles, most-watched first, art confirmed in Emby (for film strips). */
    posters: string[];
    /** Distinct backdrops of the year's titles, most-watched first. */
    backdrops: string[];
    /** What filled the peak two-hour window and the busiest weekday. */
    peakHourTitle: TitleArt | null;
    peakDayTitle: TitleArt | null;
    /** Backdrops of the most-watched titles in the peak hours / peak day, best first: spares, so no backdrop repeats across the story. */
    peakHourArt: string[];
    peakDayArt: string[];
    peakHour: number;
    peakDay: number;
    peakMonth: number;
    peakHourMinutes: number;
    peakDayMinutes: number;
    peakMonthMinutes: number;

    activeDays: number;
    longestStreak: number;
    averageMinutesPerActiveDay: number;
    biggestDay: { date: string; minutes: number } | null;
    weekendPercentage: number;
    lateNightPercentage: number;

    isNightOwl: boolean;
    isEarlyBird: boolean;
    isWeekendWarrior: boolean;

    longestBinge: BingeSession | null;
    bingeCount: number;

    firstWatch: { id: string; name: string; date: string; type: string; imageUrl?: string; backdropUrl?: string } | null;
    lastWatch: { id: string; name: string; date: string; type: string; imageUrl?: string; backdropUrl?: string } | null;

    music?: MusicStats;

    primaryGenre: string | null;
    primaryGenrePercentage: number;
    secondaryGenre: string | null;
    genreDiversity: number;
    movieToTvRatio: number;

    decades: DecadeStat[];
    topActors: PersonStat[];
    topDirectors: PersonStat[];
    averageCommunityRating: number | null;
    highlyRatedCount: number;
    hiddenGem: AwardCandidate | null;
    crowdPleaser: AwardCandidate | null;
    mostRewatched: AwardCandidate | null;
    awards: AwardStat[];
    obsessionIndex: number;
}

export function parseDateTime(date: string, time: string): Date {
    return new Date(`${date}T${time}`);
}

/** Exact UTC epoch ms for a playback row (uses DB-converted UTC timestamp when available). */
export function activityStartMs(activity: PlaybackActivity, fallbackTz?: string): number {
    if (activity.utc_timestamp) {
        const ms = parseUtcDateTime(activity.utc_timestamp);
        if (Number.isFinite(ms)) return ms;
    }
    const tz = fallbackTz || getDefaultTimeZone(env.SERVER_TIMEZONE);
    return wallTimeToEpochMs(activity.date, activity.time, tz);
}

/** How many days back from today covers Dec 30 of `year - 1` (minimum 400). */
export function daysForYear(year: number): number {
    const startMs = Date.UTC(year - 1, 11, 30);
    const diffDays = Math.ceil((Date.now() - startMs) / 86_400_000) + 2;
    return Math.max(400, diffDays);
}

/**
 * A stuck/paused session is logged as back-to-back (or overlapping) rows for the same item.
 * Fold those into one play so it counts once; overlapping intervals are clamped to their union
 * so overlapping rows never double-count; the runtime cap later trims its length.
 */
export function mergeContiguousPlays(activity: PlaybackActivity[], fallbackTz?: string): PlaybackActivity[] {
    const GAP_MS = 5 * 60 * 1000;
    const start = (a: PlaybackActivity) => activityStartMs(a, fallbackTz);
    const sorted = activity.map(a => ({ ...a })).sort((a, b) => start(a) - start(b));
    const open = new Map<number, { row: PlaybackActivity; start: number; end: number }>();
    const merged: PlaybackActivity[] = [];
    for (const row of sorted) {
        const s = start(row);
        const durSec = Math.max(0, parseInt(row.duration || '0', 10) || 0);
        const e = s + durSec * 1000;
        const prev = open.get(row.item_id);
        if (prev && s <= prev.end + GAP_MS) {
            const prevDur = Math.max(0, parseInt(prev.row.duration || '0', 10) || 0);
            const newEnd = Math.max(prev.end, e);
            const maxSpanSec = Math.round((newEnd - prev.start) / 1000);
            // Non-overlapping gaps keep exact active sum; overlapping rows clamp to spanned wall time.
            const combined = s < prev.end ? Math.min(prevDur + durSec, maxSpanSec) : prevDur + durSec;
            prev.row.duration = String(combined);
            prev.end = newEnd;
            continue;
        }
        open.set(row.item_id, { row, start: s, end: e });
        merged.push(row);
    }
    return merged;
}

function getItemYear(item?: EmbyItem): number | null {
    if (item?.ProductionYear) return item.ProductionYear;
    if (item?.PremiereDate) {
        const year = new Date(item.PremiereDate).getFullYear();
        return Number.isFinite(year) ? year : null;
    }
    return null;
}

function displayNameForActivity(activity: PlaybackActivity, item?: EmbyItem): string {
    const type = activity.item_type.toLowerCase();
    if (type === 'episode') {
        return item?.SeriesName || activity.item_name.split(' - ')[0] || activity.item_name;
    }
    return item?.Name || activity.item_name;
}

function imageForActivity(activity: PlaybackActivity, item?: EmbyItem): string {
    const itemId = String(activity.item_id);
    const type = activity.item_type.toLowerCase();
    const imageId = type === 'episode' ? item?.SeriesId || itemId : itemId;
    return emby.getImageUrl(imageId, 'Primary', 400);
}

/** The most-watched titles (series for episodes) among some plays, as art. */
function topTitles(plays: PlaybackActivity[], itemDetails: Map<string, EmbyItem>, n: number): TitleArt[] {
    const byTitle = new Map<string, { minutes: number; activity: PlaybackActivity; item?: EmbyItem }>();
    for (const activity of plays) {
        const item = itemDetails.get(String(activity.item_id));
        const key = item?.SeriesId || String(activity.item_id);
        const entry = byTitle.get(key) || { minutes: 0, activity, item };
        entry.minutes += parseInt(activity.duration || '0', 10);
        byTitle.set(key, entry);
    }
    return [...byTitle.values()]
        .sort((a, b) => b.minutes - a.minutes)
        .slice(0, n)
        .map(({ activity, item }) => ({
            name: displayNameForActivity(activity, item),
            imageUrl: imageForActivity(activity, item),
            backdropUrl: backdropFor(item)
        }));
}

/** Distinct posters (series for episodes), most-watched first, only where Emby has a Primary image. */
export function posterPool(plays: PlaybackActivity[], itemDetails: Map<string, EmbyItem>, n: number): string[] {
    const byTitle = new Map<string, { minutes: number; url: string }>();
    for (const activity of plays) {
        const item = itemDetails.get(String(activity.item_id));
        const id = item?.SeriesId || String(activity.item_id);
        const hasArt = item?.SeriesId ? !!item.SeriesPrimaryImageTag : !!item?.ImageTags?.Primary;
        if (!hasArt) continue;
        const entry = byTitle.get(id) || { minutes: 0, url: emby.getImageUrl(id, 'Primary', 220) };
        entry.minutes += parseInt(activity.duration || '0', 10);
        byTitle.set(id, entry);
    }
    return [...byTitle.values()].sort((a, b) => b.minutes - a.minutes).slice(0, n).map(e => e.url);
}

/** Distinct backdrops (series art for episodes), most-watched first. */
export function backdropPool(plays: PlaybackActivity[], itemDetails: Map<string, EmbyItem>, n: number): string[] {
    const byTitle = new Map<string, { minutes: number; url?: string }>();
    for (const activity of plays) {
        const item = itemDetails.get(String(activity.item_id));
        const id = item?.SeriesId || String(activity.item_id);
        const entry = byTitle.get(id) || { minutes: 0, url: backdropFor(item) };
        entry.url ??= backdropFor(item);
        entry.minutes += parseInt(activity.duration || '0', 10);
        byTitle.set(id, entry);
    }
    const urls = [...byTitle.values()].sort((a, b) => b.minutes - a.minutes).map(e => e.url).filter((u): u is string => !!u);
    return [...new Set(urls)].slice(0, n);
}

/** Wide art for a movie, or its series' art for an episode; undefined when Emby has none. */
export function backdropFor(item?: EmbyItem): string | undefined {
    if (item?.BackdropImageTags?.length) return emby.getImageUrl(item.Id, 'Backdrop', 1000);
    if (item?.ParentBackdropItemId && item.ParentBackdropImageTags?.length) {
        return emby.getImageUrl(item.ParentBackdropItemId, 'Backdrop', 1000);
    }
}

const FALLBACK_MAX_SECONDS: Record<string, number> = {
    movie: 4 * 3600,
    episode: 2 * 3600
};
const LIVE_TV_SESSION_CAP_SECONDS = 8 * 3600;

/**
 * The year's video plays, cleaned: converted to user's local timezone for year boundary,
 * cinema pre-rolls (ItemType="Video") excluded, stuck sessions merged and capped at runtime
 * (with safe fallbacks for deleted items and stuck live TV), episodes given their series' genres,
 * and live TV split out.
 */
export async function loadVideoActivity(
    userId: string,
    allActivity: PlaybackActivity[],
    year: number,
    timeZone?: string
) {
    const tz = normalizeTimeZone(timeZone) || getDefaultTimeZone(env.DEFAULT_TIMEZONE);
    const serverTz = getDefaultTimeZone(env.SERVER_TIMEZONE);

    const inYear = allActivity.filter(a => {
        const itemType = (a.item_type || '').toLowerCase();
        if (itemType !== 'movie' && itemType !== 'episode' && itemType !== 'tvchannel') return false;
        const dur = parseInt(a.duration || '0', 10) || 0;
        if (dur <= 20) return false;
        const ms = activityStartMs(a, serverTz);
        return getLocalDateParts(ms, tz).year === year;
    });

    const isLiveTv = (a: PlaybackActivity) => a.item_type.toLowerCase() === 'tvchannel';
    // Cap individual live TV rows at 8h so a channel left on overnight doesn't inflate the year.
    const liveTvMinutes = Math.round(
        inYear
            .filter(isLiveTv)
            .reduce((sum, a) => sum + Math.min(LIVE_TV_SESSION_CAP_SECONDS, parseInt(a.duration || '0', 10) || 0), 0) / 60
    );
    const videoActivity = mergeContiguousPlays(inYear.filter(a => !isLiveTv(a)), serverTz);

    const itemDetails = new Map<string, EmbyItem>();
    const itemIdList = [...new Set(videoActivity.map(a => String(a.item_id)))];
    try {
        for (let i = 0; i < itemIdList.length; i += 50) {
            const items = await emby.getItems(userId, itemIdList.slice(i, i + 50));
            items.forEach(item => itemDetails.set(item.Id, item));
        }
    } catch (e) {
        console.warn('Failed to fetch item details:', e);
    }

    // Series details (ratings, years), and Emby leaves Genres empty on episodes: inherit them from the series.
    const seriesDetails = new Map<string, EmbyItem>();
    const seriesIds = [...new Set([...itemDetails.values()].filter(i => i.SeriesId).map(i => i.SeriesId!))];
    try {
        for (let i = 0; i < seriesIds.length; i += 50) {
            const series = await emby.getItems(userId, seriesIds.slice(i, i + 50));
            series.forEach(s => seriesDetails.set(s.Id, s));
        }
        for (const item of itemDetails.values()) {
            if (item.SeriesId && !item.Genres?.length) item.Genres = seriesDetails.get(item.SeriesId)?.Genres || [];
        }
    } catch (e) {
        console.warn('Failed to fetch series genres:', e);
    }
    for (const item of itemDetails.values()) {
        if (item.Genres) item.Genres = normalizeGenres(item.Genres);
    }

    // Playback Reporting logs stuck/paused sessions as ~24h per day; a single play can't outlast the item.
    // Also apply a safe fallback cap if the item was deleted from Emby and lacks RunTimeTicks.
    for (const activity of videoActivity) {
        const dur = Math.max(0, parseInt(activity.duration || '0', 10) || 0);
        const ticks = itemDetails.get(String(activity.item_id))?.RunTimeTicks;
        const type = activity.item_type.toLowerCase();
        const capSeconds = ticks ? Math.ceil(ticks / 10_000_000) : (FALLBACK_MAX_SECONDS[type] ?? 4 * 3600);
        if (dur > capSeconds) activity.duration = String(capSeconds);
    }

    return { videoActivity, liveTvMinutes, itemDetails, seriesDetails, timeZone: tz };
}

/**
 * Movie and TV metadata use different genre vocabularies (TMDB: "Science Fiction" vs "Sci-Fi & Fantasy").
 * Map both onto one set; combined TV genres split into their parts.
 */
const GENRE_MAP: Record<string, string[]> = {
    'science fiction': ['Sci-Fi'],
    'sci-fi & fantasy': ['Sci-Fi', 'Fantasy'],
    'action & adventure': ['Action', 'Adventure'],
    'war & politics': ['War', 'Politics'],
    'animated': ['Animation'],
    'kids': ['Family'],
    'children': ['Family'],
    'comedy drama': ['Comedy', 'Drama'],
    'crime drama': ['Crime', 'Drama'],
    'historical drama': ['History', 'Drama'],
    'dark comedy': ['Comedy'],
    'romantic comedy': ['Romance', 'Comedy'],
    'musical comedy': ['Musical', 'Comedy'],
    'sitcom': ['Comedy'],
    'standup': ['Comedy'],
    'docudrama': ['Documentary', 'Drama'],
    'suspense': ['Thriller'],
    'soap': ['Drama'],
    'competition reality': ['Reality'],
    'talk show': ['Talk'],
    'game show': ['Game Show'],
    'драма': ['Drama'],
    // formats, not genres
    'mini-series': [],
    'miniseries': [],
    'tv movie': [],
};

export function normalizeGenres(genres: string[]): string[] {
    return [...new Set(genres.flatMap(g => GENRE_MAP[g.trim().toLowerCase()] ?? [g.trim()]))];
}

/**
 * Aggregate playback data into a rich year-in-review story in the user's local timezone.
 * Also returns cleaned `videoActivity` & `itemDetails` so profile traits can be localized
 * without re-querying Emby.
 */
export async function aggregateUserStatsWithActivity(
    userId: string,
    username: string,
    year: number = WRAPPED_YEAR,
    timeZone?: string
): Promise<{
    stats: UserStats;
    videoActivity: PlaybackActivity[];
    itemDetails: Map<string, EmbyItem>;
    timeZone: string;
}> {
    const serverTz = getDefaultTimeZone(env.SERVER_TIMEZONE);
    const tz = normalizeTimeZone(timeZone) || getDefaultTimeZone(env.DEFAULT_TIMEZONE);
    const allActivity = await getPlaybackActivity({ Id: userId, Name: username }, daysForYear(year));
    const { videoActivity, liveTvMinutes, itemDetails, seriesDetails } = await loadVideoActivity(userId, allActivity, year, tz);

    const audioActivity = allActivity.filter(a => {
        if ((a.item_type || '').toLowerCase() !== 'audio') return false;
        const dur = parseInt(a.duration || '0', 10) || 0;
        if (dur <= 20) return false;
        return getLocalDateParts(activityStartMs(a, serverTz), tz).year === year;
    });

    const totalPlays = videoActivity.length;

    const movies = videoActivity.filter(a => a.item_type.toLowerCase() === 'movie');
    const episodes = videoActivity.filter(a => a.item_type.toLowerCase() === 'episode');

    const uniqueMovieIds = new Set(movies.map(m => String(m.item_id)));
    const uniqueShowIds = new Set<string>();
    const uniqueItemIds = new Set(videoActivity.map(a => String(a.item_id)));

    const movieStats = new Map<string, { minutes: number; count: number; name: string }>();
    const showStats = new Map<string, { minutes: number; count: number; name: string; episodes: Set<string>; seriesId?: string }>();
    const genreMinutes = new Map<string, number>();
    const decadeMinutes = new Map<string, number>();
    const peopleMinutes = new Map<string, { name: string; type: string; minutes: number; titles: Set<string>; imageId?: string }>();
    // fullPlays: plays covering at least half the runtime, so skipped-through starts aren't "rewatches"
    const itemPlayStats = new Map<string, { minutes: number; count: number; fullPlays: number; activity: PlaybackActivity }>();

    const totalMinutesExact = videoActivity.reduce((sum, a) => sum + (parseInt(a.duration || '0', 10) || 0), 0) / 60;
    const totalMinutes = Math.round(totalMinutesExact);
    const totalDays = Math.round((totalMinutes / 1440) * 100) / 100;

    for (const activity of videoActivity) {
        const itemId = String(activity.item_id);
        const item = itemDetails.get(itemId);
        const minutes = (parseInt(activity.duration || '0', 10) || 0) / 60;
        const itemType = activity.item_type.toLowerCase();

        const play = itemPlayStats.get(itemId) || { minutes: 0, count: 0, fullPlays: 0, activity };
        play.minutes += minutes;
        play.count += 1;
        const runtimeMinutes = (item?.RunTimeTicks || 0) / 600_000_000;
        if (runtimeMinutes ? minutes >= runtimeMinutes / 2 : minutes >= 20) play.fullPlays += 1;
        itemPlayStats.set(itemId, play);

        const seriesForDecade = itemType === 'episode' && item?.SeriesId ? seriesDetails.get(item.SeriesId) : undefined;
        const productionYear = getItemYear(item) ?? getItemYear(seriesForDecade);
        if (productionYear) {
            const decade = `${Math.floor(productionYear / 10) * 10}s`;
            decadeMinutes.set(decade, (decadeMinutes.get(decade) || 0) + minutes);
        }

        if (item?.People) {
            const counted = new Set<string>();
            for (const person of item.People) {
                // Recurring cast often sit under GuestStar on a sister show (Stargate's crossovers): they count as acting.
                const raw = person.Type?.toLowerCase() || '';
                const type = raw === 'gueststar' ? 'actor' : raw;
                if (type !== 'actor' && type !== 'director') continue;
                const key = `${type}:${person.Name}`;
                if (counted.has(key)) continue;
                counted.add(key);
                const existing = peopleMinutes.get(key) || {
                    name: person.Name,
                    type,
                    minutes: 0,
                    titles: new Set<string>(),
                    imageId: person.PrimaryImageTag ? person.Id : undefined
                };
                existing.minutes += minutes;
                existing.titles.add(item.SeriesId || itemId);
                peopleMinutes.set(key, existing);
            }
        }

        if (itemType === 'movie') {
            const existing = movieStats.get(itemId) || { minutes: 0, count: 0, name: displayNameForActivity(activity, item) };
            existing.minutes += minutes;
            existing.count += 1;
            movieStats.set(itemId, existing);

            if (item?.Genres?.length) {
                for (const genre of item.Genres) {
                    genreMinutes.set(genre, (genreMinutes.get(genre) || 0) + minutes / item.Genres.length);
                }
            }
        } else if (itemType === 'episode') {
            const showName = displayNameForActivity(activity, item);
            const showId = item?.SeriesId || showName.toLowerCase().replace(/\s+/g, '_');
            uniqueShowIds.add(showId);

            const existing = showStats.get(showId) || {
                minutes: 0,
                count: 0,
                name: showName,
                episodes: new Set<string>(),
                seriesId: item?.SeriesId
            };
            existing.minutes += minutes;
            existing.count += 1;
            existing.episodes.add(itemId);
            if (item?.SeriesId && !existing.seriesId) existing.seriesId = item.SeriesId;
            showStats.set(showId, existing);

            if (item?.Genres?.length) {
                for (const genre of item.Genres) {
                    genreMinutes.set(genre, (genreMinutes.get(genre) || 0) + minutes / item.Genres.length);
                }
            }
        }
    }

    const topMovies: TopItem[] = [...movieStats.entries()]
        .sort((a, b) => b[1].minutes - a[1].minutes)
        .slice(0, 10)
        .map(([id, stats]) => {
            const item = itemDetails.get(id);
            return {
                id,
                name: stats.name,
                imageUrl: emby.getImageUrl(id, 'Primary', 400),
                minutes: Math.round(stats.minutes),
                count: stats.count,
                rating: item?.CommunityRating,
                year: getItemYear(item) || undefined,
                backdropUrl: backdropFor(item)
            };
        });

    const topShows: TopItem[] = [...showStats.entries()]
        .sort((a, b) => b[1].minutes - a[1].minutes)
        .slice(0, 10)
        .map(([id, stats]) => {
            let imageId = stats.seriesId;
            if (!imageId) {
                const episodeWithSeriesId = [...itemDetails.values()].find(
                    item => (item.SeriesName === stats.name || item.SeriesId === id) && item.SeriesId
                );
                imageId = episodeWithSeriesId?.SeriesId || id;
            }

            const series = seriesDetails.get(imageId);
            const sampleEpisode = [...stats.episodes].map(episodeId => itemDetails.get(episodeId)).find(Boolean);
            return {
                id,
                name: stats.name,
                imageUrl: emby.getImageUrl(imageId, 'Primary', 400),
                minutes: Math.round(stats.minutes),
                count: stats.count,
                episodes: stats.episodes.size,
                seriesId: imageId,
                rating: series?.CommunityRating ?? sampleEpisode?.CommunityRating,
                year: getItemYear(series) ?? getItemYear(sampleEpisode) ?? undefined,
                backdropUrl: backdropFor(series) ?? backdropFor(sampleEpisode)
            };
        });

    const totalGenresExplored = genreMinutes.size;
    const totalGenreMinutes = [...genreMinutes.values()].reduce((a, b) => a + b, 0) || 1;
    const allGenreStats = [...genreMinutes.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([name, minutes]) => ({
            name,
            minutes: Math.round(minutes),
            share: minutes / totalGenreMinutes,
            percentage: Math.round((minutes / totalGenreMinutes) * 100)
        }));
    const topGenres: GenreStat[] = allGenreStats.slice(0, Math.max(5, Math.min(8, allGenreStats.length))).map(({ share: _share, ...genre }) => ({
        ...genre,
        posters: topTitles(videoActivity.filter(a => itemDetails.get(String(a.item_id))?.Genres?.includes(genre.name)), itemDetails, 4).map(t => t.imageUrl)
    }));

    // Time-of-day, day-of-week, and monthly heatmaps computed in the user's local timezone,
    // distributing each play's exact duration across the local hours/days actually watched.
    const hours = new Array(24).fill(0);
    const days = new Array(7).fill(0);
    const months = new Array(12).fill(0);
    type TitleBucket = Map<string, { minutes: number; activity: PlaybackActivity; item?: EmbyItem }>;
    const titlesByMonth: TitleBucket[] = Array.from({ length: 12 }, () => new Map());
    const titlesByHour: TitleBucket[] = Array.from({ length: 24 }, () => new Map());
    const titlesByDay: TitleBucket[] = Array.from({ length: 7 }, () => new Map());
    const minutesByDate = new Map<string, number>();

    const addToBucket = (bucket: TitleBucket, key: string, minutes: number, activity: PlaybackActivity, item?: EmbyItem) => {
        const entry = bucket.get(key) || { minutes: 0, activity, item };
        entry.minutes += minutes;
        bucket.set(key, entry);
    };

    for (const activity of videoActivity) {
        const startMs = activityStartMs(activity, serverTz);
        const durSec = Math.max(0, parseInt(activity.duration || '0', 10) || 0);
        if (durSec <= 0) continue;
        const startLocal = getLocalDateParts(startMs, tz);
        const item = itemDetails.get(String(activity.item_id));
        const titleKey = item?.SeriesId || String(activity.item_id);

        const slices = sliceIntervalByLocalHour(startMs, durSec, tz);
        for (const s of slices) {
            hours[s.hour] += s.minutes;
            days[s.dayOfWeek] += s.minutes;
            addToBucket(titlesByHour[s.hour], titleKey, s.minutes, activity, item);
            addToBucket(titlesByDay[s.dayOfWeek], titleKey, s.minutes, activity, item);

            // Keep year-end midnight spillover inside the wrapped year so month/date sums stay exact.
            const m = s.year === year ? s.month : startLocal.month;
            const dateKey = s.year === year ? s.dateKey : startLocal.dateKey;
            months[m] += s.minutes;
            addToBucket(titlesByMonth[m], titleKey, s.minutes, activity, item);
            minutesByDate.set(dateKey, (minutesByDate.get(dateKey) || 0) + s.minutes);
        }
    }

    const bucketToTitleArt = (bucket: TitleBucket, n: number): TitleArt[] =>
        [...bucket.values()]
            .sort((a, b) => b.minutes - a.minutes)
            .slice(0, n)
            .map(({ activity, item }) => ({
                name: displayNameForActivity(activity, item),
                imageUrl: imageForActivity(activity, item),
                backdropUrl: backdropFor(item)
            }));

    const monthTitles = titlesByMonth.map(map => {
        const top = [...map.values()].sort((a, b) => b.minutes - a.minutes)[0];
        return top ? { name: displayNameForActivity(top.activity, top.item), imageUrl: imageForActivity(top.activity, top.item) } : null;
    });

    // Peak 2-hour window (matching WatchingClockCard's highlighted 2h window).
    let peakHour = 0;
    let bestWindow = -1;
    for (let h = 0; h < 24; h++) {
        const windowMins = hours[h] + hours[(h + 1) % 24];
        if (windowMins > bestWindow || (windowMins === bestWindow && hours[h] > hours[peakHour])) {
            bestWindow = windowMins;
            peakHour = h;
        }
    }
    const peakDay = days.indexOf(Math.max(...days));
    const peakMonth = months.indexOf(Math.max(...months));
    const peakHourMinutes = Math.round(Math.max(0, bestWindow));

    const peakHourBucket: TitleBucket = new Map();
    for (const h of [peakHour, (peakHour + 1) % 24]) {
        for (const [k, v] of titlesByHour[h]) {
            addToBucket(peakHourBucket, k, v.minutes, v.activity, v.item);
        }
    }
    const peakHourTitles = bucketToTitleArt(peakHourBucket, 8);
    const peakDayTitles = bucketToTitleArt(titlesByDay[peakDay], 8);
    const peakHourTitle = peakHourTitles[0] ?? null;
    const peakDayTitle = peakDayTitles[0] ?? null;
    const artOf = (titles: TitleArt[]) => titles.map(t => t.backdropUrl).filter((u): u is string => !!u);
    const peakDayMinutes = Math.round(days[peakDay] || 0);
    const peakMonthMinutes = Math.round(months[peakMonth] || 0);

    const activeDateKeys = [...minutesByDate.keys()].sort();
    let longestStreak = activeDateKeys.length > 0 ? 1 : 0;
    let currentStreak = activeDateKeys.length > 0 ? 1 : 0;
    for (let i = 1; i < activeDateKeys.length; i++) {
        if (calendarDayDiff(activeDateKeys[i], activeDateKeys[i - 1]) === 1) {
            currentStreak += 1;
        } else {
            longestStreak = Math.max(longestStreak, currentStreak);
            currentStreak = 1;
        }
    }
    longestStreak = Math.max(longestStreak, currentStreak);

    const biggestDayEntry = [...minutesByDate.entries()].sort((a, b) => b[1] - a[1])[0];
    const biggestDay = biggestDayEntry
        ? { date: biggestDayEntry[0], minutes: Math.round(biggestDayEntry[1]) }
        : null;

    // Unified with profiles.ts: late night is 10 PM – 4 AM; morning is 5 AM – 12 PM.
    const lateNightMinutes = hours.slice(22, 24).reduce((a, b) => a + b, 0) + hours.slice(0, 4).reduce((a, b) => a + b, 0);
    const morningMinutes = hours.slice(5, 12).reduce((a, b) => a + b, 0);
    const weekendMinutes = days[0] + days[6];
    const weekdayMinutes = days.slice(1, 6).reduce((a, b) => a + b, 0);

    const isNightOwl = totalMinutesExact > 0 && lateNightMinutes > totalMinutesExact * 0.3;
    const isEarlyBird = totalMinutesExact > 0 && morningMinutes > totalMinutesExact * 0.25;
    const isWeekendWarrior = weekdayMinutes > 0 && weekendMinutes > weekdayMinutes * (2 / 5) * 1.5;

    // Binge detection: group episodes by show across the full year so late-night runs that
    // cross midnight stay intact as one unbroken binge session.
    const seriesIdsByShowName = new Map<string, string>();
    for (const ep of episodes) {
        const item = itemDetails.get(String(ep.item_id));
        const showName = displayNameForActivity(ep, item);
        const nameKey = showName.toLowerCase().replace(/\s+/g, '_');
        if (item?.SeriesId && !seriesIdsByShowName.has(nameKey)) seriesIdsByShowName.set(nameKey, item.SeriesId);
    }

    const episodesByShow = new Map<string, { showName: string; eps: PlaybackActivity[] }>();
    const episodesByLocalDateAndShow = new Map<string, PlaybackActivity[]>();
    for (const ep of episodes) {
        const item = itemDetails.get(String(ep.item_id));
        const showName = displayNameForActivity(ep, item);
        const nameKey = showName.toLowerCase().replace(/\s+/g, '_');
        const showId = item?.SeriesId || seriesIdsByShowName.get(nameKey) || nameKey;

        let group = episodesByShow.get(showId);
        if (!group) {
            group = { showName, eps: [] };
            episodesByShow.set(showId, group);
        }
        group.eps.push(ep);

        const localDateKey = getLocalDateParts(activityStartMs(ep, serverTz), tz).dateKey;
        const dateShowKey = `${localDateKey}|${showId}`;
        if (!episodesByLocalDateAndShow.has(dateShowKey)) episodesByLocalDateAndShow.set(dateShowKey, []);
        episodesByLocalDateAndShow.get(dateShowKey)!.push(ep);
    }

    // Count distinct local days with 3+ unique episodes of one show (avg >= 10m)
    const bingeDays = new Set<string>();
    for (const [key, eps] of episodesByLocalDateAndShow.entries()) {
        const uniqueMap = new Map<string, number>();
        for (const e of eps) {
            const id = String(e.item_id);
            uniqueMap.set(id, (uniqueMap.get(id) || 0) + (parseInt(e.duration || '0', 10) || 0));
        }
        if (uniqueMap.size < 3) continue;
        const dayMinutes = [...uniqueMap.values()].reduce((s, d) => s + d, 0) / 60;
        if (dayMinutes / uniqueMap.size >= 10) bingeDays.add(key.split('|')[0]);
    }

    const bingeSessions: BingeSession[] = [];
    const SESSION_GAP_MS = 60 * 60 * 1000;
    const epStartMs = (e: PlaybackActivity) => activityStartMs(e, serverTz);
    const epEndMs = (e: PlaybackActivity) => epStartMs(e) + (parseInt(e.duration || '0', 10) || 0) * 1000;

    for (const [showId, { showName, eps }] of episodesByShow.entries()) {
        const sorted = [...eps].sort((a, b) => epStartMs(a) - epStartMs(b));
        const runs: PlaybackActivity[][] = [];
        for (const ep of sorted) {
            const run = runs[runs.length - 1];
            if (run && epStartMs(ep) - epEndMs(run[run.length - 1]) <= SESSION_GAP_MS) {
                run.push(ep);
            } else {
                runs.push([ep]);
            }
        }
        for (const run of runs) {
            // Deduplicate repeated starts of the same episode inside one run (preserving watch order).
            const seen = new Map<string, { ep: PlaybackActivity; durationSec: number }>();
            for (const ep of run) {
                const id = String(ep.item_id);
                const dur = parseInt(ep.duration || '0', 10) || 0;
                const existing = seen.get(id);
                if (existing) existing.durationSec += dur;
                else seen.set(id, { ep, durationSec: dur });
            }
            const uniqueRun = [...seen.values()];
            if (uniqueRun.length < 3) continue;

            const runMinutes = uniqueRun.reduce((sum, u) => sum + u.durationSec, 0) / 60;
            if (runMinutes / uniqueRun.length < 10) continue;

            const firstEp = run[0];
            const lastEp = run[run.length - 1];
            const runStart = epStartMs(firstEp);
            const runEnd = Math.max(...run.map(epEndMs));
            const firstItem = itemDetails.get(String(firstEp.item_id));
            // Also include cross-midnight binges' start day in bingeDays
            bingeDays.add(getLocalDateParts(runStart, tz).dateKey);

            bingeSessions.push({
                showName,
                showId,
                episodeCount: uniqueRun.length,
                startTime: new Date(runStart).toISOString(),
                endTime: new Date(runEnd).toISOString(),
                totalMinutes: Math.round(runMinutes),
                // Preserve 1:1 episode-index alignment so a missing still doesn't shift subsequent episodes.
                stills: uniqueRun.map(({ ep }) =>
                    itemDetails.get(String(ep.item_id))?.ImageTags?.Primary
                        ? emby.getImageUrl(String(ep.item_id), 'Primary', 320)
                        : ''
                ),
                backdropUrl: backdropFor(seriesDetails.get(showId)) ?? backdropFor(firstItem)
            });
        }
    }

    const longestBinge = bingeSessions.length > 0
        ? bingeSessions
            .filter(b => b.episodeCount <= 20)
            .sort((a, b) => b.episodeCount - a.episodeCount || b.totalMinutes - a.totalMinutes)[0] || null
        : null;

    const watchArt = (a: PlaybackActivity) => {
        const item = itemDetails.get(String(a.item_id));
        return { imageUrl: imageForActivity(a, item), backdropUrl: backdropFor(item) };
    };
    const sortedActivity = [...videoActivity].sort((a, b) => activityStartMs(a, serverTz) - activityStartMs(b, serverTz));
    const firstWatch = sortedActivity.length > 0 ? {
        id: String(sortedActivity[0].item_id),
        name: sortedActivity[0].item_name,
        date: getLocalDateParts(activityStartMs(sortedActivity[0], serverTz), tz).dateKey,
        type: sortedActivity[0].item_type,
        ...watchArt(sortedActivity[0])
    } : null;
    const lastWatch = sortedActivity.length > 0 ? {
        id: String(sortedActivity[sortedActivity.length - 1].item_id),
        name: sortedActivity[sortedActivity.length - 1].item_name,
        date: getLocalDateParts(activityStartMs(sortedActivity[sortedActivity.length - 1], serverTz), tz).dateKey,
        type: sortedActivity[sortedActivity.length - 1].item_type,
        ...watchArt(sortedActivity[sortedActivity.length - 1])
    } : null;

    let musicStats: MusicStats | undefined;
    if (audioActivity.length > 0) {
        const musicMinutes = Math.round(audioActivity.reduce((sum, a) => sum + (parseInt(a.duration || '0', 10) || 0), 0) / 60);
        const artistMinutes = new Map<string, { minutes: number; count: number }>();

        for (const track of audioActivity) {
            const parts = track.item_name.split(' - ');
            const artist = parts.length > 1 ? parts[0] : 'Unknown Artist';
            const minutes = (parseInt(track.duration || '0', 10) || 0) / 60;
            const existing = artistMinutes.get(artist) || { minutes: 0, count: 0 };
            existing.minutes += minutes;
            existing.count += 1;
            artistMinutes.set(artist, existing);
        }

        musicStats = {
            totalMinutes: musicMinutes,
            trackCount: audioActivity.length,
            topArtists: [...artistMinutes.entries()]
                .sort((a, b) => b[1].minutes - a[1].minutes)
                .slice(0, 5)
                .map(([name, stats]) => ({ name, minutes: Math.round(stats.minutes), count: stats.count })),
            topAlbums: []
        };
    }

    const totalDecadeMinutes = [...decadeMinutes.values()].reduce((a, b) => a + b, 0) || 1;
    const decades: DecadeStat[] = [...decadeMinutes.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([label, minutes]) => ({
            label,
            minutes: Math.round(minutes),
            percentage: Math.round((minutes / totalDecadeMinutes) * 100)
        }));

    const people = [...peopleMinutes.values()];
    const toPersonStat = (person: { name: string; minutes: number; titles: Set<string>; imageId?: string }): PersonStat => ({
        name: person.name,
        minutes: Math.round(person.minutes),
        titles: person.titles.size,
        imageUrl: person.imageId ? emby.getImageUrl(person.imageId, 'Primary', 400) : undefined
    });
    const topActors = people.filter(p => p.type === 'actor').sort((a, b) => b.minutes - a.minutes).slice(0, 5).map(toPersonStat);
    const topDirectors = people.filter(p => p.type === 'director').sort((a, b) => b.minutes - a.minutes).slice(0, 5).map(toPersonStat);

    const ratedMovieEntries = [...movieStats.entries()]
        .map(([id, stats]) => ({ id, stats, item: itemDetails.get(id) }))
        .filter(entry => entry.item?.CommunityRating);
    const ratingWeight = ratedMovieEntries.reduce((sum, entry) => sum + entry.stats.minutes, 0);
    const averageCommunityRating = ratingWeight > 0
        ? Math.round((ratedMovieEntries.reduce((sum, entry) => sum + (entry.item!.CommunityRating || 0) * entry.stats.minutes, 0) / ratingWeight) * 10) / 10
        : null;
    const highlyRatedCount = ratedMovieEntries.filter(entry => (entry.item?.CommunityRating || 0) >= 8).length;

    const hiddenGemEntry = ratedMovieEntries
        .filter(entry => (entry.item?.CommunityRating || 0) >= 7.5 && entry.stats.minutes >= 20)
        .sort((a, b) => (b.item?.CommunityRating || 0) - (a.item?.CommunityRating || 0) || b.stats.minutes - a.stats.minutes)[0];
    const hiddenGem: AwardCandidate | null = hiddenGemEntry ? {
        name: hiddenGemEntry.stats.name,
        imageUrl: emby.getImageUrl(hiddenGemEntry.id, 'Primary', 400),
        minutes: Math.round(hiddenGemEntry.stats.minutes),
        count: hiddenGemEntry.stats.count,
        rating: hiddenGemEntry.item?.CommunityRating
    } : null;

    const crowdPleaserEntry = ratedMovieEntries
        .filter(entry => (entry.item?.CommunityRating || 0) >= 7)
        .sort((a, b) => b.stats.minutes - a.stats.minutes)[0];
    const crowdPleaser: AwardCandidate | null = crowdPleaserEntry ? {
        name: crowdPleaserEntry.stats.name,
        imageUrl: emby.getImageUrl(crowdPleaserEntry.id, 'Primary', 400),
        minutes: Math.round(crowdPleaserEntry.stats.minutes),
        count: crowdPleaserEntry.stats.count,
        rating: crowdPleaserEntry.item?.CommunityRating
    } : null;

    const mostRewatchedEntry = [...itemPlayStats.entries()]
        .filter(([, stats]) => stats.fullPlays > 1)
        .sort((a, b) => b[1].fullPlays - a[1].fullPlays || b[1].minutes - a[1].minutes)[0];
    const mostRewatched: AwardCandidate | null = mostRewatchedEntry ? (() => {
        const [id, stats] = mostRewatchedEntry;
        const item = itemDetails.get(id);
        return {
            name: displayNameForActivity(stats.activity, item),
            imageUrl: imageForActivity(stats.activity, item),
            minutes: Math.round(stats.minutes),
            count: stats.fullPlays
        };
    })() : null;

    const awards: AwardStat[] = [];
    // Per title (a series for episodes): what the awards below pick from.
    interface TitleFacts { name: string; imageUrl: string; minutes: number; days: Set<string>; lateMinutes: number; episodes: Set<string>; isShow: boolean; rating?: number; year?: number; runtime?: number; premiereGap?: number }
    const titles = new Map<string, TitleFacts>();
    for (const activity of videoActivity) {
        const itemId = String(activity.item_id);
        const item = itemDetails.get(itemId);
        const isShow = activity.item_type.toLowerCase() === 'episode';
        const series = isShow && item?.SeriesId ? seriesDetails.get(item.SeriesId) : undefined;
        const key = isShow ? item?.SeriesId || displayNameForActivity(activity, item) : itemId;
        const t = titles.get(key) || {
            name: displayNameForActivity(activity, item),
            imageUrl: imageForActivity(activity, item),
            minutes: 0, days: new Set<string>(), lateMinutes: 0, episodes: new Set<string>(), isShow,
            rating: (isShow ? series : item)?.CommunityRating || undefined,
            year: getItemYear(isShow ? series : item) ?? undefined,
            runtime: !isShow && item?.RunTimeTicks ? item.RunTimeTicks / 600_000_000 : undefined
        };
        const durSec = Math.max(0, parseInt(activity.duration || '0', 10) || 0);
        const minutes = durSec / 60;
        const startMs = activityStartMs(activity, serverTz);
        const startLocal = getLocalDateParts(startMs, tz);
        t.minutes += minutes;
        t.days.add(startLocal.dateKey);
        // Count actual local minutes watched between midnight and 5 AM
        for (const s of sliceIntervalByLocalHour(startMs, durSec, tz)) {
            if (s.hour < 5) t.lateMinutes += s.minutes;
        }
        if (isShow) t.episodes.add(itemId);
        // How soon after release: calendar-day difference in user's local timezone.
        const premiereDateKey = item?.PremiereDate ? item.PremiereDate.slice(0, 10) : null;
        if (premiereDateKey && /^\d{4}-\d{2}-\d{2}$/.test(premiereDateKey) && Number(premiereDateKey.slice(0, 4)) === year && minutes >= 10) {
            const gap = calendarDayDiff(startLocal.dateKey, premiereDateKey);
            if (gap >= 0 && (t.premiereGap === undefined || gap < t.premiereGap)) t.premiereGap = gap;
        }
        titles.set(key, t);
    }
    const all = [...titles.values()];
    // One win per title, so the board isn't the same show twice.
    const best = (list: TitleFacts[], score: (t: TitleFacts) => number) =>
        list.filter(t => !awards.some(a => a.title === t.name)).sort((a, b) => score(b) - score(a))[0];
    const rated = all.filter(t => t.rating && t.minutes >= 45);
    const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

    // Order is the order the card presents them in.
    const add = (a: AwardStat | null | undefined | false) => { if (a) awards.push(a); };
    add(mostRewatched && {
        key: 'rewatch', category: 'Most rewatched', title: mostRewatched.name, value: `${mostRewatched.count}×`,
        subtitle: `${hoursMinutes(mostRewatched.minutes)} total`, imageUrl: mostRewatched.imageUrl, accent: 'rose'
    });
    add(topActors[0] && {
        key: 'actor', category: 'Most-watched actor', title: topActors[0].name, value: shortDuration(topActors[0].minutes),
        subtitle: `on screen across ${plural(topActors[0].titles, 'title')}`, imageUrl: topActors[0].imageUrl, accent: 'cyan'
    });
    add(topDirectors[0] && {
        key: 'director', category: 'Most-watched director', title: topDirectors[0].name, value: shortDuration(topDirectors[0].minutes),
        subtitle: `behind the camera on ${plural(topDirectors[0].titles, 'title')}`, imageUrl: topDirectors[0].imageUrl, accent: 'violet'
    });
    const high = best(rated.filter(t => t.rating! >= 7.5), t => t.rating! + t.minutes / 1e6);
    add(high && {
        key: 'hidden-gem', category: 'Highest-rated title', title: high.name, value: `${high.rating!.toFixed(1)}★`,
        subtitle: `${hoursMinutes(high.minutes)} watched`, imageUrl: high.imageUrl, accent: 'gold'
    });
    const low = best(rated.filter(t => t.rating! < 6.5), t => -t.rating! + t.minutes / 1e6);
    add(low && {
        key: 'guilty', category: 'Guilty pleasure', title: low.name, value: `${low.rating!.toFixed(1)}★`,
        subtitle: `the lowest-rated thing you watched, for ${hoursMinutes(low.minutes)}`, imageUrl: low.imageUrl, accent: 'rose'
    });
    const comfort = best(all.filter(t => t.isShow && t.days.size >= 5), t => t.days.size + t.minutes / 1e6);
    add(comfort && {
        key: 'comfort', category: 'Comfort watch', title: comfort.name, value: `${comfort.days.size}`,
        subtitle: `different days you came back to it`, imageUrl: comfort.imageUrl, accent: 'cyan'
    });
    const late = best(all.filter(t => t.lateMinutes >= 30), t => t.lateMinutes);
    add(late && {
        key: 'late', category: 'After-midnight pick', title: late.name, value: shortDuration(late.lateMinutes),
        subtitle: 'watched between midnight and 5 AM', imageUrl: late.imageUrl, accent: 'violet'
    });
    const fresh = best(all.filter(t => t.premiereGap !== undefined && t.premiereGap <= 7), t => -t.premiereGap! + t.minutes / 1e6);
    add(fresh && {
        key: 'fresh', category: 'Right on time', title: fresh.name, value: fresh.premiereGap === 0 ? 'Day 1' : `Day ${fresh.premiereGap! + 1}`,
        subtitle: fresh.premiereGap === 0 ? 'watched the day it came out' : fresh.premiereGap === 1 ? 'watched the day after it came out' : `watched ${plural(fresh.premiereGap!, 'day')} after it came out`,
        imageUrl: fresh.imageUrl, accent: 'gold'
    });
    const old = best(all.filter(t => t.year && t.year <= year - 30 && t.minutes >= 20), t => -t.year! + t.minutes / 1e6);
    add(old && {
        key: 'oldest', category: 'Time traveller', title: old.name, value: `${old.year}`,
        subtitle: `the oldest thing you watched: ${year - old.year!} years old`, imageUrl: old.imageUrl, accent: 'cyan'
    });
    const epic = best(all.filter(t => t.runtime && t.runtime >= 150 && t.minutes >= t.runtime * 0.8), t => t.runtime!);
    add(epic && {
        key: 'epic', category: 'Longest film', title: epic.name, value: hoursMinutes(epic.runtime!),
        subtitle: 'and you saw it through', imageUrl: epic.imageUrl, accent: 'violet'
    });
    const once = best(all.filter(t => t.isShow && t.episodes.size === 1 && t.minutes >= 10), t => (t.rating || 0) + t.minutes / 1e6);
    add(once && {
        key: 'once', category: 'One and done', title: once.name, value: '1 ep',
        subtitle: 'you tried it once and never went back', imageUrl: once.imageUrl, accent: 'rose'
    });
    add(decades[0] && {
        key: 'decade', category: 'Most-watched decade', title: decades[0].label, value: `${decades[0].percentage}%`,
        subtitle: 'of total viewing', accent: 'gold'
    });

    const strongestSingleMinutes = Math.max(topShows[0]?.minutes || 0, topMovies[0]?.minutes || 0);
    const obsessionIndex = totalMinutes > 0 ? Math.round((strongestSingleMinutes / totalMinutes) * 100) : 0;

    const stats: UserStats = {
        userId,
        username,
        year,
        timeZone: tz,
        generatedAt: new Date().toISOString(),
        totalMinutes,
        totalDays,
        liveTvMinutes,
        totalPlays,
        uniqueItems: uniqueItemIds.size,
        rewatchedItems: [...itemPlayStats.values()].filter(stats => stats.fullPlays > 1).length,
        moviesWatched: uniqueMovieIds.size,
        episodesWatched: episodes.length,
        uniqueShows: uniqueShowIds.size,
        uniqueMovies: uniqueMovieIds.size,
        topMovies,
        topShows,
        topGenres,
        totalGenresExplored,
        monthTitles,
        posters: posterPool(videoActivity, itemDetails, 60),
        backdrops: backdropPool(videoActivity, itemDetails, 30),
        peakHourTitle,
        peakDayTitle,
        peakHourArt: artOf(peakHourTitles),
        peakDayArt: artOf(peakDayTitles),
        heatmap: {
            hours: hours.map(h => Math.round(h)),
            days: days.map(d => Math.round(d)),
            months: months.map(m => Math.round(m))
        },
        peakHour,
        peakDay,
        peakMonth,
        peakHourMinutes,
        peakDayMinutes,
        peakMonthMinutes,
        activeDays: activeDateKeys.length,
        longestStreak,
        averageMinutesPerActiveDay: activeDateKeys.length > 0 ? Math.round(totalMinutesExact / activeDateKeys.length) : 0,
        biggestDay,
        weekendPercentage: totalMinutesExact > 0 ? Math.min(100, Math.round((weekendMinutes / totalMinutesExact) * 100)) : 0,
        lateNightPercentage: totalMinutesExact > 0 ? Math.min(100, Math.round((lateNightMinutes / totalMinutesExact) * 100)) : 0,
        isNightOwl,
        isEarlyBird,
        isWeekendWarrior,
        longestBinge,
        bingeCount: bingeDays.size,
        firstWatch,
        lastWatch,
        music: musicStats,
        primaryGenre: topGenres.length > 0 ? topGenres[0].name : null,
        primaryGenrePercentage: topGenres.length > 0 ? topGenres[0].percentage : 0,
        secondaryGenre: topGenres.length > 1 ? topGenres[1].name : null,
        genreDiversity: allGenreStats.length > 0
            ? Math.max(0, 1 - allGenreStats.reduce((sum, g) => sum + g.share * g.share, 0))
            : 0,
        movieToTvRatio: episodes.length > 0
            ? (movies.reduce((sum, m) => sum + (parseInt(m.duration || '0', 10) || 0), 0) / 60) /
            Math.max(1, episodes.reduce((sum, e) => sum + (parseInt(e.duration || '0', 10) || 0), 0) / 60)
            : uniqueMovieIds.size > 0 ? 10 : 0,
        decades,
        topActors,
        topDirectors,
        averageCommunityRating,
        highlyRatedCount,
        hiddenGem,
        crowdPleaser,
        mostRewatched,
        awards,
        obsessionIndex
    };

    return { stats, videoActivity, itemDetails, timeZone: tz };
}

/**
 * Aggregate playback data into a rich year-in-review story.
 */
export async function aggregateUserStats(
    userId: string,
    username: string,
    year: number = WRAPPED_YEAR,
    timeZone?: string
): Promise<UserStats> {
    const { stats } = await aggregateUserStatsWithActivity(userId, username, year, timeZone);
    return stats;
}
