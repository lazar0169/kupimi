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
    icon: string;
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
        icon: r.icon,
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

  function add(name: string) {
    const result = store.addItem(listId, name);
    if (result === 'exists') showHint(`„${resolve(name, new Map()).name}“ je već na listi`);
    if (result === 'unchecked') showHint('Vraćeno na listu');
    value = '';
    // Keep the keyboard open for rapid entry of several items.
    input.focus();
  }
</script>

<div class="relative">
  {#if focused && (options.length > 0 || hint)}
    <div
      class="absolute inset-x-3 bottom-full mb-2 overflow-hidden rounded-card bg-surface-raised py-1 shadow-float"
    >
      {#if hint}
        <p class="px-4 py-3 text-[15px] text-label-secondary">{hint}</p>
      {/if}
      {#each options as option (option.normalizedName)}
        <button
          type="button"
          class="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-fill active:bg-fill"
          onpointerdown={(e) => e.preventDefault()}
          onclick={() => add(option.name)}
        >
          <span
            class="grid size-9 shrink-0 place-items-center rounded-[10px] bg-fill text-[18px]"
            aria-hidden="true"
          >
            {option.icon}
          </span>
          <span class="flex min-w-0 flex-1 items-center gap-2">
            <span class="min-w-0 flex-1">
              <span class="block truncate">{option.name}</span>
              <span class="block truncate text-[13px] text-label-secondary">{option.category}</span>
            </span>
            {#if option.status === 'open'}
              <span class="rounded-full bg-fill px-2 py-0.5 text-[12px] text-label-secondary">na listi</span>
            {:else if option.status === 'checked'}
              <span class="rounded-full bg-tint-soft px-2 py-0.5 text-[12px] font-medium text-tint">
                vrati
              </span>
            {/if}
          </span>
        </button>
      {/each}
    </div>
  {/if}

  <form
    class="flex items-center gap-2 px-3 pt-1"
    onsubmit={(e) => {
      e.preventDefault();
      if (value.trim()) add(value);
    }}
  >
    <label class="flex h-[52px] flex-1 items-center gap-3 rounded-full bg-surface pr-4 pl-2 shadow-float">
      <span
        class="grid size-9 shrink-0 place-items-center rounded-full text-white"
        style:background="var(--list-accent, var(--kp-tint))"
      >
        <Icon name="plus" class="size-5" />
      </span>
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
