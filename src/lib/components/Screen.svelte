<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    /** Second line under the large title, e.g. the last change indicator. */
    subtitle?: Snippet;
    leading?: Snippet;
    trailing?: Snippet;
    bottom?: Snippet;
    children: Snippet;
  }

  let { title, subtitle, leading, trailing, bottom, children }: Props = $props();
  let scrolled = $state(false);
</script>

<div class="flex h-full flex-col">
  <header
    class="z-10 shrink-0 transition-colors duration-200"
    class:bg-bg={!scrolled}
    class:nav-blur={scrolled}
    style:padding-top="var(--kp-top-inset)"
  >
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
    <div class="px-gutter pt-1 pb-3">
      <h1 class="text-[34px] leading-tight font-bold tracking-tight break-words">{title}</h1>
      {#if subtitle}<div class="mt-0.5 text-[15px] text-label-secondary">{@render subtitle()}</div>{/if}
    </div>
    {@render children()}
  </main>

  {#if bottom}
    <footer
      class="nav-blur shrink-0 border-t border-separator/60"
      style:padding-bottom="max(8px, var(--kp-safe-bottom))"
      style:padding-left="var(--kp-safe-left)"
      style:padding-right="var(--kp-safe-right)"
    >
      {@render bottom()}
    </footer>
  {/if}
</div>

<style>
  .nav-blur {
    background: color-mix(in srgb, var(--kp-bg) 82%, transparent);
    backdrop-filter: saturate(180%) blur(20px);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
  }
</style>
