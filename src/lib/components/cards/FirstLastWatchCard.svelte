<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import { formatDate, plural } from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;
	export let index = 0;

	type Watch = NonNullable<UserStats["firstWatch"]>;
	const title = (w: Watch | null) => w?.name.split(" - ")[0] || w?.name || "Unknown";

	$: tickets = [
		{ role: "First play", watch: stats.firstWatch },
		{ role: "Last play", watch: stats.lastWatch },
	];
</script>

<Scene id="journey-card" {index} title="First and last" bg="var(--paper)" ink="var(--carbon-rgb)" accent="var(--cobalt)">
	{#each tickets as ticket, i}
		<article class="ticket fx-up" class:last={i === 1} style="--d:{250 + i * 550}ms">
			<div class="stub">
				<span class="label">{ticket.role}</span>
				<span class="label date">{ticket.watch ? formatDate(ticket.watch.date) : ""}</span>
			</div>
			<div class="body">
				<h3 class="font-headline name" class:long={title(ticket.watch).length > 24}>{title(ticket.watch)}</h3>
				<span class="label kind">{ticket.watch?.type.toLowerCase() ?? ""}</span>
			</div>
		</article>
		{#if i === 0 && stats.totalPlays > 2}
			<p class="between font-serif fx-fade" style="--d:600ms">
				{(stats.totalPlays - 2).toLocaleString()} {plural(stats.totalPlays - 2, "play")} in between
			</p>
		{/if}
	{/each}

	<div class="totals fx-fade" style="--d:1200ms">
		<div>
			<strong class="font-headline">{stats.activeDays}</strong>
			<span class="label">active {plural(stats.activeDays, "day")}</span>
		</div>
		<div>
			<strong class="font-headline">{stats.longestStreak}</strong>
			<span class="label">day streak</span>
		</div>
	</div>
</Scene>

<style>
	/* Cinema ticket: perforated stub on the left, title on the right. */
	.ticket {
		display: grid;
		grid-template-columns: 6.5rem 1fr;
		background: var(--ink);
		color: var(--bg);
		border-radius: 6px;
		overflow: hidden;
		position: relative;
	}

	.ticket.last { background: var(--accent); color: var(--paper); }

	.stub {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 1rem;
		padding: 1rem 0.9rem;
		border-right: 2px dashed currentColor;
		opacity: 0.85;
	}

	.date { letter-spacing: 0.06em; text-transform: none; font-size: 0.6875rem; }

	.body {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.8rem;
		padding: 1rem 1.1rem;
		min-width: 0;
	}

	.name {
		margin: 0;
		font-size: clamp(1.8rem, 8vw, 2.8rem);
		line-height: 0.92;
		overflow-wrap: anywhere;
	}

	.name.long { font-size: clamp(1.3rem, 5.5vw, 1.9rem); line-height: 1.02; }

	.kind { opacity: 0.75; }

	.between {
		margin: 0;
		text-align: center;
		font-size: 1.35rem;
		color: var(--muted);
	}

	.totals {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		padding-top: 1rem;
		border-top: 1.5px solid var(--line);
	}

	.totals div { display: flex; flex-direction: column; gap: 0.3rem; }

	.totals strong { font-size: clamp(2.4rem, 11vw, 3.4rem); line-height: 0.85; }

	.totals .label { color: var(--muted); }
</style>
