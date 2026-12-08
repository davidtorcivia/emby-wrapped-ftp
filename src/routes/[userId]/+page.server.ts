import { error } from '@sveltejs/kit';
import { emby } from '$lib/server/emby';
import { tmdb } from '$lib/server/tmdb';
import { aggregateUserStatsWithActivity, type UserStats, type TopItem } from '$lib/server/stats';
import { WRAPPED_YEAR } from '$lib/config';
import { getServerName, getProfile } from '$lib/server/serverStats';
import { viewerInput, type ViewerProfile } from '$lib/server/profiles';
import { getWatchlistBlindSpots, type BlindSpotItem } from '$lib/server/recommendations';
import { createMockStats } from '$lib/server/mockStats';
import { getDefaultTimeZone, normalizeTimeZone } from '$lib/server/timezone';
import { generatedAvatarUrl } from '$lib/utils/avatar';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import type { PageServerLoad } from './$types';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

// Use /tmp for cache in production (Docker read-only filesystem)
const STATS_CACHE_DIR = process.env.NODE_ENV === 'production' ? '/tmp/stats-cache' : '.cache/stats';
const STATS_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const STATS_CACHE_VERSION = 3; // Bump when stats schema / timezone / recommendations change

// Ensure cache directory exists
try {
    if (!existsSync(STATS_CACHE_DIR)) {
        mkdirSync(STATS_CACHE_DIR, { recursive: true });
    }
} catch (e) {
    console.warn('Could not create stats cache directory:', e);
}

interface CachedStats {
    version: number;
    stats: UserStats;
    profile?: ViewerProfile | null;
    blindSpots?: BlindSpotItem[];
    timestamp: number;
}

function cacheFilePath(userId: string, timeZone: string): string {
    const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, '');
    const safeTz = timeZone.replace(/[^a-zA-Z0-9_-]/g, '_');
    return join(STATS_CACHE_DIR, `${safeUser}__${safeTz}.json`);
}

function getCachedEntry(
    userId: string,
    timeZone: string
): { stats: UserStats; profile?: ViewerProfile | null; blindSpots?: BlindSpotItem[] } | null {
    const cachePath = cacheFilePath(userId, timeZone);
    if (!existsSync(cachePath)) return null;

    try {
        const raw = readFileSync(cachePath, 'utf-8');
        if (raw.includes('api_key=')) return null;
        const cached: CachedStats = JSON.parse(raw);
        const age = Date.now() - cached.timestamp;

        if (
            cached.version === STATS_CACHE_VERSION &&
            age < STATS_CACHE_TTL_MS &&
            cached.stats.year === WRAPPED_YEAR &&
            cached.stats.timeZone === timeZone &&
            Array.isArray(cached.stats.awards) &&
            Array.isArray(cached.stats.posters) &&
            Array.isArray(cached.stats.peakDayArt) &&
            Array.isArray(cached.stats.backdrops) &&
            Array.isArray(cached.blindSpots)
        ) {
            return { stats: cached.stats, profile: cached.profile, blindSpots: cached.blindSpots };
        }
    } catch {
        // Cache read failed
    }
    return null;
}

function setCachedEntry(
    userId: string,
    timeZone: string,
    stats: UserStats,
    profile: ViewerProfile | null,
    blindSpots: BlindSpotItem[]
): void {
    const cachePath = cacheFilePath(userId, timeZone);
    try {
        const cached: CachedStats = {
            version: STATS_CACHE_VERSION,
            stats,
            profile,
            blindSpots,
            timestamp: Date.now()
        };
        writeFileSync(cachePath, JSON.stringify(cached));
    } catch {
        // Cache write failed, continue without caching
    }
}

/**
 * Check if an ID looks like a valid Emby UUID (not a slug)
 */
function isValidEmbyId(id: string): boolean {
    return /^[0-9a-f]{32}$/i.test(id);
}

/**
 * Enhance images for top items - use TMDB when Emby ID is invalid
 */
async function enhanceTopItemImages(items: TopItem[], type: 'show' | 'movie'): Promise<TopItem[]> {
    const enhanced = await Promise.all(items.map(async (item) => {
        const hasValidEmbyId = isValidEmbyId(item.id) || (item.seriesId && isValidEmbyId(item.seriesId));

        if (!hasValidEmbyId) {
            try {
                const tmdbUrl = await tmdb.findPosterUrl(item.name, type === 'show' ? 'tv' : 'movie');
                if (tmdbUrl) {
                    return {
                        ...item,
                        imageUrl: tmdbUrl,
                        tmdbImageUrl: tmdbUrl
                    };
                }
            } catch {
                // TMDB lookup failed, keep original
            }
        } else {
            try {
                const tmdbUrl = await tmdb.findPosterUrl(item.name, type === 'show' ? 'tv' : 'movie');
                if (tmdbUrl) {
                    return {
                        ...item,
                        tmdbImageUrl: tmdbUrl
                    };
                }
            } catch {
                // Silently fail
            }
        }
        return item;
    }));

    return enhanced;
}

