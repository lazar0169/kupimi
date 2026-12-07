<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fade, slide } from 'svelte/transition';
  import { SvelteMap } from 'svelte/reactivity';
  import { Block, BlockTitle, Link, Navbar, NavbarBackLink, Page, Toolbar } from 'konsta/svelte';
  import { CATEGORIES } from '$lib/catalog';
  import AddItemBar from '$lib/components/AddItemBar.svelte';
  import ConfirmActions from '$lib/components/ConfirmActions.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import ItemPopup from '$lib/components/ItemPopup.svelte';
  import ItemRow from '$lib/components/ItemRow.svelte';
  import LastChange from '$lib/components/LastChange.svelte';
  import ListPopup from '$lib/components/ListPopup.svelte';
  import SuggestionChips from '$lib/components/SuggestionChips.svelte';
  import { connection, store, type Item } from '$lib/data';
  import { router } from '$lib/router.svelte';
  import { plural } from '$lib/time/plural';

  let { listId }: { listId: string } = $props();

  const list = $derived(store.findList(listId));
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
  <Page class="pb-32">
    <Navbar title={list.name} large transparent centerTitle>
      {#snippet left()}
        <NavbarBackLink showText text="Liste" onclick={() => router.back()} />
      {/snippet}
      {#snippet right()}
        <Link iconOnly aria-label="Podešavanja liste" onclick={() => (settingsOpen = true)}>
          <span class="grid size-8 place-items-center">
            <Icon name="ellipsis" class="size-5" />
          </span>
        </Link>
      {/snippet}
    </Navbar>

    <Block class="my-0! text-[15px] text-label-secondary">
      <LastChange {list} />
      {#if items.length > 0}
        <div class="mt-3 flex items-center gap-3">
          <span class="h-1.5 flex-1 overflow-hidden rounded-full bg-fill">
            <span
              class="block h-full rounded-full bg-primary transition-[width] duration-500"
              style:width="{(checkedCount / items.length) * 100}%"
            ></span>
          </span>
          <span class="text-[13px] tabular-nums">{checkedCount} od {items.length}</span>
        </div>
      {/if}
    </Block>

    {#if connection.online}
      <SuggestionChips {listId} />
    {/if}

    {#if items.length === 0}
      <Block class="text-center">
        <p class="text-[17px] font-semibold">Lista je prazna</p>
        <p class="mt-1 text-[15px] text-label-secondary">Dodajte prvu stavku u polje ispod.</p>
      </Block>
    {:else if open.length === 0}
      <Block class="text-center">
        <div in:fade>
          <p class="text-[17px] font-semibold">Sve je kupljeno</p>
          <p class="mt-1 text-[15px] text-label-secondary">Kupljene stavke su ispod.</p>
        </div>
      </Block>
    {/if}

    {#each groups as group (group.category.id)}
      <div transition:fade={{ duration: 150 }}>
        <BlockTitle class="mt-6!">
          {group.category.name}
          <span class="ml-auto pl-2 text-[15px] font-normal text-label-tertiary tabular-nums">
            {group.items.length}
          </span>
        </BlockTitle>
        <div
          class="items relative z-10 mx-4 my-2 overflow-hidden rounded-3xl bg-ios-light-surface-1 dark:bg-ios-dark-surface-1"
        >
          {#each group.items as item (item.id)}
            <div animate:flip={{ duration: 280 }} out:slide={{ duration: 220 }}>
              <ItemRow {item} ontoggle={toggle} onedit={edit} />
            </div>
          {/each}
        </div>
      </div>
    {/each}

    {#if done.length > 0}
      <BlockTitle class="mt-8!">
        <button
          type="button"
          class="flex items-center gap-1.5"
          aria-expanded={showDone}
          onclick={() => (showDone = !showDone)}
        >
          Kupljeno
          <span class="font-normal text-label-tertiary tabular-nums">{done.length}</span>
          <Icon name="chevron-down" class="size-4 transition-transform {showDone ? '' : '-rotate-90'}" />
        </button>
        <Link
          class="ml-auto text-[15px] font-normal {connection.online ? '' : 'pointer-events-none opacity-30'}"
          onclick={() => (confirmClear = true)}
        >
          Obriši kupljeno
        </Link>
      </BlockTitle>
      {#if showDone}
        <div transition:slide={{ duration: 220 }}>
          <div
            class="items relative z-10 mx-4 my-2 overflow-hidden rounded-3xl bg-ios-light-surface-1 dark:bg-ios-dark-surface-1"
          >
            {#each done as item (item.id)}
              <div animate:flip={{ duration: 280 }}>
                <ItemRow {item} ontoggle={toggle} onedit={edit} />
              </div>
            {/each}
          </div>
        </div>
      {/if}
    {/if}
  </Page>

  <!-- Absolute in the app container, which follows visualViewport: a fixed bar would sit behind the iOS keyboard. -->
  <!-- Konsta's dark gradient is half transparent, so item rows showed through behind the field. -->
  <Toolbar
    class="absolute! bottom-0 left-0"
    innerClass="w-full!"
    colors={{
      bgIos:
        'bg-gradient-to-t from-ios-light-surface via-ios-light-surface/90 to-transparent dark:from-ios-dark-surface dark:via-ios-dark-surface/90',
    }}
  >
    <AddItemBar {listId} />
  </Toolbar>

  <ItemPopup bind:open={editOpen} item={editing} />
  <ListPopup bind:open={settingsOpen} {list} />
  <ConfirmActions
    bind:open={confirmClear}
    message={`${checkedCount} ${plural(checkedCount, 'kupljena stavka biće obrisana', 'kupljene stavke biće obrisane', 'kupljenih stavki biće obrisano')} sa liste.`}
    confirmLabel="Obriši kupljeno"
    disabled={!connection.online}
    onconfirm={() => void store.clearChecked(listId)}
  />
{/if}

<style>
  /* Inset separators between custom item rows, aligned with the item name like iOS lists. */
  :global(.items) :global(div + div) :global(.content)::before {
    content: '';
    position: absolute;
    top: 0;
    left: 52px;
    right: 0;
    height: calc(1px / var(--k-device-pixel-ratio));
    background: var(--k-hairline-color);
  }
</style>
