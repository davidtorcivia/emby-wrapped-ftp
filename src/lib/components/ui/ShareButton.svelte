<script lang="ts">
    import html2canvas from "html2canvas";
    import { WRAPPED_YEAR } from "$lib/config";

    export let targetId: string;
    export let fileName: string = `emby-wrapped-${WRAPPED_YEAR}.png`;
    export let label: string = "Share";

    let isGenerating = false;

    async function captureAndShare() {
        const element = document.getElementById(targetId);
        if (!element || isGenerating) return;

        isGenerating = true;
        // html2canvas copies pseudo-elements from the live page, so the ambient grain and light
        // leak have to be switched off here, not just in the clone.
        element.classList.add("capturing");

        try {
            // Capture with html2canvas
            const canvas = await html2canvas(element, {
                backgroundColor: "#0a0a0a",
                scale: 2,
                useCORS: true,
                allowTaint: true,
                logging: false,
                onclone: (clonedDoc) => {
                    const clonedElement = clonedDoc.getElementById(targetId);
                    if (clonedElement) {
                        clonedElement.classList.add("snapshot-mode");
                        clonedElement.style.opacity = "1";
                        clonedElement.style.transform = "none";
                        clonedElement.style.width = "540px";
                        clonedElement.style.height = "960px";
                        clonedElement.style.minHeight = "960px";
                        const caption = clonedDoc.createElement("div");
                        const userMatch = clonedDoc.title.match(/^(.+?)'s/);
                        caption.textContent = userMatch ? `${userMatch[1]} · Emby Wrapped ${WRAPPED_YEAR}` : `Emby Wrapped ${WRAPPED_YEAR}`;
                        caption.style.cssText = "position:absolute;left:0;right:0;bottom:26px;text-align:center;font-family:'Big Shoulders Text',sans-serif;font-weight:700;font-size:20px;letter-spacing:0.12em;text-transform:uppercase;color:var(--ink, #fff);opacity:0.6;z-index:80;";
                        clonedElement.appendChild(caption);

                        const view = clonedDoc.defaultView!;
                        for (const el of clonedElement.querySelectorAll<HTMLElement>("*")) {
                            // The export frame is taller than a phone; drop the on-screen fit.
                            if (el.style.zoom) el.style.zoom = "";
                            // html2canvas throws on a gradient painted into a 0px box (e.g. a 0% progress fill).
                            if ((el.offsetWidth < 1 || el.offsetHeight < 1) && view.getComputedStyle(el).backgroundImage.includes("gradient")) {
                                el.style.backgroundImage = "none";
                            }
                            // Nor can it clip a gradient to text; it paints a solid block. Use plain white.
                            const cs = view.getComputedStyle(el);
                            if (cs.backgroundClip === "text" || cs.getPropertyValue("-webkit-background-clip") === "text") {
                                el.style.backgroundImage = "none";
                                el.style.setProperty("-webkit-text-fill-color", "var(--ink, white)");
                                el.style.color = "var(--ink, white)";
                            }
                        }
                    }
                },
            });

            const image = canvas.toDataURL("image/png");

            // Try to share, otherwise download
            if (navigator.share) {
                const blob = await (await fetch(image)).blob();
                const file = new File([blob], fileName, { type: "image/png" });

                if (
                    navigator.canShare &&
                    navigator.canShare({ files: [file] })
                ) {
                    await navigator.share({
                        files: [file],
                        title: `My Emby Wrapped ${WRAPPED_YEAR}`,
                        text: `Emby Wrapped ${WRAPPED_YEAR}`,
                    });
                } else {
                    downloadImage(image);
                }
            } else {
                downloadImage(image);
            }
        } catch (err) {
            console.error("Sharing failed:", err);
            // Fallback: just download
            try {
                const canvas = await html2canvas(element, {
                    backgroundColor: "#0a0a0a",
                    scale: 2,
                    useCORS: true,
                    logging: false,
                });
                downloadImage(canvas.toDataURL("image/png"));
            } catch {
                alert("Could not generate image. Please try again.");
            }
        } finally {
            element.classList.remove("capturing");
            isGenerating = false;
        }
    }

    function downloadImage(dataUrl: string) {
        const link = document.createElement("a");
        link.download = fileName;
        link.href = dataUrl;
        link.click();
    }
</script>

<button
    class="share-btn"
    on:click|stopPropagation={captureAndShare}
    disabled={isGenerating}
    aria-label="Share this card"
>
    <span class="icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="18" cy="5" r="2.6" /><circle cx="6" cy="12" r="2.6" /><circle cx="18" cy="19" r="2.6" />
            <path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3" />
        </svg>
    </span>
    <span class="label">{isGenerating ? "..." : label}</span>
</button>

<style>
    .share-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        background: transparent;
        border: 1.5px solid var(--line, rgba(255, 255, 255, 0.4));
        padding: 0.55rem 1rem;
        border-radius: 999px;
        color: var(--ink, #fff);
        font-family: 'Big Shoulders Text', sans-serif;
        font-weight: 700;
        font-size: 0.75rem;
        font-weight: 500;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        cursor: pointer;
        transition: all 0.2s ease;
        z-index: 50;
    }

    /* Icon-only and subtle on mobile */
    @media (max-width: 600px) {
        .share-btn {
            width: 36px;
            height: 36px;
            padding: 0;
            border-radius: 50%;
        }

        .share-btn:active {
            opacity: 1;
        }

        .label {
            display: none;
        }
    }

    .share-btn:hover:not(:disabled) {
        background: var(--ink, #fff);
        color: var(--bg, #000);
    }

    .share-btn:active:not(:disabled) {
        transform: scale(0.98);
    }

    .share-btn:disabled {
        opacity: 0.7;
        cursor: wait;
    }

    .icon {
        display: flex;
        line-height: 1;
    }

    .icon svg { display: block; }

    .label {
        line-height: 1;
    }
</style>
