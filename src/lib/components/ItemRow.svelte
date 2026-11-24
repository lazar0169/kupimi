<script lang="ts">
  import { connection, store, type Item } from '$lib/data';
  import Icon from './Icon.svelte';
  import { Preloader } from 'konsta/svelte';
  import { swipe } from './swipe.svelte';

  interface Props {
    item: Item;
    ontoggle: (item: Item) => void;
    onedit: (item: Item) => void;
  }
  let { item, ontoggle, onedit }: Props = $props();

  const ACTIONS_WIDTH = 148;
  const OPEN_THRESHOLD = 56;
  const SLOP = 8;

  const pending = $derived(store.pending.has(item.id));
  const disabled = $derived(!connection.online || pending);
  const open = $derived(swipe.openId === item.id);

  let offset = $state(0);
  let dragging = $state(false);
  let start: { x: number; y: number; offset: number } | null = null;
  let moved = false;

  $effect(() => {
    if (!open && !dragging) offset = 0;
  });

  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    start = { x: e.clientX, y: e.clientY, offset: open ? -ACTIONS_WIDTH : 0 };
    moved = false;
  }

  function move(e: PointerEvent) {
    if (!start || disabled) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!dragging) {
      if (Math.abs(dx) < SLOP || Math.abs(dx) < Math.abs(dy)) return;
      dragging = true;
      moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    offset = Math.min(0, Math.max(-ACTIONS_WIDTH, start.offset + dx));
  }

  function up() {
    if (!start) return;
    start = null;
    if (!dragging) return;
    dragging = false;
    const shouldOpen = offset < -OPEN_THRESHOLD;
    offset = shouldOpen ? -ACTIONS_WIDTH : 0;
    if (shouldOpen) swipe.openId = item.id;
    else if (open) swipe.openId = null;
  }

  function tap() {
    if (moved) return;
    if (swipe.openId) {
      swipe.openId = null;
      return;
    }
    if (!disabled) ontoggle(item);
  }

  function action(fn: () => void) {
    swipe.openId = null;
    fn();
  }
</script>

<div class="row relative overflow-hidden" class:pending>
  <div
    class="actions absolute inset-y-0 right-0 z-10 flex"
    class:animate={!dragging}
    style:width="{ACTIONS_WIDTH}px"
    style:transform="translateX({ACTIONS_WIDTH + offset}px)"
    aria-hidden={!open}
  >
    <button
      type="button"
      class="flex flex-1 flex-col items-center justify-center gap-0.5 bg-[#8e8e93] text-[12px] font-medium text-white"
      tabindex={open ? 0 : -1}
      onclick={() => action(() => onedit(item))}
    >
      <Icon name="pencil" class="size-5" />Izmeni
    </button>
    <button
      type="button"
      class="flex flex-1 flex-col items-center justify-center gap-0.5 bg-danger text-[12px] font-medium text-white"
      tabindex={open ? 0 : -1}
      onclick={() => action(() => void store.deleteItem(item))}
    >
      <Icon name="trash" class="size-5" />Obriši
    </button>
  </div>

  <div
    class="content relative flex items-center bg-ios-light-surface-1 dark:bg-ios-dark-surface-1"
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
    role="presentation"
  >
    <button
      type="button"
      class="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2.5 pr-2 pl-4 text-left disabled:cursor-default"
      {disabled}
      aria-pressed={item.checked}
      onclick={tap}
    >
      <span
        class="check grid size-[22px] shrink-0 place-items-center rounded-full border-[1.5px]"
        class:checked={item.checked}
        aria-hidden="true"
      >
        {#if item.checked}<Icon name="check" class="size-3 text-white" />{/if}
      </span>
      <span class="min-w-0 flex-1">
        <span
          class="name block truncate text-[17px] leading-snug"
          class:done={item.checked}
        >
          {item.name}
          {#if item.quantity}<span class="ml-1.5 text-[15px] text-label-secondary">{item.quantity}</span>{/if}
        </span>
        {#if item.note}
          <span class="mt-0.5 block truncate text-[15px] leading-snug text-label-secondary">{item.note}</span>
        {/if}
      </span>
    </button>
    {#if pending}
      <span class="grid size-11 shrink-0 place-items-center"><Preloader class="size-4" /></span>
    {:else}
      <button
        type="button"
        class="hover-edit mr-2 size-9 shrink-0 place-items-center rounded-full text-label-tertiary hover:bg-fill hover:text-primary"
        aria-label="Izmeni {item.name}"
        disabled={!connection.online}
        onclick={() => onedit(item)}
      >
        <Icon name="pencil" class="size-[18px]" />
      </button>
    {/if}
  </div>
</div>

<style>
  .content {
    touch-action: pan-y;
  }
  .actions.animate {
    transition: transform 0.28s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  .check {
    border-color: var(--kp-label-tertiary);
    width: 24px;
    height: 24px;
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease;
  }
  .check.checked {
    background: var(--color-primary);
    border-color: var(--color-primary);
    animation: pop 0.38s cubic-bezier(0.3, 1.7, 0.5, 1);
  }
  .check.checked :global(svg path) {
    stroke-dasharray: 24;
    stroke-width: 3;
    animation: draw 0.3s 0.08s ease-out both;
  }
  .name {
    transition: color 0.3s ease;
  }
  .name.done {
    color: var(--kp-label-secondary);
    text-decoration: line-through;
    text-decoration-color: var(--kp-label-tertiary);
  }
  .pending .name,
  .pending .check {
    opacity: 0.5;
  }
  /* Phones edit by swiping; on a desktop pointer the edit button appears on hover. */
  .hover-edit {
    display: none;
  }
  @media (hover: hover) and (pointer: fine) {
    .hover-edit {
      display: grid;
      opacity: 0;
    }
    .row:hover .hover-edit,
    .hover-edit:focus-visible {
      opacity: 1;
    }
  }
  @keyframes pop {
    0% {
      transform: scale(0.6);
    }
    100% {
      transform: scale(1);
    }
  }
  @keyframes draw {
    from {
      stroke-dashoffset: 24;
    }
    to {
      stroke-dashoffset: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .check.checked,
    .check.checked :global(svg path),
    .actions.animate {
      animation: none;
      transition: none;
    }
  }
</style>