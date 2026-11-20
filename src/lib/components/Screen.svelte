<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    /** CSS color for the large title, e.g. the list accent. */
    titleColor?: string;
    /** Second line under the large title, e.g. the last change indicator. */
    subtitle?: Snippet;
    leading?: Snippet;
    trailing?: Snippet;
    bottom?: Snippet;
    children: Snippet;
  }

  let { title, titleColor, subtitle, leading, trailing, bottom, children }: Props = $props();
  let scrolled = $state(false);
</script>

<div class="flex h-full flex-col">
  <header class="nav z-10 shrink-0" class:scrolled style:padding-top="var(--kp-top-inset)">
    <div
      class="relative flex h-11 items-center justify-between"
      style:padding-left="max(8px, var(--kp-safe-left))"
      style:padding-right="max(8px, var(--kp-safe-right))"
    >
      <div class="flex min-w-0 items-center">{@render leading?.()}</div>
      <div
        class="pointer-events-none absolute inset-x-24 truncate text-center text-[17px] font-semibold transition-opacity duration-200"
        class:opacity-0={!scrolled}
        aria-hidden={!scrolled}
      >
        {title}
      </div>
      <div class="flex items-center">{@render trailing?.()}</div>
    </div>
  </header>

  <main
    class="min-h-0 flex-1 overflow-y-auto overscroll-contain"
    style:padding-left="var(--kp-safe-left)"
    style:padding-right="var(--kp-safe-right)"
    onscroll={(e) => (scrolled = e.currentTarget.scrollTop > 44)}
  >
    <div class="px-gutter pt-1 pb-5">
      <h1 class="text-[32px] leading-[1.1] font-bold tracking-[-0.02em] break-words" style:color={titleColor}>
        {title}
      </h1>
      {#if subtitle}<div class="mt-1.5 text-[14px] text-label-secondary">{@render subtitle()}</div>{/if}
    </div>
    {@render children()}
    <div class="h-4"></div>
  </main>

  {#if bottom}
    <footer
      class="relative shrink-0 bg-bg"
      style:padding-bottom="max(10px, var(--kp-safe-bottom))"
      style:padding-left="var(--kp-safe-left)"
      style:padding-right="var(--kp-safe-right)"
    >
      <div class="fade pointer-events-none absolute inset-x-0 bottom-full h-6"></div>
      {@render bottom()}
    </footer>
  {/if}
</div>

<style>
  .nav {
    background: var(--kp-bg);
    transition:
      box-shadow 0.2s ease,
      background-color 0.2s ease;
  }
  .nav.scrolled {
    background: color-mix(in srgb, var(--kp-bg) 85%, transparent);
    backdrop-filter: saturate(180%) blur(20px);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
    box-shadow: 0 1px 0 var(--kp-separator);
  }
  /* Content scrolls softly under the floating bottom controls instead of a hard edge. */
  .fade {
    background: linear-gradient(to bottom, transparent, var(--kp-bg));
  }
</style>
