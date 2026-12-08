import { emby } from '$lib/server/emby';
import { getPlaybackActivity } from './jellyfin';
import { tmdb } from '$lib/server/tmdb';
import { activityStartMs, daysForYear, loadVideoActivity, backdropFor, type TopItem } from '$lib/server/stats';
import type { EmbyItem } from '$lib/server/emby';
import { WRAPPED_YEAR, WRAPPED_SERVER_NAME } from '$lib/config';
import { env } from '$env/dynamic/private';
import { buildProfiles, viewerInput, type ViewerInput, type ViewerProfile } from '$lib/server/profiles';
import { getDefaultTimeZone, getLocalDateParts } from '$lib/server/timezone';

export interface ServerStats {
    totalUsers: number;
    totalMinutes: number;
    totalMovies: number;
    totalEpisodes: number;
    peakMonth: number;
    monthlyMinutes: number[];
    topShows: TopItem[];
    topMovies: TopItem[];
    /** Distinct posters of the most-watched titles (art confirmed in Emby), for the walls and strips. */
    posters: string[];
}

// Scanning every user's history is the expensive part (seconds). Serve the last result
// immediately and refresh in the background once it is an hour old; only the very first
// request waits. hooks.server.ts warms it at startup.
const CACHE_TTL = 60 * 60 * 1000;
let cached: { stats: ServerStats; at: number } | null = null;
let inFlight: Promise<ServerStats> | null = null;
// Per-viewer personality and twin; kept out of ServerStats, which the landing page ships to browsers.
let profiles = new Map<string, ViewerProfile>();
let cachedViewers: ViewerInput[] = [];

function refresh(): Promise<ServerStats> {
    inFlight ??= buildServerStats()
        .then(stats => {
            cached = { stats, at: Date.now() };
            return stats;
        })
        .finally(() => { inFlight = null; });
    return inFlight;
}

/**
 * This viewer's personality and twin (built with the server stats).
 * When `localizedViewer` is supplied (computed in the visiting user's local timezone),
 * their traits and percentiles are evaluated against the server cohort using their local clock.
 */
export async function getProfile(userId: string, localizedViewer?: ViewerInput): Promise<ViewerProfile | null> {
    await getServerStats();
    if (localizedViewer && cachedViewers.length > 0) {
        const merged = cachedViewers.map(v => (v.userId === userId ? localizedViewer : v));
        if (!merged.some(v => v.userId === userId)) merged.push(localizedViewer);
        return buildProfiles(merged).get(userId) ?? null;
    }
    return profiles.get(userId) ?? null;
}

export interface SimilarViewer {
    userId: string;
    name: string;
    similarity: number;
    titles: ViewerInput['titles'];
}

export interface ServerPopularTitle {
    id: string;
    name: string;
    viewerCount: number;
    totalMinutes: number;
}

/**
 * Return other viewers on this server ranked by cosine taste similarity to `userId`
 * (using sqrt(minutes) per title, matching Viewing Twin computation).
 */
export async function getSimilarViewers(
    userId: string,
    localizedViewer?: ViewerInput,
    limit: number = 12
): Promise<SimilarViewer[]> {
    await getServerStats();
    const target = localizedViewer ?? cachedViewers.find(v => v.userId === userId);
    if (!target || target.titles.size === 0 || cachedViewers.length < 2) return [];

    const toVec = (titles: ViewerInput['titles']) => {
        const vec = new Map<string, number>();
        let sumSq = 0;
        for (const [id, t] of titles) {
            if (t.minutes <= 0) continue;
            const w = Math.sqrt(t.minutes);
            vec.set(id, w);
            sumSq += w * w;
        }
        return { vec, norm: Math.sqrt(sumSq) || 1 };
    };

    const me = toVec(target.titles);
    const ranked: SimilarViewer[] = [];

    for (const other of cachedViewers) {
        if (other.userId === userId || other.titles.size === 0) continue;
        const o = toVec(other.titles);
        let dot = 0;
        for (const [id, x] of me.vec) {
            const y = o.vec.get(id);
            if (y) dot += x * y;
        }
        const similarity = dot / (me.norm * o.norm);
        if (similarity >= 0.05) {
            ranked.push({
                userId: other.userId,
                name: other.name,
                similarity,
                titles: other.titles
            });
        }
    }

    return ranked.sort((a, b) => b.similarity - a.similarity).slice(0, limit);
}

/**
 * Most widely watched titles across all viewers on this server (by unique viewer count, then total minutes).
 */
export async function getServerPopularTitles(limit: number = 40): Promise<ServerPopularTitle[]> {
    await getServerStats();
    const byId = new Map<string, ServerPopularTitle>();
    for (const viewer of cachedViewers) {
        for (const [id, t] of viewer.titles) {
            if (t.minutes < 35) continue;
            const existing = byId.get(id) || { id, name: t.name, viewerCount: 0, totalMinutes: 0 };
            existing.viewerCount += 1;
            existing.totalMinutes += t.minutes;
            byId.set(id, existing);
        }
    }
    return [...byId.values()]
        .filter(t => t.viewerCount >= 2)
        .sort((a, b) => b.viewerCount - a.viewerCount || b.totalMinutes - a.totalMinutes)
        .slice(0, limit);
}

export async function getServerStats(): Promise<ServerStats> {
    if (!cached) return refresh();
    if (Date.now() - cached.at > CACHE_TTL) refresh().catch(e => console.error('Server stats refresh failed:', e));
    return cached.stats;
}

let serverName: string | null = null;

