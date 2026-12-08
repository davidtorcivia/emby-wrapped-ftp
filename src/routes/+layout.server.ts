import type { LayoutServerLoad } from './$types';
import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { getServerName } from '$lib/server/serverStats';

export const load: LayoutServerLoad = async ({ url }) => {
    const publicUrl = (publicEnv.PUBLIC_URL || url.origin).replace(/\/$/, '');
    return {
        analyticsScript: env.ANALYTICS_SCRIPT || '',
        serverName: await getServerName(),
        publicUrl
    };
};
