<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    header?: string;
    footer?: string;
    /** Shows the footer as an error. */
    danger?: boolean;
    children: Snippet;
    class?: string;
  }
  let { header, footer, danger = false, children, class: className = '' }: Props = $props();
</script>

<section class="mx-gutter mb-6 {className}">
  {#if header}
    <h2 class="mb-2 px-1 text-[13px] font-semibold tracking-[0.04em] text-label-secondary uppercase">
      {header}
    </h2>
  {/if}
  <div class="group-card overflow-hidden rounded-card bg-surface shadow-card">
    {@render children()}
  </div>
  {#if footer}
    <p
      class="mt-2 px-1 text-[13px] leading-relaxed"
      class:text-label-secondary={!danger}
      class:text-danger={danger}
    >
      {footer}
    </p>
  {/if}
</section>

<style>
  /* Rows mark their separator element with .sep so it starts after the icon, like iOS tables. */
  .group-card > :global(*:last-child .sep),
  .group-card > :global(.sep:last-child) {
    border-bottom-width: 0;
  }
</style>
