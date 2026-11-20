<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fade, slide } from 'svelte/transition';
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
  import { listColor } from '$lib/listColor';
  import { router } from '$lib/router.svelte';
  import { plural } from '$lib/time/plural';

  let { listId }: { listId: string } = $props();

  const list = $derived(store.findList(listId));
  const accent = $derived(listColor(listId));
  const items = $derived(store.items.filter((i) => i.listId === listId));

  /**
   * A freshly toggled item stays where it was briefly so the check animation is visible
   * before it moves into or out of "Kupljeno".
   */
  const settling = new SvelteMap<string, boolean>();
  const SETTLE_MS = 700;
  const isChecked = (i: Item) => settling.get(i.id) ?? i.checked;

  const open = $derived(items.filter((i) => !isChecked(i)));
  const done = $derived(
    items
      .filter((i) => isChecked(i))
      .sort((a, b) => (b.checkedAt?.getTime() ?? 0) - (a.checkedAt?.getTime() ?? 0)),
  );
  const checkedCount = $derived(items.filter((i) => i.checked).length);

  const groups = $derived(
    CATEGORIES.map((category) => ({
      category,
      items: open
        .filter((i) => i.categoryId === category.id)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    })).filter((g) => g.items.length > 0),
  );

  let editing = $state<Item | null>(null);
  let editOpen = $state(false);
  let settingsOpen = $state(false);
  let confirmClear = $state(false);
  let showDone = $state(false);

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
  <div class="contents" style:--list-accent={accent}>
    <Screen title={list.name} titleColor={accent}>
      {#snippet subtitle()}
        <LastChange {list} />
        {#if items.length > 0}<span class="text-label-tertiary">·&nbsp;</span>kupljeno {checkedCount}
          od {items.length}{/if}
      {/snippet}
      {#snippet leading()}
        <NavButton class="-ml-1" onclick={() => router.back()}>
          <Icon name="chevron-left" class="size-6" />Liste
        </NavButton>
      {/snippet}
      {#snippet trailing()}
        <NavButton aria-label="Podešavanja liste" onclick={() => (settingsOpen = true)}>
          <span class="grid size-8 place-items-center rounded-full bg-surface shadow-card">
            <Icon name="ellipsis" class="size-5" />
          </span>
        </NavButton>
      {/snippet}

      {#if connection.online}
        <SuggestionChips {listId} />
      {/if}

      {#if items.length === 0}
        <div class="px-10 pt-14 text-center">
          <p class="text-[20px] font-semibold">Lista je prazna</p>
          <p class="mt-1.5 text-[15px] text-label-secondary">Dodajte prvu stavku u polje ispod.</p>
        </div>
      {:else if open.length === 0}
        <div class="px-10 pt-10 pb-6 text-center" in:fade>
          <div class="mb-2 text-[40px]">🎉</div>
          <p class="text-[20px] font-semibold">Sve je kupljeno</p>
        </div>
      {/if}

      {#each groups as group (group.category.id)}
        <section class="mx-gutter mb-6" transition:fade={{ duration: 150 }}>
          <h2
            class="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-semibold tracking-[0.04em] text-label-secondary uppercase"
          >
            <span class="text-[14px] tracking-normal" aria-hidden="true">{group.category.icon}</span>
            {group.category.name}
          </h2>
          <div class="card overflow-hidden rounded-card bg-surface shadow-card">
            {#each group.items as item (item.id)}
              <div animate:flip={{ duration: 280 }} out:slide={{ duration: 220 }}>
                <ItemRow {item} ontoggle={toggle} onedit={edit} />
              </div>
            {/each}
          </div>
        </section>
      {/each}

      {#if done.length > 0}
        <section class="mx-gutter mb-6">
          <div class="mb-2 flex items-center justify-between px-1">
            <button
              type="button"
              class="flex items-center gap-1 text-[13px] font-semibold tracking-[0.04em] text-label-secondary uppercase"
              aria-expanded={showDone}
              onclick={() => (showDone = !showDone)}
            >
              Kupljeno ({done.length})
              <Icon name="chevron-down" class="size-4 transition-transform {showDone ? '' : '-rotate-90'}" />
            </button>
            <button
              type="button"
              class="text-[15px] font-medium text-tint active:opacity-50 disabled:opacity-30"
              disabled={!connection.online}
              onclick={() => (confirmClear = true)}
            >
              Obriši kupljeno
            </button>
          </div>
          {#if showDone}
            <div
              class="card overflow-hidden rounded-card bg-surface shadow-card"
              transition:slide={{ duration: 220 }}
            >
              {#each done as item (item.id)}
                <div animate:flip={{ duration: 280 }}>
                  <ItemRow {item} ontoggle={toggle} onedit={edit} />
                </div>
              {/each}
            </div>
          {/if}
        </section>
      {/if}

      {#snippet bottom()}<AddItemBar {listId} />{/snippet}
    </Screen>
  </div>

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
  /* Inset separators between rows, starting after the check circle. */
  .card > :global(* + *) :global(.content)::before {
    content: '';
    position: absolute;
    top: 0;
    left: 54px;
    right: 0;
    height: 1px;
    background: var(--kp-separator);
  }
</style>
