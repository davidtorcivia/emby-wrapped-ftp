import { json } from '@sveltejs/kit';
import { emby } from '$lib/server/emby';
import { tmdb } from '$lib/server/tmdb';
import type { RequestHandler } from './$types';
import { loadVideoActivity, backdropFor, type TopItem } from '$lib/server/stats';
import type { EmbyItem } from '$lib/server/emby';
import { WRAPPED_YEAR } from '$lib/config';

export interface ServerStats {
    totalUsers: number;
    totalMinutes: number;
    totalMovies: number;
    totalEpisodes: number;
    peakMonth: number;
    monthlyMinutes: number[];
    topShows: TopItem[];
    topMovies: TopItem[];
}

// Scanning every user's history is the expensive part; do it at most hourly,
// and let concurrent requests share one in-flight scan.
let cachedStats: ServerStats | null = null;
let cacheTime: number = 0;
let inFlight: Promise<ServerStats> | null = null;
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

export const GET: RequestHandler = async () => {
    try {
        if (cachedStats && Date.now() - cacheTime < CACHE_TTL) {
            return json(cachedStats);
        }
        inFlight ??= buildServerStats().finally(() => { inFlight = null; });
        const stats = await inFlight;
        cachedStats = stats;
        cacheTime = Date.now();
        return json(stats);
    } catch (e) {
        console.error('Error fetching server stats:', e);
        return json({ error: 'Failed to fetch server stats' }, { status: 500 });
    }
};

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

    // Process users in parallel batches of 10
    const BATCH_SIZE = 10;
    for (let i = 0; i < users.length; i += BATCH_SIZE) {
        const batch = users.slice(i, i + BATCH_SIZE);

        const batchResults = await Promise.allSettled(
            batch.map(async (user) => {
                try {
                    const raw = await emby.getUserPlaybackActivity(user.Id, 400);
                    const { videoActivity: activity, itemDetails } = await loadVideoActivity(user.Id, raw, WRAPPED_YEAR);
                    return { user, activity, itemDetails };
                } catch {
                    return null;
                }
            })
        );

        for (const result of batchResults) {
            if (result.status === 'fulfilled' && result.value) {
                const { activity, itemDetails } = result.value;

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

    const stats: ServerStats = {
        totalUsers: users.length,
        totalMinutes,
        totalMovies,
        totalEpisodes,
        peakMonth,
        monthlyMinutes,
        topShows,
        topMovies
    };

    console.log(`Server stats generated in ${Date.now() - startTime}ms`);
    return stats;
}
