/**
 * Build a same-origin URL for a dynamically generated, user-unique cinema avatar SVG.
 * Safe for <img> tags and html2canvas exports (same-origin, zero CORS taint).
 */
export function generatedAvatarUrl(opts: {
    userId?: string;
    name: string;
    trait?: string | null;
    genre?: string | null;
}): string {
    const params = new URLSearchParams();
    params.set('name', opts.name || 'Viewer');
    if (opts.userId) params.set('seed', opts.userId);
    if (opts.trait) params.set('trait', opts.trait);
    if (opts.genre) params.set('genre', opts.genre);
    return `/api/avatar?${params.toString()}`;
}
