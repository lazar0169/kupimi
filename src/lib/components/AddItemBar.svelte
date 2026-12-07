<script lang="ts">
  import { flushSync } from 'svelte';
  import { Toolbar } from 'konsta/svelte';
  import { fade, fly } from 'svelte/transition';
  import { getCategory, resolve, suggest } from '$lib/catalog';
  import { connection, store } from '$lib/data';
  import { computeSuggestions } from '$lib/suggestions/suggestions';
  import { clock } from '$lib/time/clock.svelte';
  import Icon from './Icon.svelte';
  import { lockScroll } from './scrollLock';
  import { tap } from './tap';

  let { listId }: { listId: string } = $props();

  /**
   * Adding is its own mode: the field moves to the top and suggestions fill the space down to the
   * keyboard. A field floating at the bottom left almost no room above the iOS keyboard.
   */
  let adding = $state(false);
  let value = $state('');
  let hint = $state<string | null>(null);
  /** Names added in this session, newest first: the confirmation that a tap worked. */
  let added = $state<string[]>([]);
  let input = $state<HTMLInputElement>();
  let scroller = $state<HTMLElement>();
  let hintTimer: ReturnType<typeof setTimeout> | undefined;

  interface Option {
    name: string;
    normalizedName: string;
    category: string;
    status: 'open' | 'checked' | null;
  }

  /** The list scrolls; past this many, typing more is quicker than scrolling. */
  const MAX_OPTIONS = 20;

  const listItems = $derived(store.items.filter((i) => i.listId === listId));
  const history = $derived(store.historyFor(listId));

  function toOption(name: string): Option {
    const r = resolve(name, store.overridesFor(listId));
    const checked = listItems.find((i) => i.normalizedName === r.normalizedName)?.checked;
    return {
      name: r.name,
      normalizedName: r.normalizedName,
      category: getCategory(r.categoryId).name,
      status: checked === undefined ? null : checked ? 'checked' : 'open',
    };
  }

  // Typed text: catalog and history matches. Empty field: what this list usually needs.
  const options = $derived.by((): Option[] => {
    if (value.trim()) return suggest(value, history, clock.now, MAX_OPTIONS).map((s) => toOption(s.name));
    const s = computeSuggestions(
      store.purchases.filter((p) => p.listId === listId),
      new Set(listItems.filter((i) => !i.checked).map((i) => i.normalizedName)),
      clock.now,
    );
    return [...s.due, ...s.frequent].slice(0, MAX_OPTIONS).map((x) => toOption(x.name));
  });

  function showHint(text: string) {
    hint = text;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => (hint = null), 2000);
  }

  function open() {
    if (!connection.online) return;
    adding = true;
    // Focus inside the same tap, or iOS will not open the keyboard.
    flushSync();
    input?.focus();
  }

  function close() {
    adding = false;
    value = '';
    added = [];
    hint = null;
  }

  function add(name: string) {
    const display = resolve(name, new Map()).name;
    const result = store.addItem(listId, name);
    if (result === 'exists') showHint(`„${display}“ je već na listi`);
    if (result === 'unchecked') showHint(`„${display}“ je vraćeno na listu`);
    if (result === 'added' || result === 'unchecked') {
      added = [display, ...added.filter((n) => n !== display)];
    }
    value = '';
    // Keep the keyboard open for rapid entry of several items.
    input?.focus();
  }

  // New text, new results: show them from the top.
  $effect(() => {
    void value;
    if (scroller) scroller.scrollTop = 0;
  });

  // Going offline mid-session ends it: writes are online-only.
  $effect(() => {
    if (!connection.online && adding) close();
  });
</script>

<!-- The resting bar: looks like a field, opens the add mode. Absolute in the app container, which
     follows visualViewport (a fixed bar would sit behind the iOS keyboard). Konsta's dark gradient
     is half transparent, so it gets a denser one: item rows showed through behind the field. -->
