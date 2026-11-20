<script lang="ts">
  import { fly } from 'svelte/transition';
  import { connection, store } from '$lib/data';
  import Icon from './Icon.svelte';
</script>

<div
  class="pointer-events-none absolute inset-x-0 z-40 flex flex-col gap-2 px-2"
  style:top="calc(var(--kp-top-inset) + 48px)"
>
  {#each store.errors as error (error.id)}
    <div
      class="pointer-events-auto flex items-start gap-3 rounded-card bg-surface-raised p-3 pl-3.5 shadow-float"
      role="alert"
      transition:fly={{ y: -20, duration: 200 }}
    >
      <span class="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-danger-soft text-danger">
        <Icon name="alert" class="size-4" />
      </span>
      <div class="min-w-0 flex-1">
        <p class="truncate text-[15px] font-semibold">{error.title}</p>
        <p class="text-[14px] text-label-secondary">{error.detail}</p>
        {#if error.retry}
          <button
            type="button"
            class="mt-1 text-[15px] font-medium text-tint active:opacity-40 disabled:opacity-30"
            disabled={!connection.online}
            onclick={() => {
              store.dismissError(error.id);
              error.retry?.();
            }}
          >
            Pokušaj ponovo
          </button>
        {/if}
      </div>
      <button
        type="button"
        class="-m-1 grid size-9 place-items-center text-label-secondary active:opacity-40"
        aria-label="Zatvori"
        onclick={() => store.dismissError(error.id)}
      >
        <Icon name="close" class="size-4" />
      </button>
    </div>
  {/each}
</div>
