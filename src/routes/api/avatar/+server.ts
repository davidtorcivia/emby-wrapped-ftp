import type { RequestHandler } from './$types';
import { renderAvatarSvg } from '$lib/server/avatarSvg';

export const GET: RequestHandler = async ({ url }) => {
    const svg = renderAvatarSvg({
        name: url.searchParams.get('name') || 'Viewer',
        seed: url.searchParams.get('seed') || undefined,
        trait: url.searchParams.get('trait'),
        genre: url.searchParams.get('genre')
    });

    return new Response(svg, {
        status: 200,
        headers: {
            'Content-Type': 'image/svg+xml; charset=utf-8',
            'Cache-Control': 'public, max-age=86400, immutable',
            'Access-Control-Allow-Origin': '*'
        }
    });
};
