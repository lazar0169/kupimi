<script lang="ts">
  import { store, type List } from '$lib/data';
  import { clock } from '$lib/time/clock.svelte';
  import { relativeTime } from '$lib/time/relativeTime';

  let { list }: { list: List } = $props();
  const who = $derived(store.personLabel(list, list.lastActivityBy));
</script>

Izmenjeno {relativeTime(list.lastActivityAt, clock.now)}{#if who}&nbsp;· {who}{/if}
