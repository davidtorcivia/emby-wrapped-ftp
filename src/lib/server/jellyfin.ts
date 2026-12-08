import { env } from '$env/dynamic/private';
import { emby, type PlaybackActivity } from './emby';

/**
 * Plays from a Jellyfin server alongside Emby, folded into the Emby history.
 *
 * Jellyfin's Playback Reporting plugin keeps the same kind of log as Emby's. Each Jellyfin play
 * is rewritten to point at the same title in the Emby library (matched by IMDb/TMDB/TVDB id,
 * then season and episode number), so art, genres and people all come from Emby as before.
 *
 * Env: JELLYFIN_URL, JELLYFIN_API_KEY, and JELLYFIN_USER_MAP ("jellyfinName=embyName,...")
 * for people whose usernames differ; everyone else is matched by name.
 */

interface JfItem {
    Id: string;
    Name: string;
    Type: string;
    SeriesId?: string;
    SeriesName?: string;
    ParentIndexNumber?: number;
    IndexNumber?: number;
    ProductionYear?: number;
    ProviderIds?: Record<string, string>;
}

const enabled = () => !!(env.JELLYFIN_URL && env.JELLYFIN_API_KEY);

async function jf<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(env.JELLYFIN_URL!.replace(/\/$/, '') + path, {
        method: body ? 'POST' : 'GET',
        headers: {
            Authorization: `MediaBrowser Token="${env.JELLYFIN_API_KEY}"`,
            'Content-Type': 'application/json',
            Accept: 'application/json'
        },
        body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) throw new Error(`Jellyfin API error: ${res.status} ${res.statusText}`);
    return res.json();
}

/** Emby username (lowercase) → Jellyfin user id. Refreshed hourly. */
let usersAt = 0;
let usersByEmbyName: Promise<Map<string, string>> | null = null;
function jellyfinUsers(): Promise<Map<string, string>> {
    if (!usersByEmbyName || Date.now() - usersAt > 3600_000) {
        usersAt = Date.now();
        const renames = new Map(
            (env.JELLYFIN_USER_MAP || '').split(',').map(p => p.split('=').map(s => s.trim().toLowerCase())).filter(p => p.length === 2 && p[0] && p[1]) as [string, string][]
        );
        usersByEmbyName = jf<{ Id: string; Name: string }[]>('/Users').then(users => new Map(
            users.map(u => [renames.get(u.Name.toLowerCase()) ?? u.Name.toLowerCase(), u.Id])
        ));
        usersByEmbyName.catch(() => (usersByEmbyName = null));
    }
    return usersByEmbyName;
}

const providerQuery = (ids: Record<string, string> = {}) =>
    ['Imdb', 'Tmdb', 'Tvdb'].filter(k => ids[k]).map(k => `${k.toLowerCase()}.${ids[k]}`).join(',');

// ponytail: in-memory and never expires; a title added to Emby later matches after a restart.
const itemMatch = new Map<string, Promise<string | null>>();
const seriesMatch = new Map<string, Promise<Map<string, string> | null>>();

async function embyFind(type: 'Movie' | 'Series', providers: string, name: string, year?: number): Promise<string | null> {
    const params = { Recursive: 'true', IncludeItemTypes: type, Fields: 'ProductionYear' };
    if (providers) {
        const byId = await emby.fetch<{ Items: { Id: string }[] }>('/Items', { ...params, AnyProviderIdEquals: providers });
        if (byId.Items[0]) return byId.Items[0].Id;
    }
    const byName = await emby.fetch<{ Items: { Id: string; Name: string; ProductionYear?: number }[] }>('/Items', { ...params, SearchTerm: name });
    const same = byName.Items.filter(i => i.Name.toLowerCase() === name.toLowerCase());
    return (same.find(i => !year || !i.ProductionYear || i.ProductionYear === year) ?? null)?.Id ?? null;
}

/** "season.episode" → Emby episode id, for the Emby copy of a Jellyfin series. */
function episodesOf(series: JfItem): Promise<Map<string, string> | null> {
    let hit = seriesMatch.get(series.Id);
    if (!hit) {
        hit = (async () => {
            const id = await embyFind('Series', providerQuery(series.ProviderIds), series.Name);
            if (!id) return null;
            const eps = await emby.fetch<{ Items: { Id: string; ParentIndexNumber?: number; IndexNumber?: number }[] }>('/Items', {
                Recursive: 'true', ParentId: id, IncludeItemTypes: 'Episode'
            });
            return new Map(eps.Items.map(e => [`${e.ParentIndexNumber}.${e.IndexNumber}`, e.Id]));
        })();
        hit.catch(() => seriesMatch.delete(series.Id));
        seriesMatch.set(series.Id, hit);
    }
    return hit;
}

