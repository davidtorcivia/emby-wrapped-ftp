import type { RequestHandler } from './$types';
import { emby } from '$lib/server/emby';
import { aggregateUserStats } from '$lib/server/stats';
import { getProfile, getServerName } from '$lib/server/serverStats';
import { renderUserOgPng } from '$lib/server/og';
import { renderAvatarSvg } from '$lib/server/avatarSvg';
import { WRAPPED_YEAR } from '$lib/config';
import { getDefaultTimeZone, normalizeTimeZone } from '$lib/server/timezone';
import { env } from '$env/dynamic/private';

export const GET: RequestHandler = async ({ params, url }) => {
    const { userId } = params;
    if (!userId || !/^[0-9a-zA-Z_-]+$/.test(userId)) {
        return new Response('Invalid user ID', { status: 400 });
    }

    try {
        const users = await emby.getUsers();
        const user = users.find(u => u.Id === userId);
        if (!user) {
            return new Response('User not found', { status: 404 });
        }

        const tz = normalizeTimeZone(url.searchParams.get('tz')) || getDefaultTimeZone(env.DEFAULT_TIMEZONE || env.SERVER_TIMEZONE);
        const [stats, serverName, profile] = await Promise.all([
            aggregateUserStats(userId, user.Name, WRAPPED_YEAR, tz),
            getServerName(),
            getProfile(userId).catch(() => null)
        ]);

        const rawUserImageUrl = user.PrimaryImageTag ? emby.getUserImageUrl(userId, 256) : null;
        const fallbackAvatarSvg = renderAvatarSvg({
            name: user.Name,
            seed: user.Id,
            trait: profile?.personality?.trait,
            genre: stats.primaryGenre
        });

        const png = await renderUserOgPng({
            stats,
            serverName,
            profile,
            rawUserImageUrl,
            fallbackAvatarSvg
        });

        return new Response(new Uint8Array(png), {
            status: 200,
            headers: {
                'Content-Type': 'image/png',
                'Cache-Control': 'public, max-age=3600',
                'Access-Control-Allow-Origin': '*'
            }
        });
    } catch (e) {
        console.error('Failed to render user OG image:', e);
        return new Response('Failed to generate preview', { status: 500 });
    }
};
