<script lang="ts">
	import { onMount } from "svelte";
	import { whenActive } from "$lib/utils/whenActive";

	export let value: number;
	export let duration: number = 2000;
	export let format: (n: number) => string = (n: number) => n.toLocaleString();

	let el: HTMLSpanElement;
	// Starts at the final value so it can be measured; counting restarts from 0 when shown.
	let displayValue = value;
	let minWidth = "";

	let rafId = 0;

	// Slides are mounted ahead of time; count only once this one is on screen.
	onMount(() => {
		const measure = () => {
			if (el) minWidth = `${el.offsetWidth}px`;
		};
		measure();
		if (document.fonts && document.fonts.status !== "loaded") {
			document.fonts.ready.then(() => {
				if (!el) return;
				const shown = displayValue;
				displayValue = value;
				minWidth = "";
				requestAnimationFrame(() => {
					measure();
					displayValue = shown;
				});
			});
		}
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const stop = whenActive(el, run);
		return () => {
			stop();
			cancelAnimationFrame(rafId);
		};
	});

	function run() {
		cancelAnimationFrame(rafId);
		displayValue = 0;
		const start = performance.now();
		const end = value;
		const step = (now: number) => {
			const t = Math.min((now - start) / duration, 1);
			displayValue = Math.round(end * (1 - Math.pow(1 - t, 3)));
			if (t < 1) rafId = requestAnimationFrame(step);
		};
		rafId = requestAnimationFrame(step);
	}
</script>

<!-- One text node: html2canvas misplaces nested or overlapping spans. -->
<span class="animated-number" data-final={format(value)} bind:this={el} style:min-width={minWidth}>{format(displayValue)}</span>

<style>
	.animated-number {
		display: inline-block;
		font-variant-numeric: tabular-nums;
	}
</style>