<Toolbar
  class="absolute! bottom-0 left-0"
  innerClass="w-full!"
  colors={{
    bgIos:
      'bg-gradient-to-t from-ios-light-surface via-ios-light-surface/90 to-transparent dark:from-ios-dark-surface dark:via-ios-dark-surface/90',
  }}
>
  <button
    type="button"
    class="flex h-11 w-full items-center gap-2 rounded-full bg-field/90 px-3.5 text-left shadow-[0_2px_12px_rgb(0_0_0/0.12)] backdrop-blur-xl disabled:opacity-50"
    aria-label="Dodaj stavku"
    disabled={!connection.online}
    onclick={open}
  >
    <Icon name="plus" class="size-5 shrink-0 text-primary" />
    <span class="truncate text-label-secondary">
      {connection.online ? 'Dodaj stavku' : 'Dodavanje nije moguće bez interneta'}
    </span>
  </button>
</Toolbar>

{#if adding}
  <!-- Absolute in the app container, which follows visualViewport: it ends at the keyboard. -->
  <div
    class="absolute inset-0 z-40 flex flex-col bg-ios-light-surface pt-safe dark:bg-ios-dark-surface"
    role="dialog"
    aria-label="Dodavanje stavki"
    {@attach (el) => lockScroll(el, () => scroller)}
  >
    <form
      class="flex items-center gap-3 px-4 pt-2 pb-3"
      onsubmit={(e) => {
        e.preventDefault();
        if (value.trim()) add(value);
      }}
    >
      <label class="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-field px-3.5">
        <Icon name="plus" class="size-5 shrink-0 text-primary" />
        <input
          bind:this={input}
          bind:value
          class="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-label-secondary"
          placeholder="Dodaj stavku"
          autocomplete="off"
          autocapitalize="sentences"
          enterkeyhint="done"
          aria-label="Naziv stavke"
          onkeydown={(e) => e.key === 'Escape' && close()}
        />
      </label>
      <button type="button" class="shrink-0 text-[17px] font-semibold text-primary" {...tap(close)}>
        Gotovo
      </button>
    </form>

    {#if added.length > 0 || hint}
      <div class="px-4 pb-2 text-[13px] text-label-secondary" aria-live="polite">
        {#if hint}
          <p in:fade={{ duration: 120 }}>{hint}</p>
        {:else}
          <p class="truncate">
            <Icon name="check" class="mr-1 inline size-3.5 align-[-2px] text-primary" />
            Dodato: {added.join(', ')}
          </p>
        {/if}
      </div>
    {/if}

    <div bind:this={scroller} class="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-4 pb-4">
      {#if options.length > 0}
        {#if !value.trim()}
          <p class="px-1 pt-2 pb-1.5 text-[13px] text-label-secondary uppercase">Možda vam treba</p>
        {/if}
        <div class="overflow-hidden rounded-2xl bg-ios-light-surface-1 dark:bg-ios-dark-surface-1">
          {#each options as option (option.normalizedName)}
            <button
              type="button"
              class="flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left active:bg-fill [&+&]:border-t [&+&]:border-fill"
              {...tap(() => add(option.name))}
            >
              <span class="min-w-0 flex-1 truncate text-[17px]">{option.name}</span>
              <span class="max-w-[40%] shrink-0 truncate text-[13px] text-label-tertiary">
                {option.category}
              </span>
              {#if option.status === 'open'}
                <span
                  class="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[12px] font-medium text-primary"
                  in:fly={{ y: 4, duration: 150 }}
                >
                  <Icon name="check" class="size-3" /> na listi
                </span>
              {:else if option.status === 'checked'}
                <span class="rounded-full bg-fill px-2 py-0.5 text-[12px] text-label-secondary">vrati</span>
              {:else}
                <Icon name="plus" class="size-5 shrink-0 text-primary" />
              {/if}
            </button>
          {/each}
        </div>
      {:else if value.trim()}
        <p class="px-1 pt-2 text-[15px] text-label-secondary">
          Pritisnite ✓ na tastaturi da dodate „{value.trim()}“.
        </p>
      {/if}
    </div>
  </div>
{/if}
