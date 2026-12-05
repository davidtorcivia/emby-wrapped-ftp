import type { PageServerLoad } from './$types';
import { getServerStats } from '$lib/server/serverStats';

// Community stats arrive with the page, so the landing's posters are there at first paint.
export const load: PageServerLoad = async () => {
    try {
        return { serverStats: await getServerStats() };
    } catch (e) {
        console.error('Server stats unavailable:', e);
        return { serverStats: null };
    }
};
