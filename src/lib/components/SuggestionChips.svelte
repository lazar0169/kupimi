<script lang="ts">
  import { store } from '$lib/data';
  import { computeSuggestions } from '$lib/suggestions/suggestions';
  import { clock } from '$lib/time/clock.svelte';

  let { listId }: { listId: string } = $props();

  const suggestions = $derived(
    computeSuggestions(
      store.purchases.filter((p) => p.listId === listId),
      new Set(store.items.filter((i) => i.listId === listId && !i.checked).map((i) => i.normalizedName)),
      clock.now,
    ),
  );

  const groups = $derived(
    [
      { label: 'Vreme je za', items: suggestions.due, due: true },
      { label: 'Često kupujete', items: suggestions.frequent, due: false },
    ].filter((g) => g.items.length > 0),
  );
</script>

{#each groups as group (group.label)}
  <div class="mb-3">
    <h2 class="mb-1.5 px-gutter text-[13px] font-medium text-label-secondary">{group.label}</h2>
    <div class="no-scrollbar flex gap-2 overflow-x-auto px-gutter pb-1">
      {#each group.items as s (s.normalizedName)}
        <button
          type="button"
          class="shrink-0 rounded-full px-3.5 py-2 text-[15px] active:opacity-60"
          class:bg-surface={!group.due}
          class:due={group.due}
          onclick={() => store.addItem(listId, s.name)}
        >
          + {s.name}
        </button>
      {/each}
    </div>
  </div>
{/each}

<style>
  .due {
    background: color-mix(in srgb, var(--kp-tint) 14%, transparent);
    color: var(--kp-tint);
  }
  .no-scrollbar {
    scrollbar-width: none;
  }
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
</style>