async function fetchItems(ids: string[]): Promise<Map<string, JfItem>> {
    const out = new Map<string, JfItem>();
    for (let i = 0; i < ids.length; i += 50) {
        const r = await jf<{ Items: JfItem[] }>(`/Items?Ids=${ids.slice(i, i + 50).join(',')}&Fields=ProviderIds`);
        r.Items.forEach(it => out.set(it.Id, it));
    }
    return out;
}

/** Emby ids for Jellyfin item ids; null where Emby has no copy. */
async function matchItems(ids: string[]): Promise<Map<string, string | null>> {
    const todo = ids.filter(id => !itemMatch.has(id));
    if (todo.length) {
        const items = await fetchItems(todo);
        const series = await fetchItems([...new Set([...items.values()].map(i => i.SeriesId).filter((s): s is string => !!s))]);
        for (const id of todo) {
            const item = items.get(id);
            const match = (async () => {
                if (!item) return null;
                if (item.Type === 'Movie') return embyFind('Movie', providerQuery(item.ProviderIds), item.Name, item.ProductionYear);
                const show = item.Type === 'Episode' && item.SeriesId ? series.get(item.SeriesId) : undefined;
                if (!show) return null;
                return (await episodesOf(show))?.get(`${item.ParentIndexNumber}.${item.IndexNumber}`) ?? null;
            })();
            match.catch(() => itemMatch.delete(id));
            itemMatch.set(id, match);
        }
    }
    return new Map(await Promise.all(ids.map(async id => [id, await itemMatch.get(id)!.catch(() => null)] as const)));
}

/** A user's Jellyfin plays, rewritten as Emby playback rows. Live TV is kept (only its time counts); titles Emby doesn't have are dropped. */
async function jellyfinActivity(user: { Id: string; Name: string }, days: number): Promise<PlaybackActivity[]> {
    const jfId = (await jellyfinUsers()).get(user.Name.toLowerCase());
    if (!jfId || !/^[0-9a-f-]+$/i.test(jfId)) return [];
    const q = await jf<{ results: string[][] }>('/user_usage_stats/submit_custom_query', {
        CustomQueryString: `select datetime(DateCreated, 'utc'), DateCreated, ItemId, ItemType, ItemName, PlayDuration from PlaybackActivity where replace(UserId, '-', '') = '${jfId.replace(/-/g, '')}' and DateCreated >= datetime('now', 'localtime', '-${Math.max(1, Math.floor(days))} days') and cast(PlayDuration as integer) > 20`,
        ReplaceUserId: false
    });
    const rows = (q.results || []).map(([utcAt, at, itemId, type, name, secs]) => ({ utcAt, at, itemId, type, name, secs }));
    const video = rows.filter(r => r.type === 'Movie' || r.type === 'Episode');
    const ids = await matchItems([...new Set(video.map(r => r.itemId))]);

    const out: PlaybackActivity[] = [];
    for (const r of rows) {
        const embyId = r.type === 'TvChannel' ? '0' : ids.get(r.itemId);
        if (!embyId || !r.at) continue;
        out.push({
            date: r.at.slice(0, 10),
            time: r.at.slice(11, 19),
            utc_timestamp: r.utcAt ? r.utcAt.trim().replace(' ', 'T') + 'Z' : undefined,
            user_id: user.Id,
            user_name: user.Name,
            item_id: Number(embyId),
            item_name: r.name,
            item_type: r.type,
            duration: String(Math.max(0, parseInt(r.secs || '0', 10) || 0))
        });
    }
    return out;
}

/** Emby history plus the same person's Jellyfin history. Emby alone if Jellyfin is off or fails. */
export async function getPlaybackActivity(user: { Id: string; Name: string }, days = 400): Promise<PlaybackActivity[]> {
    const rows = await emby.getUserPlaybackActivity(user.Id, days, user.Name);
    if (!enabled()) return rows;
    try {
        return [...rows, ...(await jellyfinActivity(user, days))];
    } catch (e) {
        console.warn('Jellyfin history unavailable:', e);
        return rows;
    }
}
