import { env } from '$env/dynamic/private';
import { existsSync, mkdirSync, readFileSync } from 'fs';
import { writeFile } from 'fs/promises';
import { dirname } from 'path';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

const CACHE_FILE = process.env.NODE_ENV === 'production' ? '/tmp/tmdb-cache.json' : '.cache/tmdb-cache.json';
const HIT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days for found posters
const MISS_TTL_MS = 6 * 60 * 60 * 1000;     // 6 hours for misses

interface TMDBSearchResult {
    id: number;
    name?: string;
    title?: string;
    poster_path: string | null;
    backdrop_path: string | null;
}

interface TMDBSearchResponse {
    results: TMDBSearchResult[];
}

interface CacheEntry {
    url: string | null;
    at: number;
}

const posterCache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<string | null>>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

// Hydrate cache from disk once at startup (best-effort)
try {
    if (existsSync(CACHE_FILE)) {
        const parsed = JSON.parse(readFileSync(CACHE_FILE, 'utf-8')) as Record<string, CacheEntry>;
        const now = Date.now();
        for (const [k, v] of Object.entries(parsed)) {
            if (!v || typeof v.at !== 'number') continue;
            const ttl = v.url ? HIT_TTL_MS : MISS_TTL_MS;
            if (now - v.at < ttl) posterCache.set(k, v);
        }
    }
} catch {
    // Ignore corrupt or missing cache file
}

function scheduleFlush(): void {
    if (flushTimer) return;
    flushTimer = setTimeout(() => {
        flushTimer = null;
        try {
            const dir = dirname(CACHE_FILE);
            if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
            const obj = Object.fromEntries(posterCache.entries());
            writeFile(CACHE_FILE, JSON.stringify(obj)).catch(() => {});
        } catch {
            // Read-only or unavailable path; keep in-memory cache working
        }
    }, 500);
}

class TMDBClient {
    private get apiKey(): string {
        return env.TMDB_API_KEY || '';
    }

    private get isConfigured(): boolean {
        return !!this.apiKey;
    }

    async searchTV(query: string): Promise<TMDBSearchResult | null> {
        if (!this.isConfigured) {
            return null;
        }

        try {
            const url = new URL(`${TMDB_BASE_URL}/search/tv`);
            url.searchParams.set('api_key', this.apiKey);
            url.searchParams.set('query', query);
            url.searchParams.set('page', '1');

            const response = await fetch(url.toString());
            if (!response.ok) {
                console.warn(`TMDB search failed for "${query}": ${response.status}`);
                return null;
            }

            const data: TMDBSearchResponse = await response.json();
            return data.results[0] || null;
        } catch (e) {
            console.warn('TMDB TV search failed:', e);
            return null;
        }
    }

    async searchMovie(query: string): Promise<TMDBSearchResult | null> {
        if (!this.isConfigured) return null;

        try {
            const url = new URL(`${TMDB_BASE_URL}/search/movie`);
            url.searchParams.set('api_key', this.apiKey);
            url.searchParams.set('query', query);
            url.searchParams.set('page', '1');

            const response = await fetch(url.toString());
            if (!response.ok) return null;

            const data: TMDBSearchResponse = await response.json();
            return data.results[0] || null;
        } catch (e) {
            console.warn('TMDB movie search failed:', e);
            return null;
        }
    }

    getPosterUrl(result: TMDBSearchResult, size: 'w185' | 'w342' | 'w500' | 'w780' | 'original' = 'w342'): string | null {
        if (!result.poster_path) return null;
        return `${TMDB_IMAGE_BASE}/${size}${result.poster_path}`;
    }

    getBackdropUrl(result: TMDBSearchResult, size: 'w300' | 'w780' | 'w1280' | 'original' = 'w780'): string | null {
        if (!result.backdrop_path) return null;
        return `${TMDB_IMAGE_BASE}/${size}${result.backdrop_path}`;
    }

    /**
     * Search for content and get poster URL with in-memory + persistent disk caching
     * and in-flight request coalescing.
     */
    async findPosterUrl(name: string, type: 'tv' | 'movie'): Promise<string | null> {
        if (!this.isConfigured || !name.trim()) return null;

        const key = `${type}:${name.trim().toLowerCase()}`;
        const cached = posterCache.get(key);
        if (cached) {
            const ttl = cached.url ? HIT_TTL_MS : MISS_TTL_MS;
            if (Date.now() - cached.at < ttl) return cached.url;
            posterCache.delete(key);
        }

        let job = inFlight.get(key);
        if (!job) {
            job = (async () => {
                const result = type === 'tv'
                    ? await this.searchTV(name)
                    : await this.searchMovie(name);
                const url = result ? this.getPosterUrl(result) : null;
                posterCache.set(key, { url, at: Date.now() });
                scheduleFlush();
                return url;
            })().finally(() => {
                inFlight.delete(key);
            });
            inFlight.set(key, job);
        }

        return job;
    }
}

export const tmdb = new TMDBClient();

/**
 * Get the best available image URL with TMDB fallback
 */
export async function getBestImageUrl(
    embyImageUrl: string,
    name: string,
    type: 'show' | 'movie'
): Promise<string> {
    try {
        const response = await fetch(embyImageUrl, { method: 'HEAD' });
        if (response.ok && response.headers.get('content-type')?.startsWith('image/')) {
            return embyImageUrl;
        }
    } catch {
        // Emby image failed, try TMDB
    }

    const tmdbUrl = await tmdb.findPosterUrl(name, type === 'show' ? 'tv' : 'movie');
    return tmdbUrl || embyImageUrl;
}
