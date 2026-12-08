import type { LayoutServerLoad } from './$types';
import { env } from '$env/dynamic/private';
import { getServerName } from '$lib/server/serverStats';

export const load: LayoutServerLoad = async ({ url }) => {
    const publicUrl = (env.PUBLIC_URL || url.origin).replace(/\/$/, '');
    return {
        analyticsScript: env.ANALYTICS_SCRIPT || '',
        serverName: await getServerName(),
        publicUrl
    };
};
