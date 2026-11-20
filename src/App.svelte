<script lang="ts">
  import DemoPanel from '$lib/components/DemoPanel.svelte';
  import ErrorToasts from '$lib/components/ErrorToasts.svelte';
  import OfflineBanner from '$lib/components/OfflineBanner.svelte';
  import UndoToast from '$lib/components/UndoToast.svelte';
  import { connection, store } from '$lib/data';
  import { router } from '$lib/router.svelte';
  import AuthScreen from '$lib/screens/AuthScreen.svelte';
  import BootScreen from '$lib/screens/BootScreen.svelte';
  import ListScreen from '$lib/screens/ListScreen.svelte';
  import ListsScreen from '$lib/screens/ListsScreen.svelte';
  import PendingScreen from '$lib/screens/PendingScreen.svelte';
  import SettingsScreen from '$lib/screens/SettingsScreen.svelte';

  const offline = $derived(!connection.online && store.phase !== 'signedOut');
</script>

<div
  class="relative mx-auto flex max-w-2xl flex-col overflow-hidden"
  style:height="var(--app-height, 100dvh)"
  style:--kp-top-inset={offline ? '0px' : 'var(--kp-safe-top)'}
>
  {#if offline}<OfflineBanner />{/if}

  <div class="relative min-h-0 flex-1">
    <ErrorToasts />
    <UndoToast />
    <DemoPanel />
    {#if store.phase === 'booting'}
      <BootScreen />
    {:else if store.phase === 'signedOut'}
      <AuthScreen />
    {:else if store.phase === 'unapproved'}
      <PendingScreen />
    {:else if router.route.name === 'list'}
      {#key router.route.id}<ListScreen listId={router.route.id} />{/key}
    {:else if router.route.name === 'settings'}
      <SettingsScreen />
    {:else}
      <ListsScreen />
    {/if}
  </div>
</div>
