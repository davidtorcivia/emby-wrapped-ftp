import { env } from '$env/dynamic/private';

export interface EmbyUser {
    Id: string;
    Name: string;
    ServerId: string;
    HasPassword: boolean;
    HasConfiguredPassword: boolean;
    HasConfiguredEasyPassword: boolean;
    EnableAutoLogin: boolean;
    LastLoginDate?: string;
    LastActivityDate?: string;
    Policy?: {
        IsAdministrator: boolean;
        IsHidden: boolean;
        IsDisabled: boolean;
    };
    PrimaryImageTag?: string;
}

export interface PlaybackActivity {
    date: string;
    time: string;
    /** Exact ISO-8601 UTC instant (e.g. "2026-01-02T02:01:32Z"), converted by the media server's DB with historical DST. */
    utc_timestamp?: string;
    user_id: string;
    item_name: string;
    item_id: number;
    item_type: string;
    duration: string;  // seconds as string (net play time, excluding pause)
    remote_address?: string;
    user_name: string;
    user_has_image?: boolean;
}

export interface EmbyItem {
    Id: string;
    Name: string;
    Type: string;
    SeriesName?: string;
    SeasonName?: string;
    IndexNumber?: number;
    ParentIndexNumber?: number;
    ProductionYear?: number;
    PremiereDate?: string;
    Genres?: string[];
    Studios?: { Name: string }[];
    People?: { Name: string; Type: string; Role?: string; Id?: string; PrimaryImageTag?: string }[];
    CommunityRating?: number;
    OfficialRating?: string;
    RunTimeTicks?: number;
    Overview?: string;
    RecursiveItemCount?: number;
    UserData?: {
        Played?: boolean;
        PlayCount?: number;
        PlaybackPositionTicks?: number;
        UnplayedItemCount?: number;
        PlayedPercentage?: number;
        IsFavorite?: boolean;
    };
    ImageTags?: {
        Primary?: string;
        Backdrop?: string;
    };
    BackdropImageTags?: string[];
    ParentBackdropItemId?: string;
    ParentBackdropImageTags?: string[];
    SeriesId?: string;
    SeriesPrimaryImageTag?: string;
}

class EmbyClient {
    private get baseUrl(): string {
        const configured =
            env.EMBY_URL || env.EMBY_SERVER_URL; // EMBY_SERVER_URL kept for backwards compatibility

        if (!configured) {
            throw new Error('Missing required environment variable: EMBY_URL (or legacy EMBY_SERVER_URL)');
        }

        return configured.replace(/\/$/, '');
    }

    private get apiKey(): string {
        return env.EMBY_API_KEY || '';
    }

    async fetch<T>(endpoint: string, params: Record<string, string> = {}): Promise<T> {
        const url = new URL(`${this.baseUrl}${endpoint}`);
        url.searchParams.set('api_key', this.apiKey);

        for (const [key, value] of Object.entries(params)) {
            url.searchParams.set(key, value);
        }

        const response = await fetch(url.toString(), {
            headers: {
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`Emby API error: ${response.status} ${response.statusText}`);
        }

        return response.json();
    }

    private serverInfoCache: { id: string; name: string } | null = null;

    /** Basic public server identity (id + display name) from /System/Info/Public. */
    async getServerInfo(): Promise<{ id: string; name: string }> {
        if (this.serverInfoCache) return this.serverInfoCache;
        const info = await this.fetch<{ Id?: string; ServerName?: string }>('/System/Info/Public');
        this.serverInfoCache = {
            id: info.Id || '',
            name: info.ServerName || ''
        };
        return this.serverInfoCache;
    }

    /** The server's own display name, as set in Emby's dashboard. */
    async getServerName(): Promise<string> {
        const info = await this.getServerInfo();
        return info.name;
    }

    /**
     * Get all users from the Emby server
     */
    async getUsers(): Promise<EmbyUser[]> {
        return this.fetch<EmbyUser[]>('/Users');
    }

    /**
     * Find a user by username (case-insensitive)
     */
    async findUserByName(username: string): Promise<EmbyUser | null> {
        const users = await this.getUsers();
        return users.find(u => u.Name.toLowerCase() === username.toLowerCase()) || null;
    }

    /**
     * Get playback activity for a specific user from the Playback Reporting plugin.
     * Prefers submit_custom_query so SQLite converts DateCreated from the Emby server's
     * local timezone to exact UTC (preserving historical DST) while matching UserPlaylist's
     * net duration (PlayDuration - PauseDuration > 20). Falls back to UserPlaylist if unavailable.
     */
    async getUserPlaybackActivity(userId: string, days: number = 365, username: string = ''): Promise<PlaybackActivity[]> {
        const cleanId = userId.replace(/-/g, '');
        if (/^[0-9a-f]+$/i.test(cleanId)) {
            try {
                const url = new URL(`${this.baseUrl}/user_usage_stats/submit_custom_query`);
                url.searchParams.set('api_key', this.apiKey);
                const sql = `SELECT datetime(DateCreated, 'utc'), DateCreated, ItemId, ItemType, ItemName, (PlayDuration - COALESCE(PauseDuration, 0)) AS NetDuration FROM PlaybackActivity WHERE replace(UserId, '-', '') = '${cleanId}' AND DateCreated >= datetime('now', 'localtime', '-${Math.max(1, Math.floor(days))} days') AND (PlayDuration - COALESCE(PauseDuration, 0)) > 20 ORDER BY DateCreated DESC`;
                const res = await fetch(url.toString(), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({ CustomQueryString: sql, ReplaceUserId: false })
                });
                if (res.ok) {
                    const data = await res.json() as { results?: string[][]; message?: string };
                    if (Array.isArray(data.results) && !data.message) {
                        return data.results
                            .filter(r => r.length >= 6 && r[0] && r[1])
                            .map(([utcAt, localAt, itemId, itemType, itemName, netSec]) => ({
                                date: localAt.slice(0, 10),
                                time: localAt.slice(11, 19),
                                utc_timestamp: utcAt.trim().replace(' ', 'T') + 'Z',
                                user_id: userId,
                                user_name: username,
                                item_id: Number(itemId),
                                item_name: itemName,
                                item_type: itemType,
                                duration: String(Math.max(0, parseInt(netSec || '0', 10) || 0))
                            }));
                    }
                }
            } catch (e) {
                console.warn('Emby custom SQL playback query failed, falling back to UserPlaylist:', e);
            }
        }

        return this.fetch<PlaybackActivity[]>('/user_usage_stats/UserPlaylist', {
            user_id: userId,
            days: days.toString()
        });
    }

