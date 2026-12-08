import type { RequestHandler } from './$types';
import { getServerName, getServerStats } from '$lib/server/serverStats';
import { renderServerOgPng } from '$lib/server/og';

export const GET: RequestHandler = async () => {
    try {
        const [serverName, serverStats] = await Promise.all([
            getServerName(),
            getServerStats().catch(() => null)
        ]);
        const png = await renderServerOgPng(serverName, serverStats);
        return new Response(new Uint8Array(png), {
            status: 200,
            headers: {
                'Content-Type': 'image/png',
                'Cache-Control': 'public, max-age=3600',
                'Access-Control-Allow-Origin': '*'
            }
        });
    } catch (e) {
        console.error('Failed to render server OG image:', e);
        return new Response('Failed to generate preview', { status: 500 });
    }
};
