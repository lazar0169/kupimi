<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
  import { SvelteMap } from 'svelte/reactivity';
  import { CATEGORIES } from '$lib/catalog';
  import AddItemBar from '$lib/components/AddItemBar.svelte';
  import ConfirmSheet from '$lib/components/ConfirmSheet.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import ItemRow from '$lib/components/ItemRow.svelte';
  import ItemSheet from '$lib/components/ItemSheet.svelte';
  import LastChange from '$lib/components/LastChange.svelte';
  import ListSheet from '$lib/components/ListSheet.svelte';
  import NavButton from '$lib/components/NavButton.svelte';
  import Screen from '$lib/components/Screen.svelte';
  import SuggestionChips from '$lib/components/SuggestionChips.svelte';
  import { connection, store, type Item } from '$lib/data';
  import { router } from '$lib/router.svelte';
  import { plural } from '$lib/time/plural';

  let { listId }: { listId: string } = $props();

  const list = $derived(store.findList(listId));
  const items = $derived(store.items.filter((i) => i.listId === listId));
  const checkedCount = $derived(items.filter((i) => i.checked).length);

  /**
   * A freshly toggled item keeps its old position briefly so the check animation is visible
   * before it sinks to the bottom of its group (Reminders does the same).
   */
  const settling = new SvelteMap<string, boolean>();
  const SETTLE_MS = 650;

  const groups = $derived(
    CATEGORIES.map((category) => ({
      category,
      items: items
        .filter((i) => i.categoryId === category.id)
        .sort((a, b) => {
          const ca = settling.get(a.id) ?? a.checked;
          const cb = settling.get(b.id) ?? b.checked;
          if (ca !== cb) return ca ? 1 : -1;
          return a.createdAt.getTime() - b.createdAt.getTime();
        }),
    })).filter((g) => g.items.length > 0),
  );

  let editing = $state<Item | null>(null);
  let editOpen = $state(false);
  let settingsOpen = $state(false);
  let confirmClear = $state(false);

  function toggle(item: Item) {
    settling.set(item.id, item.checked);
    setTimeout(() => settling.delete(item.id), SETTLE_MS);
    void store.setChecked(item, !item.checked);
  }

  function edit(item: Item) {
    editing = item;
    editOpen = true;
  }

  // The list can disappear under us: deleted by another member, or we were removed.
  $effect(() => {
    if (store.phase === 'ready' && !list) router.go({ name: 'lists' });
  });
</script>

{#if list}
  <Screen title={list.name}>
    {#snippet subtitle()}<LastChange {list} />{/snippet}
    {#snippet leading()}
      <NavButton class="-ml-1" onclick={() => router.back()}>
        <Icon name="chevron-left" class="size-6" />Liste
      </NavButton>
    {/snippet}
    {#snippet trailing()}
      <NavButton aria-label="Podešavanja liste" onclick={() => (settingsOpen = true)}>
        <span class="grid size-7 place-items-center rounded-full bg-fill">
          <Icon name="ellipsis" class="size-5" />
        </span>
      </NavButton>
    {/snippet}

    {#if connection.online}
      <SuggestionChips {listId} />
    {/if}

    {#if checkedCount > 0}
      <div class="flex items-center justify-between px-gutter pb-2 text-[15px]">
        <span class="text-label-secondary">Kupljeno: {checkedCount}</span>
        <button
          type="button"
          class="text-tint active:opacity-40 disabled:opacity-30"
          disabled={!connection.online}
          onclick={() => (confirmClear = true)}
        >
          Obriši kupljeno
        </button>
      </div>
    {/if}

    {#if groups.length === 0}
      <div class="px-8 pt-12 text-center text-label-secondary">
        <div class="mb-2 text-[44px]">📝</div>
        Lista je prazna. Dodajte prvu stavku ispod.
      </div>
    {/if}

    {#each groups as group (group.category.id)}
      <section class="mx-gutter mb-5" transition:fade={{ duration: 150 }}>
        <h2 class="mb-1.5 px-1 text-[15px] font-semibold">
          <span aria-hidden="true">{group.category.icon}</span>
          {group.category.name}
        </h2>
        <div class="group-card overflow-hidden rounded-card bg-surface">
          {#each group.items as item (item.id)}
            <div animate:flip={{ duration: 300 }}>
              <ItemRow {item} ontoggle={toggle} onedit={edit} />
            </div>
          {/each}
        </div>
      </section>
    {/each}

    {#snippet bottom()}<AddItemBar {listId} />{/snippet}
  </Screen>

  <ItemSheet bind:open={editOpen} item={editing} />
  <ListSheet bind:open={settingsOpen} {list} />
  <ConfirmSheet
    bind:open={confirmClear}
    title="Obrisati kupljeno?"
    message={`${checkedCount} ${plural(checkedCount, 'stavka će biti obrisana', 'stavke će biti obrisane', 'stavki će biti obrisano')} sa liste.`}
    confirmLabel="Obriši kupljeno"
    disabled={!connection.online}
    onconfirm={() => void store.clearChecked(listId)}
  />
{/if}

<style>
  .group-card > :global(*:last-child .sep) {
    border-bottom-width: 0;
  }
</style>
