<script lang="ts">
  import { store } from '$lib/data';
  import { clockTime } from '$lib/time/relativeTime';
</script>

<div
  class="shrink-0 bg-warning-bg text-center text-warning-fg"
  style:padding-top="max(6px, var(--kp-safe-top))"
  role="status"
>
  <p class="pb-1.5 text-[13px] leading-snug">
    <b>Nema interneta</b>
    {#if store.lastSyncAt && store.phase === 'ready'}
      <br />Offline · poslednje stanje od {clockTime(store.lastSyncAt)} · izmene nisu moguće
    {/if}
  </p>
</div>
