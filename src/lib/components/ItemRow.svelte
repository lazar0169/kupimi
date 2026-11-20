<script lang="ts">
  import { connection, store, type Item } from '$lib/data';
  import Icon from './Icon.svelte';
  import Spinner from './Spinner.svelte';

  interface Props {
    item: Item;
    ontoggle: (item: Item) => void;
    onedit: (item: Item) => void;
  }
  let { item, ontoggle, onedit }: Props = $props();

  const pending = $derived(store.pending.has(item.id));
  const disabled = $derived(!connection.online || pending);
</script>

<div class="flex items-stretch pl-3" class:pending>
  <button
    type="button"
    class="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
    {disabled}
    aria-pressed={item.checked}
    onclick={() => ontoggle(item)}
  >
    <span
      class="check grid size-[22px] shrink-0 place-items-center rounded-full border-[1.5px]"
      class:checked={item.checked}
      aria-hidden="true"
    >
      {#if item.checked}<Icon name="check" class="size-3.5 text-tint-contrast" />{/if}
    </span>
    <span
      class="sep flex min-h-row min-w-0 flex-1 items-center gap-2.5 border-b-[0.5px] border-separator py-2.5"
    >
      <span class="text-[20px] leading-none" aria-hidden="true">{item.icon}</span>
      <span class="min-w-0 flex-1">
        <span class="block truncate transition-colors duration-300" class:text-label-secondary={item.checked}>
          {item.name}
          {#if item.quantity}<span class="ml-1 text-[15px] text-label-secondary">{item.quantity}</span>{/if}
        </span>
        {#if item.note}
          <span class="block truncate text-[14px] text-label-secondary">{item.note}</span>
        {/if}
      </span>
    </span>
  </button>
  <span class="sep flex items-center border-b-[0.5px] border-separator">
    {#if pending}
      <span class="grid size-tap place-items-center text-label-secondary"><Spinner /></span>
    {:else}
      <button
        type="button"
        class="grid size-tap place-items-center text-label-tertiary active:opacity-40 disabled:opacity-30"
        aria-label="Izmeni {item.name}"
        disabled={!connection.online}
        onclick={() => onedit(item)}
      >
        <Icon name="info" class="size-[22px]" />
      </button>
    {/if}
  </span>
</div>

<style>
  .check {
    border-color: var(--kp-label-tertiary);
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease;
  }
  .check.checked {
    background: var(--kp-tint);
    border-color: var(--kp-tint);
    animation: pop 0.32s cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  .check.checked :global(svg path) {
    stroke-dasharray: 24;
    animation: draw 0.28s 0.06s ease-out both;
  }
  .pending {
    opacity: 0.55;
  }
  @keyframes pop {
    0% {
      transform: scale(0.7);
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
    .check.checked :global(svg path) {
      animation: none;
    }
  }
</style>
