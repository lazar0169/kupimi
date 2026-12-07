<script lang="ts">
  import { Button, Notification, Toast } from 'konsta/svelte';
  import { connection, store } from '$lib/data';
  import { clockTime } from '$lib/time/relativeTime';
  import Icon from './Icon.svelte';
  import { updateNotice } from '$lib/updateNotice.svelte';

  const offline = $derived(!connection.online && store.phase !== 'signedOut');
  const error = $derived(store.errors.at(-1) ?? null);
</script>

<!-- Global connection state; sits at the bottom so it never covers navigation. -->
{#if offline}
  <div
    class="pointer-events-none absolute inset-x-0 z-30 flex justify-center px-4"
    style:bottom="calc(var(--k-safe-area-bottom) + 88px)"
    role="status"
  >
    <div
      class="rounded-full bg-warning-bg px-4 py-2 text-center text-[13px] leading-tight text-warning-fg shadow-lg"
    >
      <b>Nema interneta</b>
      {#if store.lastSyncAt && store.phase === 'ready'}
        · poslednje stanje od {clockTime(store.lastSyncAt)} · izmene nisu moguće
      {/if}
    </div>
  </div>
{/if}

<Notification
  opened={!!error}
  title={error?.title ?? ''}
  text={error?.detail ?? ''}
  onclose={() => error && store.dismissError(error.id)}
>
  {#snippet icon()}
    <span class="grid size-5 place-items-center rounded-full bg-danger text-white">
      <Icon name="alert" class="size-3.5" />
    </span>
  {/snippet}
  {#snippet button()}{/snippet}
  {#if error?.retry}
    <Button
      clear
      small
      inline
      class="mt-1 -ml-2"
      disabled={!connection.online}
      onclick={() => {
        if (!error) return;
        const retry = error.retry;
        store.dismissError(error.id);
        retry?.();
      }}
    >
      Pokušaj ponovo
    </Button>
  {/if}
</Notification>

<!-- Above the add bar, so both can be used at once. -->
<Toast
  position="center"
  opened={!!store.undoNotice}
  class="bottom-[calc(var(--k-safe-area-bottom)+80px)]! z-40"
>
  {store.undoNotice?.text ?? ''}
  {#snippet button()}
    <Button
      clear
      inline
      disabled={!connection.online}
      onclick={() => {
        const notice = store.undoNotice;
        store.dismissUndo();
        notice?.undo();
      }}
    >
      Poništi
    </Button>
  {/snippet}
</Toast>

<!-- Same spot as the undo toast; it only shows right after a start, when no undo is pending. -->
<Toast
  position="center"
  opened={updateNotice.shown && !store.undoNotice}
  class="bottom-[calc(var(--k-safe-area-bottom)+80px)]! z-40"
>
  <span class="flex items-center gap-2">
    <Icon name="check" class="size-4 text-primary" />
    Aplikacija je ažurirana
  </span>
  {#snippet button()}
    <Button clear inline onclick={() => updateNotice.dismiss()}>OK</Button>
  {/snippet}
</Toast>
