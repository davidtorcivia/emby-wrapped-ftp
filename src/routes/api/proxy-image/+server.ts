import type { RequestHandler } from './$types';
import { createHash } from 'crypto';
import { existsSync, mkdirSync } from 'fs';
import { readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import { env } from '$env/dynamic/private';
import { dev } from '$app/environment';

// Use /tmp for cache to work with read-only filesystem in Docker
const CACHE_DIR = process.env.NODE_ENV === 'production' ? '/tmp/image-cache' : '.cache/images';

// Bounded in-memory LRU cache so hot poster walls/strips serve in < 0.2ms with zero disk I/O
const MEM_CACHE_MAX_ITEMS = 250;
const MEM_CACHE_MAX_BYTES = 24 * 1024 * 1024;
interface MemEntry {
    buffer: Buffer;
    contentType: string;
}
const memCache = new Map<string, MemEntry>();
let memCacheBytes = 0;

function memGet(key: string): MemEntry | undefined {
    const hit = memCache.get(key);
    if (!hit) return undefined;
    // Refresh LRU order
    memCache.delete(key);
    memCache.set(key, hit);
    return hit;
}

function memSet(key: string, entry: MemEntry): void {
    if (entry.buffer.byteLength > 2 * 1024 * 1024) return;
    const prev = memCache.get(key);
    if (prev) {
        memCacheBytes -= prev.buffer.byteLength;
        memCache.delete(key);
    }
    memCache.set(key, entry);
    memCacheBytes += entry.buffer.byteLength;
    while (memCache.size > MEM_CACHE_MAX_ITEMS || memCacheBytes > MEM_CACHE_MAX_BYTES) {
        const oldestKey = memCache.keys().next().value;
        if (!oldestKey) break;
        const oldest = memCache.get(oldestKey);
        if (oldest) memCacheBytes -= oldest.buffer.byteLength;
        memCache.delete(oldestKey);
    }
}

// Allowed domains for image proxying (security)
const ALLOWED_DOMAINS = [
    'image.tmdb.org',
    'www.themoviedb.org'
];

function isAllowedUrl(urlString: string): boolean {
    try {
        const url = new URL(urlString);
        const hostname = url.hostname.toLowerCase();

        if (ALLOWED_DOMAINS.some(d => hostname === d || hostname.endsWith('.' + d))) {
            return true;
        }

        if (dev && hostname === 'picsum.photos') {
            return true;
        }

        const embyUrl = env.EMBY_URL || env.EMBY_SERVER_URL;
        if (embyUrl) {
            const embyHost = new URL(embyUrl).hostname.toLowerCase();
            if (hostname === embyHost) {
                return true;
            }
        }

        if (hostname === 'localhost' ||
            hostname.startsWith('192.168.') ||
            hostname.startsWith('10.') ||
            hostname.startsWith('172.16.') ||
            hostname.startsWith('172.17.') ||
            hostname.startsWith('172.18.') ||
            hostname.startsWith('172.19.') ||
            hostname.startsWith('172.2') ||
            hostname.startsWith('172.30.') ||
            hostname.startsWith('172.31.')) {
            return true;
        }

        return false;
    } catch {
        return false;
    }
}

try {
    if (!existsSync(CACHE_DIR)) {
        mkdirSync(CACHE_DIR, { recursive: true });
    }
} catch (e) {
    console.warn('Could not create image cache directory:', e);
}

function getCacheKey(url: string): string {
    return createHash('md5').update(url).digest('hex');
}

function getCachePath(key: string): string {
    return join(CACHE_DIR, key);
}

function imageResponse(buffer: Buffer, contentType: string, cacheStatus: string): Response {
    return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=31536000, immutable',
            'Access-Control-Allow-Origin': '*',
            'X-Cache': cacheStatus
        }
    });
}

// Coalesce concurrent requests for the same uncached image URL
const inFlight = new Map<string, Promise<MemEntry | null>>();

export const GET: RequestHandler = async ({ url, fetch }) => {
    const imageUrl = url.searchParams.get('url');

    if (!imageUrl) {
        return new Response('Missing url parameter', { status: 400 });
    }

    if (!isAllowedUrl(imageUrl)) {
        return new Response('Forbidden: URL not in allowed domains', { status: 403 });
    }

    const cacheKey = getCacheKey(imageUrl);

    // 1. In-memory LRU hit (sub-millisecond)
    const memHit = memGet(cacheKey);
    if (memHit) {
        return imageResponse(memHit.buffer, memHit.contentType, 'MEM-HIT');
    }

    const cachePath = getCachePath(cacheKey);
    const metaPath = cachePath + '.meta';

    // 2. Non-blocking async disk cache hit
    try {
        const [imageBuffer, metaRaw] = await Promise.all([
            readFile(cachePath),
            readFile(metaPath, 'utf-8')
        ]);
        const meta = JSON.parse(metaRaw);
        const contentType = meta.contentType || 'image/jpeg';
        memSet(cacheKey, { buffer: imageBuffer, contentType });
        return imageResponse(imageBuffer, contentType, 'HIT');
    } catch {
        // Cache miss
    }

    try {
        let fetchUrl = imageUrl;
        const embyUrl = env.EMBY_URL || env.EMBY_SERVER_URL;
        if (embyUrl) {
            const target = new URL(fetchUrl);
            const emby = new URL(embyUrl);
            const prefix = emby.pathname.replace(/\/$/, '');
            if (target.hostname.toLowerCase() === emby.hostname.toLowerCase()) {
                const pathWithoutPrefix = prefix && target.pathname.startsWith(prefix)
                    ? target.pathname.slice(prefix.length)
                    : target.pathname;
                if (!/^\/(Items|Users)\/[^/]+\/Images\//.test(pathWithoutPrefix)) {
                    return new Response('Forbidden: not an image endpoint', { status: 403 });
                }
                if (!target.searchParams.get('api_key') && env.EMBY_API_KEY) {
                    target.searchParams.set('api_key', env.EMBY_API_KEY);
                    fetchUrl = target.toString();
                }
            }
        }

        let job = inFlight.get(cacheKey);
        if (!job) {
            job = (async (): Promise<MemEntry | null> => {
                const response = await fetch(fetchUrl);
                if (!response.ok) return null;
                const contentType = response.headers.get('content-type') || 'image/jpeg';
                const buffer = Buffer.from(await response.arrayBuffer());
                const entry = { buffer, contentType };
                memSet(cacheKey, entry);
                // Write disk cache asynchronously without blocking the HTTP response
                Promise.all([
                    writeFile(cachePath, buffer),
                    writeFile(metaPath, JSON.stringify({ contentType, url: imageUrl }))
                ]).catch(() => {});
                return entry;
            })().finally(() => {
                inFlight.delete(cacheKey);
            });
            inFlight.set(cacheKey, job);
        }

        const entry = await job;
        if (!entry) {
            return new Response('Failed to fetch image', { status: 404 });
        }

        return imageResponse(entry.buffer, entry.contentType, 'MISS');
    } catch {
        return new Response('Failed to fetch image', { status: 500 });
    }
};
