import type { LayoutServerLoad } from './$types';
import { env } from '$env/dynamic/private';
import { getServerName } from '$lib/server/serverStats';

export const load: LayoutServerLoad = async () => {
    return {
        analyticsScript: env.ANALYTICS_SCRIPT || '',
        serverName: await getServerName()
    };
};
