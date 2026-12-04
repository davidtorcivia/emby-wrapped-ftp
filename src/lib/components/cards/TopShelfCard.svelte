<script lang="ts">
	import { onMount } from "svelte";
	import ShareButton from "../ui/ShareButton.svelte";
	import { UNICODE } from "$lib/utils/format";
	import type { TopItem, UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	let visible = false;
	let phase = 0;
	let imageErrors = new Set<string>();

	onMount(() => {
		setTimeout(() => {
			visible = true;
			[0, 400, 800, 1200, 1600, 2000].forEach((delay, index) => {
				setTimeout(() => (phase = index + 1), delay);
			});
		}, 100);
	});

	$: shows = stats.topShows.slice(0, 5);
	$: movies = stats.topMovies.slice(0, 5);

	function proxied(item: TopItem): string {
		return `/api/proxy-image?url=${encodeURIComponent(item.tmdbImageUrl || item.imageUrl)}`;
	}

	function markError(id: string) {
		imageErrors = new Set([...imageErrors, id]);
	}

	function fallbackGradient(name: string): string {
		let hash = 0;
		for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
		return `linear-gradient(135deg, hsl(${Math.abs(hash % 360)}, 78%, 31%), hsl(${Math.abs((hash + 55) % 360)}, 72%, 20%))`;
	}
</script>

<div class="card-base shelf-card" class:visible id="shelf-card">
	<div class="share-container">
		<ShareButton targetId="shelf-card" fileName="emby-wrapped-top-shelf.png" />
	</div>

	<div class="content">
		<div class="kicker" class:show={phase >= 1}>
			<span>{UNICODE.diamond}</span>
			<span>the shortlist</span>
			<span>{UNICODE.diamond}</span>
		</div>

		<h2 class="title font-display" class:show={phase >= 1}>Your top shelf</h2>
		<p class="subtitle" class:show={phase >= 1}>Ranked by minutes, not memory.</p>

		<div class="shelf-grid">
			<section class="shelf-column shows" class:show={phase >= 2}>
				<header>
					<span class="column-marker"></span>
					<div>
						<h3>Series</h3>
						<p>{stats.uniqueShows} series</p>
					</div>
				</header>
				<div class="rows">
					{#each shows as item, index}
						<article class="shelf-row" class:show={phase >= 2 + index * 0.2} style="transition-delay:{index * 75}ms">
							<span class="rank font-mono">{String(index + 1).padStart(2, "0")}</span>
							<div class="thumb">
								{#if !imageErrors.has(item.id)}
									<img src={proxied(item)} alt="" loading="lazy" on:error={() => markError(item.id)} />
								{:else}
									<div class="thumb-fallback" style="background:{fallbackGradient(item.name)}">{item.name.charAt(0)}</div>
								{/if}
							</div>
							<div class="row-copy">
								<strong>{item.name}</strong>
								<span>{item.episodes || item.count} episodes · {Math.round(item.minutes / 60)}h</span>
							</div>
							<div class="time-orb">{Math.round(item.minutes / 60)}h</div>
						</article>
					{/each}
				</div>
			</section>

			<section class="shelf-column movies" class:show={phase >= 3}>
				<header>
					<span class="column-marker"></span>
					<div>
						<h3>Films</h3>
						<p>{stats.uniqueMovies} films</p>
					</div>
				</header>
				<div class="rows">
					{#each movies as item, index}
						<article class="shelf-row" class:show={phase >= 3 + index * 0.2} style="transition-delay:{index * 75}ms">
							<span class="rank font-mono">{String(index + 1).padStart(2, "0")}</span>
							<div class="thumb">
								{#if !imageErrors.has(item.id)}
									<img src={proxied(item)} alt="" loading="lazy" on:error={() => markError(item.id)} />
								{:else}
									<div class="thumb-fallback" style="background:{fallbackGradient(item.name)}">{item.name.charAt(0)}</div>
								{/if}
							</div>
							<div class="row-copy">
								<strong>{item.name}</strong>
								<span>{item.count} play{item.count === 1 ? "" : "s"} · {Math.round(item.minutes / 60)}h</span>
							</div>
							<div class="time-orb">{Math.round(item.minutes / 60)}h</div>
						</article>
					{/each}
				</div>
			</section>
		</div>

		<div class="shelf-footer" class:show={phase >= 5}>
			<span>{stats.rewatchedItems} rewatched</span>
			<span>{stats.totalGenresExplored} genres series</span>
		</div>
	</div>
</div>

<style>
	.shelf-card {
		padding: 2rem 1.25rem;
		opacity: 0;
		transition: opacity 0.5s ease;
	}

	.shelf-card.visible { opacity: 1; }
	.share-container { position: absolute; top: 1.5rem; right: 1.5rem; z-index: 50; }
	:global(.snapshot-mode) .share-container { display: none !important; }

	.content {
		position: relative;
		z-index: 2;
		width: min(100%, 700px);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.8rem;
	}

	.kicker, .title, .subtitle, .shelf-footer {
		opacity: 0;
		transform: translateY(14px);
		transition: all 0.55s var(--ease-cinema);
	}

	.kicker.show, .title.show, .subtitle.show, .shelf-footer.show { opacity: 1; transform: translateY(0); }

	.kicker {
		display: flex;
		gap: 0.7rem;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.68rem;
		letter-spacing: 0.22em;
		text-transform: uppercase;
		color: var(--accent-primary);
	}

	.title { margin: 0; font-size: clamp(1.7rem, 7vw, 3.2rem); line-height: 0.96; text-align: center; }
	.subtitle { margin: -0.2rem 0 0.35rem; font-size: 0.82rem; color: rgba(255,255,255,0.52); }

	.shelf-grid {
		width: 100%;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.85rem;
	}

	.shelf-column {
		position: relative;
		padding: 0.8rem;
		border-radius: 24px;
		background: linear-gradient(180deg, rgba(255,255,255,0.065), rgba(255,255,255,0.028));
		border: 1px solid rgba(255,255,255,0.085);
		box-shadow: inset 0 1px 0 rgba(255,255,255,0.07), 0 18px 40px rgba(0,0,0,0.24);
		opacity: 0;
		transform: translateY(22px);
		transition: all 0.65s var(--ease-cinema);
		overflow: hidden;
	}

	.shelf-column::before {
		content: "";
		position: absolute;
		inset: 0 auto 0 0;
		width: 2px;
		background: linear-gradient(180deg, transparent, var(--accent-primary), transparent);
		opacity: 0.72;
	}

	.shelf-column.movies::before { background: linear-gradient(180deg, transparent, var(--accent-rose), transparent); }
	.shelf-column.show { opacity: 1; transform: translateY(0); }

	header {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		margin-bottom: 0.72rem;
	}

	.column-marker {
		width: 8px;
		height: 34px;
		border-radius: 99px;
		background: linear-gradient(180deg, var(--accent-primary), transparent);
		box-shadow: 0 0 16px rgba(0,229,255,0.22);
	}

	.movies .column-marker { background: linear-gradient(180deg, var(--accent-rose), transparent); box-shadow: 0 0 16px rgba(255,77,141,0.22); }
	header h3 { margin: 0; font-size: 0.92rem; color: white; }
	header p { margin: 0.12rem 0 0; font-family: "JetBrains Mono", monospace; font-size: 0.56rem; color: rgba(255,255,255,0.4); text-transform: uppercase; letter-spacing: 0.1em; }

	.rows { display: flex; flex-direction: column; gap: 0.42rem; }

	.shelf-row {
		display: grid;
		grid-template-columns: 22px 38px minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.55rem;
		padding: 0.42rem;
		border-radius: 14px;
		background: rgba(255,255,255,0.032);
		border: 1px solid rgba(255,255,255,0.045);
		opacity: 0;
		transform: translateX(-10px);
		transition: all 0.45s var(--ease-cinema);
	}

	.shelf-row.show { opacity: 1; transform: translateX(0); }
	.rank { font-size: 0.62rem; color: rgba(255,255,255,0.34); }
	.thumb { width: 38px; aspect-ratio: 2/3; border-radius: 8px; overflow: hidden; box-shadow: 0 6px 16px rgba(0,0,0,0.32); }
	.thumb img, .thumb-fallback { width: 100%; height: 100%; object-fit: cover; display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,0.68); font-weight: 800; }
	.row-copy { min-width: 0; }
	.row-copy strong { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.76rem; color: white; }
	.row-copy span { display: block; margin-top: 0.12rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.58rem; color: rgba(255,255,255,0.45); }
	.time-orb { font-family: "JetBrains Mono", monospace; font-size: 0.62rem; font-weight: 700; color: white; padding: 0.28rem 0.42rem; border-radius: 999px; background: rgba(255,255,255,0.055); border: 1px solid rgba(255,255,255,0.07); }

	.shelf-footer {
		display: flex;
		justify-content: center;
		gap: 1.2rem;
		flex-wrap: wrap;
		font-family: "JetBrains Mono", monospace;
		font-size: 0.62rem;
		color: rgba(255,255,255,0.44);
	}

	@media (max-width: 560px) {
		.content { gap: 0.55rem; }
		.shelf-grid { grid-template-columns: 1fr; gap: 0.5rem; }
		.shelf-column { padding: 0.55rem; border-radius: 18px; }
		header { margin-bottom: 0.48rem; }
		header h3 { font-size: 0.78rem; }
		header p { font-size: 0.48rem; }
		.rows { gap: 0.3rem; }
		.shelf-row { grid-template-columns: 15px 28px minmax(0, 1fr); gap: 0.35rem; padding: 0.3rem; border-radius: 11px; }
		.shelf-row:nth-of-type(n+4) { display: none; }
		.rank { font-size: 0.48rem; }
		.thumb { width: 28px; border-radius: 6px; }
		.row-copy strong { font-size: 0.58rem; }
		.row-copy span { font-size: 0.46rem; }
		.time-orb { display: none; }
		.shelf-footer { font-size: 0.5rem; gap: 0.7rem; }
	}
</style>