export const load: PageServerLoad = async ({ params, cookies, url }) => {
    const { userId } = params;
    const requestedTz =
        normalizeTimeZone(url.searchParams.get('tz')) ||
        normalizeTimeZone(cookies.get('wrapped_tz')) ||
        getDefaultTimeZone(env.DEFAULT_TIMEZONE || env.SERVER_TIMEZONE);
    const hasExplicitTzParam = !!normalizeTimeZone(url.searchParams.get('tz'));

    try {
        if (dev && userId === 'demo' && !env.EMBY_URL && !env.EMBY_SERVER_URL) {
            const mock = { ...createMockStats(), timeZone: requestedTz };
            return {
                stats: mock,
                userImageUrl: generatedAvatarUrl({
                    userId: 'demo',
                    name: mock.username,
                    trait: 'night',
                    genre: mock.primaryGenre
                }),
                serverName: await getServerName(),
                profile: null,
                blindSpots: [
                    {
                        id: 'demo-bs-1',
                        name: 'Dark',
                        type: 'show' as const,
                        imageUrl: 'https://picsum.photos/seed/dark-tv/400/600',
                        year: 2017,
                        rating: 8.7,
                        genres: ['Sci-Fi', 'Thriller'],
                        reason: 'Loved by 6 viewers with your taste',
                        reasonTag: 'Taste match'
                    },
                    {
                        id: 'demo-bs-2',
                        name: 'Arrival',
                        type: 'movie' as const,
                        imageUrl: 'https://picsum.photos/seed/arrival/400/600',
                        year: 2016,
                        rating: 7.9,
                        genres: ['Sci-Fi', 'Drama'],
                        reason: 'Directed by Denis Villeneuve',
                        reasonTag: 'Director match'
                    },
                    {
                        id: 'demo-bs-3',
                        name: 'Slow Horses',
                        type: 'show' as const,
                        imageUrl: 'https://picsum.photos/seed/slow-horses/400/600',
                        year: 2022,
                        rating: 8.3,
                        genres: ['Thriller', 'Drama'],
                        reason: '8.3★ thriller sitting in your library',
                        reasonTag: 'Thriller'
                    }
                ],
                hasExplicitTzParam
            };
        }

        const users = await emby.getUsers();
        const user = users.find(u => u.Id === userId);

        if (!user) {
            throw error(404, 'User not found');
        }

        // Check timezone-keyed cache first
        const cached = getCachedEntry(userId, requestedTz);
        let stats: UserStats;
        let profile: ViewerProfile | null;
        let blindSpots: BlindSpotItem[];

        if (cached) {
            stats = cached.stats;
            profile = cached.profile !== undefined ? cached.profile : await getProfile(userId).catch(() => null);
            blindSpots = cached.blindSpots ?? [];
        } else {
            // Cache miss - compute stats in the user's local timezone
            const result = await aggregateUserStatsWithActivity(userId, user.Name, WRAPPED_YEAR, requestedTz);
            const [enhancedShows, enhancedMovies] = await Promise.all([
                enhanceTopItemImages(result.stats.topShows, 'show'),
                enhanceTopItemImages(result.stats.topMovies, 'movie')
            ]);

            stats = {
                ...result.stats,
                topShows: enhancedShows,
                topMovies: enhancedMovies
            };

            const localizedViewer = viewerInput(user, result.videoActivity, result.itemDetails, requestedTz);
            profile = await getProfile(userId, localizedViewer).catch(() => null);
            blindSpots = await getWatchlistBlindSpots({
                userId,
                stats,
                videoActivity: result.videoActivity,
                itemDetails: result.itemDetails,
                localizedViewer,
                profile
            });

            // Save to timezone-keyed cache
            setCachedEntry(userId, requestedTz, stats, profile, blindSpots);
        }

        const rawUserImageUrl = user.PrimaryImageTag
            ? emby.getUserImageUrl(userId)
            : null;

        // Proxy Emby profile image when present; otherwise dynamically generate a bespoke avatar
        const userImageUrl = rawUserImageUrl
            ? `/api/proxy-image?url=${encodeURIComponent(rawUserImageUrl)}`
            : generatedAvatarUrl({
                userId: user.Id,
                name: user.Name,
                trait: profile?.personality?.trait,
                genre: stats.primaryGenre
            });

        return {
            stats,
            userImageUrl,
            serverName: await getServerName(),
            profile,
            blindSpots,
            hasExplicitTzParam
        };
    } catch (e) {
        if ((e as { status?: number }).status === 404) {
            throw e;
        }

        throw error(500, 'Failed to load your wrapped data');
    }
};
