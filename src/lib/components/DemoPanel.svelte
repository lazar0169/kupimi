<script lang="ts">
  import {
    BlockFooter,
    BlockTitle,
    Link,
    List,
    ListButton,
    ListItem,
    Navbar,
    Page,
    Popup,
    Toggle,
  } from 'konsta/svelte';
  import { demo, demoActions, DEMO_JOIN_CODE, store, type DemoNetwork } from '$lib/data';
  import { router } from '$lib/router.svelte';
  import Icon from './Icon.svelte';

  let open = $state(false);

  const networks: [DemoNetwork, string, string][] = [
    ['normal', 'Normalna', 'Upis traje ~0,5 s'],
    ['slow', 'Spora', 'Upis traje 3 s: vidi se stanje „čuva se“'],
    ['hang', 'Zakucana', 'Zahtev visi; posle 8 s postaje greška'],
    ['fail', 'Greška servera', 'Svaki upis ne uspeva i vraća se'],
  ];

  const currentList = $derived(router.route.name === 'list' ? router.route.id : null);
</script>

<button
  type="button"
  class="fixed top-1/3 right-0 z-30 rounded-l-lg bg-fill px-1 py-2.5 text-[10px] font-semibold tracking-[0.12em] text-label-secondary outline-none [writing-mode:vertical-rl]"
  onclick={() => (open = true)}
>
  DEMO
</button>

<Popup opened={open} onBackdropClick={() => (open = false)}>
  <Page>
    <Navbar title="Demo kontrole">
      {#snippet right()}<Link class="font-semibold" onclick={() => (open = false)}>Gotovo</Link>{/snippet}
    </Navbar>

    <BlockTitle>Veza</BlockTitle>
    <List strong inset>
      <ListItem title="Offline">
        {#snippet after()}
          <Toggle checked={demo.offline} onchange={() => demoActions.setOffline(!demo.offline)} />
        {/snippet}
      </ListItem>
    </List>
    <BlockFooter>Offline: obaveštenje „Nema interneta“, keširani podaci, izmene onemogućene.</BlockFooter>

    <BlockTitle>Mreža za upis</BlockTitle>
    <List strong inset>
      {#each networks as [value, label, hint] (value)}
        <ListItem link chevron={false} title={label} text={hint} onclick={() => (demo.network = value)}>
          {#snippet after()}
            {#if demo.network === value}<Icon name="check" class="size-5 text-primary" />{/if}
          {/snippet}
        </ListItem>
      {/each}
    </List>

    {#if store.phase === 'ready'}
      <BlockTitle>Drugi član</BlockTitle>
      <List strong inset>
        <ListButton
          class={!currentList || demo.offline ? 'pointer-events-none opacity-30' : ''}
          onclick={() => currentList && demoActions.otherMemberEdits(currentList)}
        >
          Neko drugi menja ovu listu
        </ListButton>
      </List>
      <BlockFooter>
        {currentList
          ? 'Promena stiže kao da ju je napravio drugi član.'
          : 'Otvorite deljenu listu da biste ovo probali.'}
        Kod za listu „Rođendan“: <b>{DEMO_JOIN_CODE}</b>
      </BlockFooter>
    {/if}

    <List strong inset class="mb-10">
      <ListButton class="text-danger!" onclick={demoActions.reset}>Resetuj demo</ListButton>
    </List>
  </Page>
</Popup>
