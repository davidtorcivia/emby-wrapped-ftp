<script lang="ts">
	import Scene from "$lib/components/ui/Scene.svelte";
	import Backdrop from "$lib/components/ui/Backdrop.svelte";
	import AnimatedNumber from "$lib/components/ui/AnimatedNumber.svelte";
	import { proxied } from "$lib/utils/images";
	import { generatedAvatarUrl } from "$lib/utils/avatar";
	import type { Twin } from "$lib/server/profiles";

	export let twin: Twin;
	export let username: string;
	export let userImageUrl: string | null;

	let userAvatarFailed = false;
	let twinAvatarFailed = false;
	$: userFallback = generatedAvatarUrl({ name: username });
	$: twinFallback = generatedAvatarUrl({ userId: twin.userId, name: twin.name, trait: twin.trait });
	$: youSrc = !userAvatarFailed && userImageUrl ? userImageUrl : userFallback;
	$: themSrc = !twinAvatarFailed && twin.imageUrl ? twin.imageUrl : twinFallback;

	/** Set by the story so no backdrop repeats: a URL, or null for none. Omitted: the card's own pick. */
	export let backdrop: string | null | undefined = undefined;
	$: art = backdrop === undefined ? twin.shared.find((s) => s.backdropUrl)?.backdropUrl : backdrop ?? undefined;
	$: posters = twin.shared.filter((s) => s.posterUrl);

	function hide(e: Event) {
		(e.currentTarget as HTMLElement).style.display = "none";
	}
</script>

<Scene id="twin-card" title="Your viewing twin" bg="var(--rose)" ink="var(--carbon-rgb)" accent="var(--carbon)">
	<svelte:fragment slot="backdrop">
		<Backdrop src={art} height="42%" />
		<!-- The two of you, orbiting each other. -->
		<div class="pair" aria-hidden="true">
			<div class="orbit">
				<span class="face you">
					<img
						src={youSrc}
						alt=""
						decoding="async"
						on:error={() => {
							if (!userAvatarFailed && youSrc !== userFallback) userAvatarFailed = true;
						}}
					/>
				</span>
				<span class="face them">
					<img
						src={themSrc}
						alt=""
						decoding="async"
						on:error={() => {
							if (!twinAvatarFailed && themSrc !== twinFallback) twinAvatarFailed = true;
						}}
					/>
				</span>
			</div>
		</div>
	</svelte:fragment>

	<p class="label kicker fx-fade" style="--d:200ms">Closest to how you watch</p>
	<h3 class="name font-headline"><span class="mask"><span style="--d:300ms">{twin.name}</span></span></h3>
	<div class="match">
		<strong class="font-headline"><AnimatedNumber value={twin.match} duration={1500} />%</strong>
		<span class="font-sub">match</span>
	</div>

	{#if posters.length}
		<div class="shared">
			<span class="label">You both watched</span>
			<ul>
				{#each posters.slice(0, 5) as s, i}
					<li class="fx-up" style="--d:{800 + i * 90}ms">
						<img src={proxied(s.posterUrl)} alt="" decoding="async" on:error={hide} />
						<span class="label">{s.name}</span>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</Scene>

<style>
	.pair {
		position: relative;
		z-index: 1;
		flex: 1 1 0;
		min-height: 0;
		align-self: stretch;
		display: grid;
		place-items: center;
		container-type: size;
	}

	.orbit {
		position: relative;
		width: min(70cqmin, 14rem);
		aspect-ratio: 1;
		will-change: transform;
		animation: orbit 16s linear infinite;
	}

	@keyframes orbit { to { transform: rotate(360deg); } }

	.face {
		position: absolute;
		top: 50%;
		width: 58%;
		height: 58%;
		aspect-ratio: 1;
		margin-top: -29%;
		border-radius: 50%;
		overflow: hidden;
		display: grid;
		place-items: center;
		background: var(--carbon);
		color: var(--paper);
		box-shadow: 0 0 0 5px var(--paper), 0 18px 40px -12px rgba(0, 0, 0, 0.6);
		will-change: transform;
		/* Counter-rotate so faces stay upright while the pair circles. */
		animation: orbit 16s linear infinite reverse, meet 0.9s var(--ease-spring) both;
	}

	.face.you { left: 0; --from: -120%; }
	.face.them { right: 0; --from: 120%; animation-delay: 0s, 0.15s; }

	@keyframes meet {
		from { opacity: 0; translate: var(--from) 0; }
	}

	.face img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.kicker { margin: 0; color: var(--muted); }

	.name {
		margin: 0;
		font-size: clamp(3rem, 15vw, 5.5rem);
		overflow-wrap: anywhere;
	}

	.match { display: flex; align-items: baseline; gap: 0.5rem; }
	.match strong { font-size: clamp(2.6rem, 12vw, 4rem); line-height: 0.85; }
	.match span { font-size: 1.4rem; }

	.shared { display: flex; flex-direction: column; gap: 0.6rem; }

	.shared ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 0.5rem;
	}

	.shared li { display: flex; flex-direction: column; gap: 0.3rem; min-width: 0; }

	.shared img {
		width: 100%;
		aspect-ratio: 2 / 3;
		object-fit: cover;
		border-radius: 4px;
		box-shadow: 0 10px 20px -10px rgba(0, 0, 0, 0.5);
	}

	.shared li .label {
		font-size: 0.75rem;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	@media (prefers-reduced-motion: reduce) {
		.orbit, .face { animation: none; }
	}
</style>
