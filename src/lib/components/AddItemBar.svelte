<script lang="ts">
  import { getCategory, normalize, resolve, searchCatalog } from '$lib/catalog';
  import { connection, store } from '$lib/data';
  import Icon from './Icon.svelte';

  let { listId }: { listId: string } = $props();

  let value = $state('');
  let focused = $state(false);
  let hint = $state<string | null>(null);
  let input: HTMLInputElement;
  let hintTimer: ReturnType<typeof setTimeout> | undefined;

  const MAX = 6;

  interface Option {
    name: string;
    normalizedName: string;
    icon: string;
    category: string;
    status: 'open' | 'checked' | null;
  }

  /** List history (past purchases and current items) first, then the catalog. */
  const options = $derived.by((): Option[] => {
    const q = normalize(value);
    if (!q) return [];
    const overrides = store.overridesFor(listId);
    const onList = new Map(
      store.items.filter((i) => i.listId === listId).map((i) => [i.normalizedName, i.checked]),
    );
    const out: Option[] = [];
    const push = (name: string) => {
      const r = resolve(name, overrides);
      if (out.length >= MAX || out.some((o) => o.normalizedName === r.normalizedName)) return;
      const state = onList.get(r.normalizedName);
      out.push({
        name: r.name,
        normalizedName: r.normalizedName,
        icon: r.icon,
        category: getCategory(r.categoryId).name,
        status: state === undefined ? null : state ? 'checked' : 'open',
      });
    };
    const history = [
      ...store.items.filter((i) => i.listId === listId).map((i) => i.name),
      ...store.purchases.filter((p) => p.listId === listId).map((p) => p.name),
    ];
    for (const name of history) {
      const n = normalize(name);
      if (n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q))) push(name);
    }
    for (const c of searchCatalog(value, MAX)) push(c.name);
    return out;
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
      class="absolute inset-x-2 bottom-full mb-2 overflow-hidden rounded-card bg-surface-raised shadow-[0_8px_30px_rgb(0_0_0/0.18)]"
    >
      {#if hint}
        <p class="px-4 py-3 text-[15px] text-label-secondary">{hint}</p>
      {/if}
      {#each options as option (option.normalizedName)}
        <button
          type="button"
          class="flex w-full items-center gap-3 pl-4 text-left active:bg-fill"
          onpointerdown={(e) => e.preventDefault()}
          onclick={() => add(option.name)}
        >
          <span class="text-[20px]" aria-hidden="true">{option.icon}</span>
          <span
            class="sep flex min-h-row min-w-0 flex-1 items-center gap-2 border-b-[0.5px] border-separator py-2 pr-4"
          >
            <span class="min-w-0 flex-1">
              <span class="block truncate">{option.name}</span>
              <span class="block truncate text-[13px] text-label-secondary">{option.category}</span>
            </span>
            {#if option.status === 'open'}
              <span class="text-[13px] text-label-secondary">na listi</span>
            {:else if option.status === 'checked'}
              <span class="text-[13px] text-tint">vrati</span>
            {/if}
          </span>
        </button>
      {/each}
    </div>
  {/if}

  <form
    class="flex items-center gap-2 px-3 pt-2"
    onsubmit={(e) => {
      e.preventDefault();
      if (value.trim()) add(value);
    }}
  >
    <label class="flex h-11 flex-1 items-center gap-2 rounded-control bg-fill px-3">
      <Icon name="plus" class="size-5 shrink-0 text-tint" />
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