    /**
     * Get item details by ID
     */
    async getItem(userId: string, itemId: string): Promise<EmbyItem> {
        return this.fetch<EmbyItem>(`/Users/${userId}/Items/${itemId}`);
    }

    /**
     * Get multiple items by IDs
     */
    async getItems(userId: string, itemIds: string[]): Promise<EmbyItem[]> {
        if (itemIds.length === 0) return [];

        interface ItemsResponse {
            Items: EmbyItem[];
            TotalRecordCount: number;
        }

        const response = await this.fetch<ItemsResponse>(`/Users/${userId}/Items`, {
            Ids: itemIds.join(','),
            Fields: 'Genres,Studios,People,ProductionYear,PremiereDate,CommunityRating,OfficialRating,ImageTags,BackdropImageTags,ParentBackdropImageTags,SeriesId,SeriesPrimaryImageTag'
        });

        return response.Items;
    }

    /**
     * Get specific items with full user play state + metadata for recommendation filtering.
     */
    async getItemsWithUserData(userId: string, itemIds: string[]): Promise<EmbyItem[]> {
        if (itemIds.length === 0) return [];

        interface ItemsResponse {
            Items: EmbyItem[];
            TotalRecordCount: number;
        }

        const results: EmbyItem[] = [];
        for (let i = 0; i < itemIds.length; i += 40) {
            const chunk = itemIds.slice(i, i + 40);
            const response = await this.fetch<ItemsResponse>(`/Users/${userId}/Items`, {
                Ids: chunk.join(','),
                Fields: 'Genres,People,ProductionYear,CommunityRating,RunTimeTicks,Overview,RecursiveItemCount,ImageTags,BackdropImageTags,ParentBackdropImageTags,SeriesId,SeriesPrimaryImageTag'
            });
            if (Array.isArray(response.Items)) {
                results.push(...response.Items);
            }
        }
        return results;
    }

    /**
     * Query unplayed movies/series directly from the user's visible Emby library.
     */
    async getUnplayedLibraryItems(
        userId: string,
        opts: {
            genres?: string[];
            includeItemTypes?: string;
            limit?: number;
            sortBy?: string;
            minCommunityRating?: number;
        } = {}
    ): Promise<EmbyItem[]> {
        interface ItemsResponse {
            Items: EmbyItem[];
            TotalRecordCount: number;
        }

        const params: Record<string, string> = {
            Recursive: 'true',
            IncludeItemTypes: opts.includeItemTypes || 'Movie,Series',
            IsPlayed: 'false',
            ImageTypes: 'Primary',
            SortBy: opts.sortBy || 'CommunityRating,Random',
            SortOrder: 'Descending',
            Limit: String(opts.limit ?? 24),
            Fields: 'Genres,People,ProductionYear,CommunityRating,RunTimeTicks,Overview,RecursiveItemCount,ImageTags,BackdropImageTags,ParentBackdropImageTags'
        };
        if (opts.genres?.length) {
            params.Genres = opts.genres.join('|');
        }
        if (opts.minCommunityRating !== undefined) {
            params.MinCommunityRating = String(opts.minCommunityRating);
        }

        const response = await this.fetch<ItemsResponse>(`/Users/${userId}/Items`, params);
        return Array.isArray(response.Items) ? response.Items : [];
    }

    /**
     * Get image URL for an item
     */
    getImageUrl(itemId: string, imageType: 'Primary' | 'Backdrop' = 'Primary', maxWidth: number = 400): string {
        return `${this.baseUrl}/Items/${itemId}/Images/${imageType}?maxWidth=${maxWidth}&quality=82`;
    }

    /**
     * Get user profile image URL
     */
    getUserImageUrl(userId: string, maxWidth: number = 256): string {
        return `${this.baseUrl}/Users/${userId}/Images/Primary?maxWidth=${maxWidth}&quality=85`;
    }
}

// Export singleton instance
export const emby = new EmbyClient();
