<script lang="ts">
  import { getCategory, resolve, suggest } from '$lib/catalog';
  import { connection, store } from '$lib/data';
  import { clock } from '$lib/time/clock.svelte';
  import Icon from './Icon.svelte';

  let { listId }: { listId: string } = $props();

  let value = $state('');
  let focused = $state(false);
  let hint = $state<string | null>(null);
  let input: HTMLInputElement;
  let hintTimer: ReturnType<typeof setTimeout> | undefined;

  interface Option {
    name: string;
    normalizedName: string;
    category: string;
    status: 'open' | 'checked' | null;
  }

  const history = $derived(store.historyFor(listId));

  const options = $derived.by((): Option[] => {
    const overrides = store.overridesFor(listId);
    const listItems = store.items.filter((i) => i.listId === listId);
    return suggest(value, history, clock.now).map((s) => {
      const r = resolve(s.name, overrides);
      const state = listItems.find((i) => i.normalizedName === r.normalizedName)?.checked;
      return {
        name: s.name,
        normalizedName: r.normalizedName,
        category: getCategory(r.categoryId).name,
        status: state === undefined ? null : state ? 'checked' : 'open',
      };
    });
  });

  function showHint(text: string) {
    hint = text;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => (hint = null), 2000);
  }

  // iOS moves focus away from the input when a touch ends, before the click: the input blurs, this
  // list unmounts and the click lands on nothing. So a tap is handled on touchend, whose default
  // (focus change, click) is cancelled; a drag that scrolls the list is not a tap.
  const TAP_SLOP_PX = 10;
  let touchStart: { x: number; y: number } | null = null;

  function onTouchStart(e: TouchEvent) {
    const t = e.touches[0];
    touchStart = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  }

  function onTouchEnd(e: TouchEvent, name: string) {
    const t = e.changedTouches[0];
    const start = touchStart;
    touchStart = null;
    if (!t || !start || Math.hypot(t.clientX - start.x, t.clientY - start.y) > TAP_SLOP_PX) return;
    e.preventDefault();
    add(name);
  }

  function add(name: string) {
    const result = store.addItem(listId, name);
    if (result === 'exists') showHint(`„${resolve(name, new Map()).name}“ je već na listi`);
    if (result === 'unchecked') showHint('Vraćeno na listu');
    value = '';
    // Keep the keyboard open for rapid entry of several items.
    input.focus();
  }
</script>

<div class="relative w-full">
  {#if focused && (options.length > 0 || hint)}
    <div
      class="absolute inset-x-0 bottom-full mb-3 max-h-[calc(var(--app-height,100dvh)-var(--k-safe-area-top)-6rem)] overflow-y-auto overscroll-contain rounded-2xl bg-popover py-1 shadow-[0_10px_40px_rgb(0_0_0/0.18)]"
    >
      {#if hint}
        <p class="px-4 py-3 text-[15px] text-label-secondary">{hint}</p>
      {/if}
      {#each options as option (option.normalizedName)}
        <button
          type="button"
          class="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-fill active:bg-fill"
          onpointerdown={(e) => e.preventDefault()}
          ontouchstart={onTouchStart}
          ontouchend={(e) => onTouchEnd(e, option.name)}
          onclick={() => add(option.name)}
        >
          <span class="flex min-w-0 flex-1 items-center gap-2">
            <span class="min-w-0 flex-1">
              <span class="block truncate text-[17px]">{option.name}</span>
              <span class="block truncate text-[12px] text-label-tertiary">{option.category}</span>
            </span>
            {#if option.status === 'open'}
              <span class="rounded-full bg-fill px-2 py-0.5 text-[12px] text-label-secondary">na listi</span>
            {:else if option.status === 'checked'}
              <span class="rounded-full bg-primary/15 px-2 py-0.5 text-[12px] font-medium text-primary">
                vrati
              </span>
            {/if}
          </span>
        </button>
      {/each}
    </div>
  {/if}

  <form
    class="relative flex w-full items-center"
    onsubmit={(e) => {
      e.preventDefault();
      if (value.trim()) add(value);
    }}
  >
    <label
      class="flex h-11 flex-1 items-center gap-2 rounded-full bg-field/90 px-3.5 shadow-[0_2px_12px_rgb(0_0_0/0.12)] backdrop-blur-xl"
    >
      <Icon name="plus" class="size-5 shrink-0 text-primary" />
      <input
        bind:this={input}
        bind:value
        class="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-label-secondary disabled:opacity-50"
        placeholder={connection.online ? 'Dodaj stavku' : 'Dodavanje nije moguće bez interneta'}
        disabled={!connection.online}
        autocomplete="off"
        autocapitalize="sentences"
        enterkeyhint="done"
        aria-label="Dodaj stavku"
        onfocus={() => (focused = true)}
        onblur={() => (focused = false)}
      />
    </label>
  </form>
</div>
