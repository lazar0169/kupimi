<script lang="ts">
  import { App as KonstaApp } from 'konsta/svelte';
  import DemoPanel from '$lib/components/DemoPanel.svelte';
  import Notices from '$lib/components/Notices.svelte';
  import { router } from '$lib/router.svelte';
  import { store } from '$lib/data';
  import AuthScreen from '$lib/screens/AuthScreen.svelte';
  import BootScreen from '$lib/screens/BootScreen.svelte';
  import ListScreen from '$lib/screens/ListScreen.svelte';
  import ListsScreen from '$lib/screens/ListsScreen.svelte';
  import PendingScreen from '$lib/screens/PendingScreen.svelte';
  import SettingsScreen from '$lib/screens/SettingsScreen.svelte';
</script>

<KonstaApp
  theme="ios"
  safeAreas
  class="mx-auto min-h-0! max-w-2xl overflow-hidden"
  style="height: var(--app-height, 100dvh)"
>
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

  <Notices />
  <DemoPanel />
</KonstaApp>
