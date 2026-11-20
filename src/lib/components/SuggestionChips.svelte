<script lang="ts">
  import { store } from '$lib/data';
  import { computeSuggestions } from '$lib/suggestions/suggestions';
  import { clock } from '$lib/time/clock.svelte';

  let { listId }: { listId: string } = $props();

  const MAX_CHIPS = 8;

  // One row: items that are "due" by their usual interval first, then frequent ones.
  const chips = $derived.by(() => {
    const s = computeSuggestions(
      store.purchases.filter((p) => p.listId === listId),
      new Set(store.items.filter((i) => i.listId === listId && !i.checked).map((i) => i.normalizedName)),
      clock.now,
    );
    return [...s.due, ...s.frequent].slice(0, MAX_CHIPS);
  });
</script>

{#if chips.length > 0}
  <div class="mb-3">
    <h2 class="mb-1.5 px-gutter text-[13px] font-medium text-label-secondary">Možda vam treba</h2>
    <div class="no-scrollbar flex gap-2 overflow-x-auto px-gutter pb-1">
      {#each chips as s (s.normalizedName)}
        <button
          type="button"
          class="shrink-0 rounded-full bg-surface px-3.5 py-2 text-[15px] active:opacity-60"
          onclick={() => store.addItem(listId, s.name)}
        >
          + {s.name}
        </button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .no-scrollbar {
    scrollbar-width: none;
  }
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
</style>
