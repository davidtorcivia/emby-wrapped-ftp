import type { TopItem } from '$lib/server/stats';

/** Same-origin URL for an artwork URL, so it can load anywhere and be sampled or exported. */
export function proxied(url: string | undefined | null): string {
    return url ? `/api/proxy-image?url=${encodeURIComponent(url)}` : '';
}

/** Best poster for a top item: TMDB art when found, else Emby's. */
export function posterUrl(item: Pick<TopItem, 'imageUrl' | 'tmdbImageUrl'>): string {
    return proxied(item.tmdbImageUrl || item.imageUrl);
}
