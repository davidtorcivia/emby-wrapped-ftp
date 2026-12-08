<script lang="ts">
	import AnimatedNumber from "../ui/AnimatedNumber.svelte";
	import Scene from "$lib/components/ui/Scene.svelte";
	import Backdrop from "$lib/components/ui/Backdrop.svelte";
	import { proxied } from "$lib/utils/images";
	import { formatDate, plural } from "$lib/utils/format";
	import type { UserStats } from "$lib/server/stats";

	export let stats: UserStats;

	type Watch = NonNullable<UserStats["firstWatch"]>;
	const title = (w: Watch | null) => w?.name.split(" - ")[0] || w?.name || "Unknown";

	$: tickets = [
		{ role: "First play", watch: stats.firstWatch },
		{ role: "Last play", watch: stats.lastWatch },
	];
	let failed = new Set<number>();

	/** Set by the story so no backdrop repeats: a URL, or null for none. Omitted: the card's own pick. */
	export let backdrop: string | null | undefined = undefined;
	$: art = backdrop === undefined ? stats.lastWatch?.backdropUrl ?? stats.firstWatch?.backdropUrl : backdrop ?? undefined;
</script>

<Scene id="journey-card" title="First and last" bg="var(--paper)" ink="var(--carbon-rgb)" accent="var(--cobalt)">
	<Backdrop slot="backdrop" src={art} height="50%" />

	{#each tickets as ticket, i}
		<article class="ticket fx-up" class:last={i === 1} style="--d:{250 + i * 550}ms">
			<div class="stub">
				{#if ticket.watch?.imageUrl && !failed.has(i)}
					<img src={proxied(ticket.watch.imageUrl)} alt="" decoding="async" on:error={() => (failed = new Set([...failed, i]))} />
				{/if}
			</div>
			<div class="body">
				<span class="label">{ticket.role}</span>
				<h3 class="font-headline name" class:long={title(ticket.watch).length > 24}>{title(ticket.watch)}</h3>
				<span class="label date">{ticket.watch ? formatDate(ticket.watch.date) : ""}</span>
			</div>
		</article>
		{#if i === 0 && stats.totalPlays > 2}
			<p class="between font-sub fx-fade" style="--d:600ms">
				{(stats.totalPlays - 2).toLocaleString()} {plural(stats.totalPlays - 2, "play")} in between
			</p>
		{/if}
	{/each}

	<div class="totals fx-fade" style="--d:1200ms">
		<div>
			<strong class="font-headline"><AnimatedNumber value={stats.activeDays} duration={1400} /></strong>
			<span class="label">active {plural(stats.activeDays, "day")}</span>
		</div>
		<div>
			<strong class="font-headline"><AnimatedNumber value={stats.longestStreak} duration={1400} /></strong>
			<span class="label">day streak</span>
		</div>
	</div>
</Scene>

<style>
	/* Cinema ticket: perforated stub on the left, title on the right. */
	.ticket {
		display: grid;
		grid-template-columns: 5.2rem 1fr;
		background: var(--ink);
		color: var(--bg);
		border-radius: 6px;
		overflow: hidden;
		position: relative;
	}

	.ticket.last { background: var(--accent); color: var(--paper); }

	/* The poster is the stub; the perforation runs down its edge. */
	.stub {
		position: relative;
		min-height: 7.4rem;
		border-right: 3px dashed var(--bg);
		background: rgb(var(--ink-rgb) / 0.2);
	}

	.stub img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.date { letter-spacing: 0.06em; text-transform: none; font-size: 0.6875rem; }

	.body {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.4rem;
		padding: 0.9rem 1.1rem;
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
