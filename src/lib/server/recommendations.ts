import { env } from '$env/dynamic/private';
import { emby, type EmbyItem, type PlaybackActivity } from '$lib/server/emby';
import { tmdb } from '$lib/server/tmdb';
import { backdropFor, normalizeGenres, type UserStats } from '$lib/server/stats';
import { getServerName, getServerPopularTitles, getSimilarViewers } from '$lib/server/serverStats';
import type { ViewerInput, ViewerProfile } from '$lib/server/profiles';

export interface BlindSpotItem {
    id: string;
    name: string;
    type: 'movie' | 'show';
    imageUrl: string;
    tmdbImageUrl?: string;
    backdropUrl?: string;
    year?: number;
    rating?: number;
    genres: string[];
    reason: string;
    reasonTag: string;
    embyUrl?: string;
}

const MIN_MOVIE_TICKS = 55 * 60 * 10_000_000; // 55 minutes — filters trailers/shorts
const JUNK_TITLE_RE = /\b(trailer|teaser|extended look|making of|behind the scenes|featurette|sneak peek)\b/i;

function normalizeTitle(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

/**
 * Only return a clickable Emby web URL if EMBY_PUBLIC_URL is explicitly set,
 * or if EMBY_URL is clearly a public domain (never leak private LAN IPs/localhost).
 */
function getPublicEmbyUrl(): string | null {
    const explicit = env.EMBY_PUBLIC_URL?.trim();
    if (explicit) {
        try {
            const parsed = new URL(explicit);
            if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
                return explicit.replace(/\/$/, '');
            }
        } catch {
            return null;
        }
    }

    const fallback = (env.EMBY_URL || env.EMBY_SERVER_URL || '').trim();
    if (!fallback) return null;
    try {
        const parsed = new URL(fallback);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
        const host = parsed.hostname.toLowerCase();
        if (
            host === 'localhost' ||
            host === '::1' ||
            host.endsWith('.local') ||
            host.endsWith('.lan') ||
            host.endsWith('.internal') ||
            host.endsWith('.home') ||
            !host.includes('.') ||
            /^127\./.test(host) ||
            /^10\./.test(host) ||
            /^0\./.test(host) ||
            /^169\.254\./.test(host) ||
            /^192\.168\./.test(host) ||
            /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
            /^(fc|fd|fe80)/i.test(host)
        ) {
            return null;
        }
        return fallback.replace(/\/$/, '');
    } catch {
        return null;
    }
}

function isStrictlyUnwatched(
    item: EmbyItem,
    watchedIds: Set<string>,
    watchedNames: Set<string>,
    allowUnverifiedHighRating: boolean
): boolean {
    if (!item?.Id || !item.Name) return false;
    if (item.Type !== 'Movie' && item.Type !== 'Series') return false;
    if (!item.ImageTags?.Primary) return false;

    if (watchedIds.has(item.Id)) return false;
    const norm = normalizeTitle(item.Name);
    if (!norm || watchedNames.has(norm)) return false;
    if (JUNK_TITLE_RE.test(item.Name)) return false;

    // Exclude unreleased / future-dated library entries
    const currentYear = new Date().getFullYear();
    if (item.ProductionYear && item.ProductionYear > currentYear) return false;

    // Exclude trailers / short featurettes masquerading as movies
    if (item.Type === 'Movie' && item.RunTimeTicks && item.RunTimeTicks < MIN_MOVIE_TICKS) {
        return false;
    }

    // Strictly verify all-time Emby play state for this user
    const ud = item.UserData;
    if (ud) {
        if (ud.Played) return false;
        if ((ud.PlayCount ?? 0) > 0) return false;
        if ((ud.PlaybackPositionTicks ?? 0) > 0) return false;
        if ((ud.PlayedPercentage ?? 0) > 0) return false;

        if (item.Type === 'Series') {
            if (item.RecursiveItemCount === 0 || ud.UnplayedItemCount === 0) return false;
            if (
                item.RecursiveItemCount &&
                item.RecursiveItemCount > 0 &&
                ud.UnplayedItemCount !== undefined &&
                ud.UnplayedItemCount < item.RecursiveItemCount
            ) {
                return false;
            }
        }
    }

    // Library-only fallback queries sorted by CommunityRating often surface obscure 1-vote 10.0 items
    if (!allowUnverifiedHighRating && item.CommunityRating && item.CommunityRating >= 9.6) {
        return false;
    }

    return true;
}

