import { emby } from '$lib/server/emby';
import { getPlaybackActivity } from './jellyfin';
import { tmdb } from '$lib/server/tmdb';
import { loadVideoActivity, backdropFor, type TopItem } from '$lib/server/stats';
import type { EmbyItem } from '$lib/server/emby';
import { WRAPPED_YEAR, WRAPPED_SERVER_NAME } from '$lib/config';
import { env } from '$env/dynamic/private';
import { buildProfiles, viewerInput, type ViewerInput, type ViewerProfile } from '$lib/server/profiles';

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

function refresh(): Promise<ServerStats> {
    inFlight ??= buildServerStats()
        .then(stats => {
            cached = { stats, at: Date.now() };
            return stats;
        })
        .finally(() => { inFlight = null; });
    return inFlight;
}

/** This viewer's personality and twin (built with the server stats). */
export async function getProfile(userId: string): Promise<ViewerProfile | null> {
    await getServerStats();
    return profiles.get(userId) ?? null;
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
    let totalMinutes = 0;
    let totalMovies = 0;
    let totalEpisodes = 0;
    const monthlyMinutes = new Array(12).fill(0);
    // Keyed by Emby id (series id for episodes) so posters and backdrops come from the library.
    type Entry = { name: string; minutes: number; count: number; imageId: string; item?: EmbyItem };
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
                    const raw = await getPlaybackActivity(user, 400);
                    const { videoActivity: activity, itemDetails } = await loadVideoActivity(user.Id, raw, WRAPPED_YEAR);
                    return { user, activity, itemDetails };
                } catch {
                    return null;
                }
            })
        );

        for (const result of batchResults) {
            if (result.status === 'fulfilled' && result.value) {
                const { user, activity, itemDetails } = result.value;
                viewers.push(viewerInput(user, activity, itemDetails));

                for (const item of activity) {
                    if (!item.date?.startsWith(String(WRAPPED_YEAR))) continue;
                    const durationSeconds = parseInt(item.duration, 10) || 0;
                    const minutes = Math.round(durationSeconds / 60);

                    // Skip music
                    const itemType = item.item_type?.toLowerCase();
                    if (itemType === 'audio' || itemType === 'musicalbum' || itemType === 'musicvideo') {
                        continue;
                    }

                    totalMinutes += minutes;

                    // Parse date for monthly breakdown
                    const date = new Date(item.date);
                    const month = date.getMonth();
                    if (month >= 0 && month < 12) {
                        monthlyMinutes[month] += minutes;
                    }

                    // Count by type
                    const details = itemDetails.get(String(item.item_id));
                    if (itemType === 'movie') {
                        totalMovies++;
                        const key = String(item.item_id);
                        const existing = movieMap.get(key) || { name: details?.Name || item.item_name, minutes: 0, count: 0, imageId: key, item: details };
                        existing.minutes += minutes;
                        existing.count += 1;
                        movieMap.set(key, existing);
                    } else if (itemType === 'episode') {
                        totalEpisodes++;
                        const showName = details?.SeriesName || item.item_name.split(' - ')[0] || item.item_name;
                        const key = details?.SeriesId || showName;
                        const existing = showMap.get(key) || { name: showName, minutes: 0, count: 0, imageId: details?.SeriesId || '', item: details };
                        existing.minutes += minutes;
                        existing.count += 1;
                        if (!existing.item && details) existing.item = details;
                        showMap.set(key, existing);
                    }
                }
            }
        }
    }

    // Find peak month
    const peakMonth = monthlyMinutes.indexOf(Math.max(...monthlyMinutes));

    // Top 12 of each: the lists show five, the landing's poster walls use the rest.
    const toTop = (map: Map<string, Entry>, kind: 'tv' | 'movie') => Promise.all(
        [...map.entries()].sort((a, b) => b[1].minutes - a[1].minutes).slice(0, 12).map(async ([id, data]) => {
            const tmdbUrl = await tmdb.findPosterUrl(data.name, kind);
            return {
                id,
                name: data.name,
                imageUrl: data.imageId ? emby.getImageUrl(data.imageId, 'Primary', 400) : tmdbUrl || '',
                tmdbImageUrl: tmdbUrl || undefined,
                backdropUrl: backdropFor(data.item),
                minutes: Math.round(data.minutes),
                count: data.count
            } satisfies TopItem;
        })
    );
    const [topShows, topMovies] = await Promise.all([toTop(showMap, 'tv'), toTop(movieMap, 'movie')]);

    const posters = [...new Set(
        [...showMap.values(), ...movieMap.values()]
            .filter(e => e.imageId && (e.item?.SeriesPrimaryImageTag || e.item?.ImageTags?.Primary))
            .sort((a, b) => b.minutes - a.minutes)
            .map(e => emby.getImageUrl(e.imageId, 'Primary', 300))
    )].slice(0, 60);

    const stats: ServerStats = {
        totalUsers: users.length,
        totalMinutes,
        totalMovies,
        totalEpisodes,
        peakMonth,
        monthlyMinutes,
        topShows,
        topMovies,
        posters
    };

    profiles = buildProfiles(viewers);
    console.log(`Server stats generated in ${Date.now() - startTime}ms`);
    return stats;
}
