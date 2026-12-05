import { WRAPPED_YEAR } from '$lib/config';
import { getPlaybackActivity } from './jellyfin';
import { hoursMinutes, shortDuration } from '$lib/utils/format';
import { emby, type PlaybackActivity, type EmbyItem } from './emby';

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

/** Inverse of parseDateTime: the same zone-less local "YYYY-MM-DDTHH:MM:SS" the plugin reports. */
function toLocalDateTime(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/**
 * A stuck/paused session is logged as back-to-back (or overlapping) rows for the same item.
 * Fold those into one play so it counts once; the runtime cap later trims its length.
 */
export function mergeContiguousPlays(activity: PlaybackActivity[]): PlaybackActivity[] {
    const GAP_MS = 5 * 60 * 1000;
    const start = (a: PlaybackActivity) => parseDateTime(a.date, a.time).getTime();
    const sorted = activity.map(a => ({ ...a })).sort((a, b) => start(a) - start(b));
    const open = new Map<number, { row: PlaybackActivity; end: number }>();
    const merged: PlaybackActivity[] = [];
    for (const row of sorted) {
        const s = start(row);
        const e = s + parseInt(row.duration || '0', 10) * 1000;
        const prev = open.get(row.item_id);
        if (prev && s <= prev.end + GAP_MS) {
            prev.row.duration = String(parseInt(prev.row.duration || '0', 10) + parseInt(row.duration || '0', 10));
            prev.end = Math.max(prev.end, e);
            continue;
        }
        open.set(row.item_id, { row, end: e });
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
        const entry = byTitle.get(id) || { minutes: 0, url: emby.getImageUrl(id, 'Primary', 300) };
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
    if (item?.BackdropImageTags?.length) return emby.getImageUrl(item.Id, 'Backdrop', 1280);
    if (item?.ParentBackdropItemId && item.ParentBackdropImageTags?.length) {
        return emby.getImageUrl(item.ParentBackdropItemId, 'Backdrop', 1280);
    }
}

/**
 * The year's video plays, cleaned: stuck sessions merged and capped at runtime, episodes given
 * their series' genres, and live TV split out (channels have no runtime, title or genre).
 */
export async function loadVideoActivity(userId: string, allActivity: PlaybackActivity[], year: number) {
    const inYear = allActivity.filter(a => {
        if (!a.date.startsWith(String(year))) return false;
        const itemType = a.item_type.toLowerCase();
        return itemType !== 'audio' && itemType !== 'musicvideo';
    });
    const isLiveTv = (a: PlaybackActivity) => a.item_type.toLowerCase() === 'tvchannel';
    // ponytail: live TV is uncapped (no runtime); a stuck channel would still inflate this line
    const liveTvMinutes = Math.round(inYear.filter(isLiveTv).reduce((sum, a) => sum + parseInt(a.duration || '0', 10), 0) / 60);
    const videoActivity = mergeContiguousPlays(inYear.filter(a => !isLiveTv(a)));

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
    for (const activity of videoActivity) {
        const ticks = itemDetails.get(String(activity.item_id))?.RunTimeTicks;
        if (!ticks) continue;
        const runtimeSeconds = Math.ceil(ticks / 10_000_000);
        if (parseInt(activity.duration || '0', 10) > runtimeSeconds) activity.duration = String(runtimeSeconds);
    }

    return { videoActivity, liveTvMinutes, itemDetails, seriesDetails };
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
 * Aggregate playback data into a rich year-in-review story.
 */
export async function aggregateUserStats(userId: string, username: string, year: number = WRAPPED_YEAR): Promise<UserStats> {
    const allActivity = await getPlaybackActivity({ Id: userId, Name: username }, 400);
    const { videoActivity, liveTvMinutes, itemDetails, seriesDetails } = await loadVideoActivity(userId, allActivity, year);

    const audioActivity = allActivity.filter(a => {
        if (!a.date.startsWith(String(year))) return false;
        return a.item_type.toLowerCase() === 'audio';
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

    const totalMinutesExact = videoActivity.reduce((sum, a) => sum + parseInt(a.duration || '0', 10), 0) / 60;
    const totalMinutes = Math.round(totalMinutesExact);
    const totalDays = Math.round(totalMinutes / 1440 * 100) / 100;

    for (const activity of videoActivity) {
        const itemId = String(activity.item_id);
        const item = itemDetails.get(itemId);
        const minutes = parseInt(activity.duration || '0', 10) / 60;
        const itemType = activity.item_type.toLowerCase();

        const play = itemPlayStats.get(itemId) || { minutes: 0, count: 0, fullPlays: 0, activity };
        play.minutes += minutes;
        play.count += 1;
        const runtimeMinutes = (item?.RunTimeTicks || 0) / 600_000_000;
        if (runtimeMinutes ? minutes >= runtimeMinutes / 2 : minutes >= 20) play.fullPlays += 1;
        itemPlayStats.set(itemId, play);

        const productionYear = getItemYear(item);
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

            if (item?.Genres) {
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

            if (item?.Genres) {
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

            const sampleEpisode = [...stats.episodes].map(episodeId => itemDetails.get(episodeId)).find(Boolean);
            return {
                id,
                name: stats.name,
                imageUrl: emby.getImageUrl(imageId, 'Primary', 400),
                minutes: Math.round(stats.minutes),
                count: stats.count,
                episodes: stats.episodes.size,
                seriesId: imageId,
                rating: sampleEpisode?.CommunityRating,
                year: getItemYear(sampleEpisode) || undefined,
                backdropUrl: backdropFor(sampleEpisode)
            };
        });

    const totalGenresExplored = genreMinutes.size;
    const totalGenreMinutes = totalMinutesExact || 1;
    const allGenreStats = [...genreMinutes.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([name, minutes]) => ({
            name,
            minutes: Math.round(minutes),
            percentage: Math.round((minutes / totalGenreMinutes) * 100)
        }));
    const topGenres: GenreStat[] = allGenreStats.slice(0, Math.max(5, Math.min(8, allGenreStats.length))).map(genre => ({
        ...genre,
        posters: topTitles(videoActivity.filter(a => itemDetails.get(String(a.item_id))?.Genres?.includes(genre.name)), itemDetails, 4).map(t => t.imageUrl)
    }));

    const hours = new Array(24).fill(0);
    const days = new Array(7).fill(0);
    const months = new Array(12).fill(0);
    const titlesByMonth = Array.from({ length: 12 }, () => new Map<string, { minutes: number; activity: PlaybackActivity; item?: EmbyItem }>());
    const minutesByDate = new Map<string, number>();

    for (const activity of videoActivity) {
        const date = parseDateTime(activity.date, activity.time);
        const minutes = parseInt(activity.duration || '0', 10) / 60;

        hours[date.getHours()] += minutes;
        days[date.getDay()] += minutes;
        months[date.getMonth()] += minutes;
        const item = itemDetails.get(String(activity.item_id));
        const titleKey = item?.SeriesId || String(activity.item_id);
        const monthMap = titlesByMonth[date.getMonth()];
        const entry = monthMap.get(titleKey) || { minutes: 0, activity, item };
        entry.minutes += minutes;
        monthMap.set(titleKey, entry);
        minutesByDate.set(activity.date, (minutesByDate.get(activity.date) || 0) + minutes);
    }

    const monthTitles = titlesByMonth.map(map => {
        const top = [...map.values()].sort((a, b) => b.minutes - a.minutes)[0];
        return top ? { name: displayNameForActivity(top.activity, top.item), imageUrl: imageForActivity(top.activity, top.item) } : null;
    });

    const peakHour = hours.indexOf(Math.max(...hours));
    const peakDay = days.indexOf(Math.max(...days));
    const peakMonth = months.indexOf(Math.max(...months));
    const peakHourMinutes = Math.round(hours[peakHour] || 0);
    const peakHourTitles = topTitles(videoActivity.filter(a => {
        const h = parseDateTime(a.date, a.time).getHours();
        return h === peakHour || h === (peakHour + 1) % 24;
    }), itemDetails, 8);
    const peakDayTitles = topTitles(videoActivity.filter(a => parseDateTime(a.date, a.time).getDay() === peakDay), itemDetails, 8);
    const peakHourTitle = peakHourTitles[0] ?? null;
    const peakDayTitle = peakDayTitles[0] ?? null;
    const artOf = (titles: TitleArt[]) => titles.map(t => t.backdropUrl).filter((u): u is string => !!u);
    const peakDayMinutes = Math.round(days[peakDay] || 0);
    const peakMonthMinutes = Math.round(months[peakMonth] || 0);

    const activeDateKeys = [...minutesByDate.keys()].sort();
    let longestStreak = activeDateKeys.length > 0 ? 1 : 0;
    let currentStreak = activeDateKeys.length > 0 ? 1 : 0;
    for (let i = 1; i < activeDateKeys.length; i++) {
        const prev = new Date(`${activeDateKeys[i - 1]}T00:00:00`).getTime();
        const curr = new Date(`${activeDateKeys[i]}T00:00:00`).getTime();
        if (Math.round((curr - prev) / 86400000) === 1) {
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

    const nightMinutes = hours.slice(21, 24).reduce((a, b) => a + b, 0) + hours.slice(0, 3).reduce((a, b) => a + b, 0);
    const lateNightMinutes = hours.slice(22, 24).reduce((a, b) => a + b, 0) + hours.slice(0, 3).reduce((a, b) => a + b, 0);
    const morningMinutes = hours.slice(5, 10).reduce((a, b) => a + b, 0);
    const weekendMinutes = days[0] + days[6];
    const weekdayMinutes = days.slice(1, 6).reduce((a, b) => a + b, 0);

    const isNightOwl = totalMinutes > 0 && nightMinutes > totalMinutes * 0.3;
    const isEarlyBird = totalMinutes > 0 && morningMinutes > totalMinutes * 0.25;
    const isWeekendWarrior = weekdayMinutes > 0 && weekendMinutes > weekdayMinutes * (2 / 5) * 1.5;

    const seriesIdsByDateAndName = new Map<string, string>();
    for (const ep of episodes) {
        const item = itemDetails.get(String(ep.item_id));
        const showName = displayNameForActivity(ep, item);
        const nameKey = `${ep.date}|${showName.toLowerCase().replace(/\s+/g, '_')}`;
        if (item?.SeriesId && !seriesIdsByDateAndName.has(nameKey)) seriesIdsByDateAndName.set(nameKey, item.SeriesId);
    }

    const episodesByDateAndShow = new Map<string, PlaybackActivity[]>();
    for (const ep of episodes) {
        const item = itemDetails.get(String(ep.item_id));
        const showName = displayNameForActivity(ep, item);
        const nameKey = `${ep.date}|${showName.toLowerCase().replace(/\s+/g, '_')}`;
        const showId = item?.SeriesId || seriesIdsByDateAndName.get(nameKey) || showName.toLowerCase().replace(/\s+/g, '_');
        const dateKey = `${ep.date}|${showId}`;

        if (!episodesByDateAndShow.has(dateKey)) episodesByDateAndShow.set(dateKey, []);
        episodesByDateAndShow.get(dateKey)!.push(ep);
    }

    const bingeSessions: BingeSession[] = [];
    const bingeDays = new Set<string>();
    const SESSION_GAP_MS = 60 * 60 * 1000;
    const startMs = (e: PlaybackActivity) => parseDateTime(e.date, e.time).getTime();
    const endMs = (e: PlaybackActivity) => startMs(e) + parseInt(e.duration || '0', 10) * 1000;
    for (const [key, eps] of episodesByDateAndShow.entries()) {
        const showId = key.split('|')[1];
        const firstItem = itemDetails.get(String(eps[0].item_id));
        const showName = displayNameForActivity(eps[0], firstItem);
        const uniqueEpisodes = [...new Map(eps.map(e => [String(e.item_id), e])).values()];

        if (uniqueEpisodes.length < 3) continue;
        const dayMinutes = uniqueEpisodes.reduce((sum, e) => sum + parseInt(e.duration || '0', 10), 0) / 60;
        if (dayMinutes / uniqueEpisodes.length < 10) continue;
        bingeDays.add(key.split('|')[0]);

        // A day can hold several sittings; only an unbroken run is a "session".
        uniqueEpisodes.sort((a, b) => startMs(a) - startMs(b));
        const runs: PlaybackActivity[][] = [];
        for (const ep of uniqueEpisodes) {
            const run = runs[runs.length - 1];
            if (run && startMs(ep) - endMs(run[run.length - 1]) <= SESSION_GAP_MS) run.push(ep);
            else runs.push([ep]);
        }
        for (const run of runs) {
            if (run.length < 3) continue;
            const last = run[run.length - 1];
            bingeSessions.push({
                showName,
                showId,
                episodeCount: run.length,
                startTime: `${run[0].date}T${run[0].time}`,
                endTime: toLocalDateTime(new Date(endMs(last))),
                totalMinutes: Math.round(run.reduce((sum, e) => sum + parseInt(e.duration || '0', 10), 0) / 60),
                stills: run
                    .filter(e => itemDetails.get(String(e.item_id))?.ImageTags?.Primary)
                    .map(e => emby.getImageUrl(String(e.item_id), 'Primary', 320)),
                backdropUrl: backdropFor(firstItem)
            });
        }
    }

    const longestBinge = bingeSessions.length > 0
        ? bingeSessions.filter(b => b.episodeCount <= 20).sort((a, b) => b.episodeCount - a.episodeCount)[0] || null
        : null;

    const watchArt = (a: PlaybackActivity) => {
        const item = itemDetails.get(String(a.item_id));
        return { imageUrl: imageForActivity(a, item), backdropUrl: backdropFor(item) };
    };
    const sortedActivity = [...videoActivity].sort((a, b) => parseDateTime(a.date, a.time).getTime() - parseDateTime(b.date, b.time).getTime());
    const firstWatch = sortedActivity.length > 0 ? {
        id: String(sortedActivity[0].item_id),
        name: sortedActivity[0].item_name,
        date: sortedActivity[0].date,
        type: sortedActivity[0].item_type,
        ...watchArt(sortedActivity[0])
    } : null;
    const lastWatch = sortedActivity.length > 0 ? {
        id: String(sortedActivity[sortedActivity.length - 1].item_id),
        name: sortedActivity[sortedActivity.length - 1].item_name,
        date: sortedActivity[sortedActivity.length - 1].date,
        type: sortedActivity[sortedActivity.length - 1].item_type,
        ...watchArt(sortedActivity[sortedActivity.length - 1])
    } : null;

    let musicStats: MusicStats | undefined;
    if (audioActivity.length > 0) {
        const musicMinutes = Math.round(audioActivity.reduce((sum, a) => sum + parseInt(a.duration || '0', 10), 0) / 60);
        const artistMinutes = new Map<string, { minutes: number; count: number }>();

        for (const track of audioActivity) {
            const parts = track.item_name.split(' - ');
            const artist = parts.length > 1 ? parts[0] : 'Unknown Artist';
            const minutes = parseInt(track.duration || '0', 10) / 60;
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

    const totalDecadeMinutes = totalMinutesExact || 1;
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
        const minutes = parseInt(activity.duration || '0', 10) / 60;
        const at = parseDateTime(activity.date, activity.time);
        t.minutes += minutes;
        t.days.add(activity.date);
        if (at.getHours() < 5) t.lateMinutes += minutes;
        if (isShow) t.episodes.add(itemId);
        // How soon after release: an episode's air date, or a film's premiere.
        const premiere = item?.PremiereDate ? new Date(item.PremiereDate) : null;
        if (premiere && premiere.getFullYear() === year && minutes >= 10) {
            const gap = Math.floor((at.getTime() - premiere.getTime()) / 86_400_000);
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

    // Order is priority: the card shows the first eight that exist.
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

    return {
        userId,
        username,
        year,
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
        averageMinutesPerActiveDay: activeDateKeys.length > 0 ? Math.round(totalMinutes / activeDateKeys.length) : 0,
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
            ? 1 - (allGenreStats.reduce((sum, g) => sum + Math.pow(g.percentage / 100, 2), 0))
            : 0,
        movieToTvRatio: episodes.length > 0
            ? (movies.reduce((sum, m) => sum + parseInt(m.duration || '0', 10), 0) / 60) /
            Math.max(1, episodes.reduce((sum, e) => sum + parseInt(e.duration || '0', 10), 0) / 60)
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
}