interface CollabSignal {
    id: string;
    collabScore: number;
    twinMinutes: number;
    twinName: string | null;
    similarCount: number;
    topSimilarName: string | null;
    topSimilarScore: number;
    totalSimilarMinutes: number;
}

interface CandidateReason {
    tag: string;
    text: string;
    key: string;
}

interface ScoredCandidate {
    item: EmbyItem;
    type: 'movie' | 'show';
    genres: string[];
    score: number;
    reasons: CandidateReason[];
}

export async function getWatchlistBlindSpots(opts: {
    userId: string;
    stats: UserStats;
    videoActivity?: PlaybackActivity[];
    itemDetails?: Map<string, EmbyItem>;
    localizedViewer?: ViewerInput;
    profile?: ViewerProfile | null;
    count?: number;
}): Promise<BlindSpotItem[]> {
    const { userId, stats, videoActivity, itemDetails, localizedViewer, profile, count = 3 } = opts;

    try {
        // 1. Build comprehensive watched sets so nothing the user has touched slips through
        const watchedIds = new Set<string>();
        const watchedNames = new Set<string>();

        for (const s of stats.topShows) {
            watchedIds.add(s.id);
            if (s.seriesId) watchedIds.add(s.seriesId);
            watchedNames.add(normalizeTitle(s.name));
        }
        for (const m of stats.topMovies) {
            watchedIds.add(m.id);
            watchedNames.add(normalizeTitle(m.name));
        }
        if (videoActivity) {
            for (const a of videoActivity) {
                const id = String(a.item_id);
                watchedIds.add(id);
                const details = itemDetails?.get(id);
                if (details?.SeriesId) watchedIds.add(details.SeriesId);
                if (details?.SeriesName) watchedNames.add(normalizeTitle(details.SeriesName));
                if (details?.Name) watchedNames.add(normalizeTitle(details.Name));
                if (a.item_name) {
                    watchedNames.add(normalizeTitle(a.item_name));
                    const prefix = a.item_name.split(' - ')[0];
                    if (prefix) watchedNames.add(normalizeTitle(prefix));
                }
            }
        }
        if (localizedViewer) {
            for (const [id, t] of localizedViewer.titles) {
                watchedIds.add(id);
                watchedNames.add(normalizeTitle(t.name));
            }
        }

        // 2. Gather collaborative signals from taste-matched viewers & server crowd
        const [similarViewers, serverPopular, serverInfo, serverName] = await Promise.all([
            getSimilarViewers(userId, localizedViewer, 14).catch(() => []),
            getServerPopularTitles(45).catch(() => []),
            emby.getServerInfo().catch(() => ({ id: '', name: '' })),
            getServerName().catch(() => 'your server')
        ]);

        const twinId = profile?.twin?.userId ?? (similarViewers[0]?.similarity >= 0.08 ? similarViewers[0].userId : null);
        const twinDisplayName = profile?.twin?.name ?? (similarViewers[0]?.userId === twinId ? similarViewers[0].name : null);

        const collabMap = new Map<string, CollabSignal>();
        for (const viewer of similarViewers) {
            const isTwin = viewer.userId === twinId;
            const simWeight = Math.pow(viewer.similarity, 1.45) * (isTwin ? 1.3 : 1);
            for (const [id, title] of viewer.titles) {
                if (title.minutes < 35) continue;
                if (watchedIds.has(id) || watchedNames.has(normalizeTitle(title.name))) continue;
                // Emby item IDs are numeric or hex; skip fallback title-string keys
                if (!/^[0-9a-f-]+$/i.test(id)) continue;

                const engagement = Math.min(1.6, Math.sqrt(title.minutes / 60));
                const existing = collabMap.get(id) || {
                    id,
                    collabScore: 0,
                    twinMinutes: 0,
                    twinName: null,
                    similarCount: 0,
                    topSimilarName: null,
                    topSimilarScore: 0,
                    totalSimilarMinutes: 0
                };
                existing.collabScore += simWeight * engagement;
                existing.similarCount += 1;
                existing.totalSimilarMinutes += title.minutes;
                if (isTwin) {
                    existing.twinMinutes = title.minutes;
                    existing.twinName = twinDisplayName || viewer.name;
                }
                if (viewer.similarity > existing.topSimilarScore) {
                    existing.topSimilarScore = viewer.similarity;
                    existing.topSimilarName = viewer.name;
                }
                collabMap.set(id, existing);
            }
        }

        const popularMap = new Map<string, { viewerCount: number; totalMinutes: number }>();
        for (const p of serverPopular) {
            if (!/^[0-9a-f-]+$/i.test(p.id)) continue;
            if (watchedIds.has(p.id) || watchedNames.has(normalizeTitle(p.name))) continue;
            popularMap.set(p.id, { viewerCount: p.viewerCount, totalMinutes: p.totalMinutes });
        }

        // 3. Verify top collaborative & server-popular candidates against live Emby library + UserData
        const topCollabIds = [...collabMap.values()]
            .sort((a, b) => b.collabScore - a.collabScore)
            .slice(0, 36)
            .map(c => c.id);

        const extraPopularIds = [...popularMap.keys()]
            .filter(id => !collabMap.has(id))
            .slice(0, 24);

        const candidateIds = [...new Set([...topCollabIds, ...extraPopularIds])];
        const fetchedMap = new Map<string, EmbyItem>();

        if (candidateIds.length > 0) {
            const items = await emby.getItemsWithUserData(userId, candidateIds).catch(() => []);
            for (const item of items) {
                if (isStrictlyUnwatched(item, watchedIds, watchedNames, true)) {
                    fetchedMap.set(item.Id, item);
                }
            }
        }

        // 4. Content-based supplement from Emby library if fewer than 8 verified candidates
        if (fetchedMap.size < 8) {
            const topGenreNames = stats.topGenres.slice(0, 2).map(g => g.name);
            const libraryFallback = await emby
                .getUnplayedLibraryItems(userId, {
                    genres: topGenreNames.length ? topGenreNames : undefined,
                    minCommunityRating: 7.2,
                    limit: 28,
                    sortBy: 'CommunityRating,Random'
                })
                .catch(() => []);

            for (const item of libraryFallback) {
                if (fetchedMap.has(item.Id)) continue;
                if (isStrictlyUnwatched(item, watchedIds, watchedNames, false)) {
                    fetchedMap.set(item.Id, item);
                }
            }
        }

        if (fetchedMap.size === 0) return [];

        // 5. Score every verified candidate across collaborative, cast/director, genre, and quality signals
        const genreWeights = new Map<string, number>();
        for (const g of stats.topGenres.slice(0, 5)) {
            genreWeights.set(g.name.toLowerCase(), Math.max(0.05, g.percentage / 100));
        }
        const topActorMap = new Map<string, number>();
        stats.topActors.slice(0, 14).forEach((a, idx) => {
            topActorMap.set(a.name.toLowerCase(), Math.max(0.3, 1 - idx * 0.06));
        });
        const topDirectorMap = new Map<string, number>();
        stats.topDirectors.slice(0, 10).forEach((d, idx) => {
            topDirectorMap.set(d.name.toLowerCase(), Math.max(0.4, 1 - idx * 0.07));
        });

        const scored: ScoredCandidate[] = [];

        for (const item of fetchedMap.values()) {
            const type: 'movie' | 'show' = item.Type === 'Series' ? 'show' : 'movie';
            const genres = item.Genres?.length ? normalizeGenres(item.Genres) : [];
            const collab = collabMap.get(item.Id);
            const pop = popularMap.get(item.Id);

            // Genre affinity
            let genreScore = 0;
            let bestGenre: string | null = null;
            let bestGenreWeight = 0;
            for (const g of genres) {
                const w = genreWeights.get(g.toLowerCase()) || 0;
                genreScore += w;
                if (w > bestGenreWeight) {
                    bestGenreWeight = w;
                    bestGenre = g;
                }
            }

            // Cast & Director affinity
            let matchedDirector: string | null = null;
            let directorWeight = 0;
            let matchedActor: string | null = null;
            let actorWeight = 0;
            for (const person of item.People || []) {
                const key = person.Name?.toLowerCase();
                if (!key) continue;
                if (person.Type === 'Director') {
                    const w = topDirectorMap.get(key) || 0;
                    if (w > directorWeight) {
                        directorWeight = w;
                        matchedDirector = person.Name;
                    }
                } else if (person.Type === 'Actor') {
                    const w = topActorMap.get(key) || 0;
                    if (w > actorWeight) {
                        actorWeight = w;
                        matchedActor = person.Name;
                    }
                }
            }

            // Collaborative + popularity scores
            const collabPts = collab ? Math.min(55, collab.collabScore * 45) : 0;
            const twinPts = collab && collab.twinMinutes >= 45 ? Math.min(18, 9 + Math.sqrt(collab.twinMinutes / 60) * 4.5) : 0;
            const popPts = pop ? Math.min(20, pop.viewerCount * 3.5) : 0;
            const personPts = directorWeight * 24 + actorWeight * 18;
            const genrePts = Math.min(18, genreScore * 28);

            // Community rating sweet spot (7.0..9.4)
            const rating = item.CommunityRating && item.CommunityRating > 0 && item.CommunityRating <= 10
                ? Math.round(item.CommunityRating * 10) / 10
                : undefined;
            const ratingPts = rating
                ? rating >= 9.6 && !collab && !pop
                    ? 0
                    : Math.max(0, Math.min(14, (Math.min(rating, 9.2) - 6.0) * 4.2))
                : 4;

            // Gentle format preference alignment
            const prefersMovies = stats.movieToTvRatio > 1.3;
            const prefersShows = stats.movieToTvRatio < 0.4;
            const formatPts = (prefersMovies && type === 'movie') || (prefersShows && type === 'show') ? 4 : 0;

            const totalScore = collabPts + twinPts + popPts + personPts + genrePts + ratingPts + formatPts;

            // Collect all truthful, specific 1-line reasons for this candidate (best first)
            const reasons: CandidateReason[] = [];

            if (collab && collab.twinMinutes >= 45 && collab.twinName) {
                const hrs = Math.round(collab.twinMinutes / 60);
                reasons.push({
                    tag: 'Twin pick',
                    text:
                        type === 'show' && hrs >= 2
                            ? `Your twin ${collab.twinName} spent ${hrs}h on this`
                            : `A favorite of your twin ${collab.twinName}`,
                    key: 'twin'
                });
            }
            if (matchedDirector) {
                reasons.push({
                    tag: 'Director match',
                    text: `Directed by ${matchedDirector}`,
                    key: `director:${matchedDirector.toLowerCase()}`
                });
            }
            if (matchedActor) {
                reasons.push({
                    tag: 'Cast match',
                    text: `Stars ${matchedActor}`,
                    key: `actor:${matchedActor.toLowerCase()}`
                });
            }
            if (collab && collab.similarCount >= 2) {
                reasons.push({
                    tag: 'Taste match',
                    text: `Loved by ${collab.similarCount} viewers with your taste`,
                    key: 'taste'
                });
            } else if (collab && collab.topSimilarName && collab.topSimilarName !== collab.twinName && collab.topSimilarScore >= 0.08) {
                reasons.push({
                    tag: 'Taste match',
                    text: `Hit with ${collab.topSimilarName} (${Math.round(collab.topSimilarScore * 100)}% match)`,
                    key: 'taste'
                });
            }
            if (pop && pop.viewerCount >= 2) {
                reasons.push({
                    tag: 'Server hit',
                    text: bestGenre
                        ? `Watched by ${pop.viewerCount} on ${serverName} · ${bestGenre}`
                        : `Watched by ${pop.viewerCount} viewers on ${serverName}`,
                    key: 'server'
                });
            }
            if (bestGenre && rating && rating >= 7.2) {
                reasons.push({
                    tag: bestGenre,
                    text: `${rating.toFixed(1)}★ ${bestGenre.toLowerCase()} sitting in your library`,
                    key: `genre:${bestGenre.toLowerCase()}`
                });
            } else if (rating && rating >= 7.2) {
                reasons.push({
                    tag: 'Top rated',
                    text: `${rating.toFixed(1)}★ rated pick on ${serverName}`,
                    key: 'rated'
                });
            }
            if (reasons.length === 0) {
                reasons.push({
                    tag: bestGenre || 'On your server',
                    text: bestGenre ? `Top ${bestGenre.toLowerCase()} pick on ${serverName}` : `Waiting on ${serverName}`,
                    key: `generic:${bestGenre || 'any'}`
                });
            }

            scored.push({
                item,
                type,
                genres: genres.slice(0, 2),
                score: totalScore,
                reasons
            });
        }

        scored.sort((a, b) => b.score - a.score);

        // 6. Pick top `count` with diversity across movie/show, primary genres, and reason tags
        const picked: { cand: ScoredCandidate; chosenReason: CandidateReason }[] = [];
        const pool = [...scored];

        while (picked.length < count && pool.length > 0) {
            let bestIdx = 0;
            let bestAdjusted = -Infinity;
            let bestReason: CandidateReason = pool[0].reasons[0];
            const usedTags = new Set(picked.map(p => p.chosenReason.tag));

            for (let i = 0; i < Math.min(pool.length, 20); i++) {
                const cand = pool[i];
                let adj = cand.score;

                // Prefer a fresh truthful reason tag when this item has multiple valid signals
                const freshReason = cand.reasons.find(r => !usedTags.has(r.tag));
                const chosenReason = freshReason ?? cand.reasons[0];

                // Gently encourage variety in reason tags (avoid 3 identical "Twin pick" rows)
                if (!freshReason) adj *= 0.72;

                // Encourage a mix of series & movies when we already have 2 of the same type
                const sameTypeCount = picked.filter(p => p.cand.type === cand.type).length;
                if (sameTypeCount >= 2) adj *= 0.62;

                // Gentle nudge for distinct primary genres
                const primaryG = cand.genres[0];
                if (primaryG && picked.filter(p => p.cand.genres[0] === primaryG).length >= 2) {
                    adj *= 0.85;
                }

                if (adj > bestAdjusted) {
                    bestAdjusted = adj;
                    bestIdx = i;
                    bestReason = chosenReason;
                }
            }

            picked.push({ cand: pool.splice(bestIdx, 1)[0], chosenReason: bestReason });
        }

        // 7. Hydrate final 3 with disk-cached TMDB fallback poster, backdrop, and optional public Emby deep-link
        const publicBaseUrl = getPublicEmbyUrl();
        const serverId = serverInfo.id;

        const results = await Promise.all(
            picked.map(async ({ cand: { item, type, genres }, chosenReason }): Promise<BlindSpotItem> => {
                const tmdbUrl = await tmdb
                    .findPosterUrl(item.Name, type === 'show' ? 'tv' : 'movie')
                    .catch(() => null);

                const embyUrl =
                    publicBaseUrl && serverId
                        ? `${publicBaseUrl}/web/index.html#!/item?id=${encodeURIComponent(item.Id)}&serverId=${encodeURIComponent(serverId)}`
                        : undefined;

                return {
                    id: item.Id,
                    name: item.Name,
                    type,
                    imageUrl: emby.getImageUrl(item.Id, 'Primary', 400),
                    tmdbImageUrl: tmdbUrl || undefined,
                    backdropUrl: backdropFor(item),
                    year: item.ProductionYear || undefined,
                    rating: item.CommunityRating ? Math.round(item.CommunityRating * 10) / 10 : undefined,
                    genres,
                    reason: chosenReason.text,
                    reasonTag: chosenReason.tag,
                    embyUrl
                };
            })
        );

        return results;
    } catch (e) {
        console.warn('Failed to compute watchlist blind spots:', e);
        return [];
    }
}
