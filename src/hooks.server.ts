import { building } from '$app/environment';
import { getServerName, getServerStats } from '$lib/server/serverStats';

// Warm the community stats and server name so the first visitor doesn't wait for a full scan.
if (!building) {
    getServerName().catch(() => {});
    getServerStats().catch(e => console.error('Server stats warm-up failed:', e));
}