/** Emby's configured server name; WRAPPED_SERVER_NAME env overrides, the config default is the fallback. */
export async function getServerName(): Promise<string> {
    if (serverName) return serverName;
    try {
        serverName = env.WRAPPED_SERVER_NAME || (await emby.getServerName()) || WRAPPED_SERVER_NAME;
    } catch {
        return env.WRAPPED_SERVER_NAME || WRAPPED_SERVER_NAME;
    }
    return serverName;
}

async function buildServerStats(): Promise<ServerStats> {
    console.log('Generating fresh server stats...');
    const startTime = Date.now();

    const users = await emby.getUsers();

    // Aggregate stats from all users in parallel (batch of 10)
    const serverTz = getDefaultTimeZone(env.DEFAULT_TIMEZONE || env.SERVER_TIMEZONE);
    const lookbackDays = daysForYear(WRAPPED_YEAR);
    let totalSeconds = 0;
    let totalMovies = 0;
    let totalEpisodes = 0;
    let activeUsers = 0;
    const monthlySeconds = new Array(12).fill(0);
    // Keyed by Emby id (series id for episodes) so posters and backdrops come from the library.
    type Entry = { name: string; seconds: number; count: number; imageId: string; item?: EmbyItem };
    const showMap = new Map<string, Entry>();
    const movieMap = new Map<string, Entry>();
    const viewers: ViewerInput[] = [];

    // Process users in parallel batches of 10
    const BATCH_SIZE = 10;
    for (let i = 0; i < users.length; i += BATCH_SIZE) {
        const batch = users.slice(i, i + BATCH_SIZE);

        const batchResults = await Promise.allSettled(
            batch.map(async (user) => {
                try {
                    const raw = await getPlaybackActivity(user, lookbackDays);
                    const { videoActivity: activity, itemDetails } = await loadVideoActivity(user.Id, raw, WRAPPED_YEAR, serverTz);
                    return { user, activity, itemDetails };
                } catch {
                    return null;
                }
            })
        );

        for (const result of batchResults) {
            if (result.status === 'fulfilled' && result.value) {
                const { user, activity, itemDetails } = result.value;
                viewers.push(viewerInput(user, activity, itemDetails, serverTz));
                if (activity.length > 0) activeUsers++;

                for (const item of activity) {
                    const durationSeconds = Math.max(0, parseInt(item.duration, 10) || 0);
                    if (durationSeconds <= 0) continue;

                    const itemType = item.item_type?.toLowerCase();
                    if (itemType !== 'movie' && itemType !== 'episode') continue;

                    totalSeconds += durationSeconds;

                    const local = getLocalDateParts(activityStartMs(item, serverTz), serverTz);
                    if (local.month >= 0 && local.month < 12) {
                        monthlySeconds[local.month] += durationSeconds;
                    }

                    // Count by type
                    const details = itemDetails.get(String(item.item_id));
                    if (itemType === 'movie') {
                        totalMovies++;
                        const key = String(item.item_id);
                        const existing = movieMap.get(key) || { name: details?.Name || item.item_name, seconds: 0, count: 0, imageId: key, item: details };
                        existing.seconds += durationSeconds;
                        existing.count += 1;
                        movieMap.set(key, existing);
                    } else if (itemType === 'episode') {
                        totalEpisodes++;
                        const showName = details?.SeriesName || item.item_name.split(' - ')[0] || item.item_name;
                        const key = details?.SeriesId || showName;
                        const existing = showMap.get(key) || { name: showName, seconds: 0, count: 0, imageId: details?.SeriesId || '', item: details };
                        existing.seconds += durationSeconds;
                        existing.count += 1;
                        if (!existing.item && details) existing.item = details;
                        showMap.set(key, existing);
                    }
                }
            }
        }
    }

    const totalMinutes = Math.round(totalSeconds / 60);
    const monthlyMinutes = monthlySeconds.map(s => Math.round(s / 60));

    // Find peak month
    const peakMonth = monthlySeconds.indexOf(Math.max(...monthlySeconds));

    // Top 12 of each: the lists show five, the landing's poster walls use the rest.
    const toTop = (map: Map<string, Entry>, kind: 'tv' | 'movie') => Promise.all(
        [...map.entries()].sort((a, b) => b[1].seconds - a[1].seconds).slice(0, 12).map(async ([id, data]) => {
            const tmdbUrl = await tmdb.findPosterUrl(data.name, kind);
            return {
                id,
                name: data.name,
                imageUrl: data.imageId ? emby.getImageUrl(data.imageId, 'Primary', 400) : tmdbUrl || '',
                tmdbImageUrl: tmdbUrl || undefined,
                backdropUrl: backdropFor(data.item),
                minutes: Math.round(data.seconds / 60),
                count: data.count
            } satisfies TopItem;
        })
    );
    const [topShows, topMovies] = await Promise.all([toTop(showMap, 'tv'), toTop(movieMap, 'movie')]);

    const posters = [...new Set(
        [...showMap.values(), ...movieMap.values()]
            .filter(e => e.imageId && (e.item?.SeriesPrimaryImageTag || e.item?.ImageTags?.Primary))
            .sort((a, b) => b.seconds - a.seconds)
            .map(e => emby.getImageUrl(e.imageId, 'Primary', 220))
    )].slice(0, 60);

    const stats: ServerStats = {
        totalUsers: activeUsers || users.length,
        totalMinutes,
        totalMovies,
        totalEpisodes,
        peakMonth,
        monthlyMinutes,
        topShows,
        topMovies,
        posters
    };

    cachedViewers = viewers;
    profiles = buildProfiles(viewers);
    console.log(`Server stats generated in ${Date.now() - startTime}ms`);
    return stats;
}
