<script lang="ts">
  import { demo, demoActions, DEMO_JOIN_CODE, store, type DemoNetwork } from '$lib/data';
  import { router } from '$lib/router.svelte';
  import Group from './Group.svelte';
  import NavButton from './NavButton.svelte';
  import Row from './Row.svelte';
  import Sheet from './Sheet.svelte';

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
  class="absolute left-1/2 z-30 -translate-x-1/2 rounded-full bg-fill px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-label-secondary backdrop-blur"
  style:top="calc(var(--kp-top-inset) + 12px)"
  onclick={() => (open = true)}
>
  DEMO
</button>

<Sheet bind:open title="Demo kontrole">
  {#snippet confirm()}<NavButton class="font-semibold" onclick={() => (open = false)}>
      Gotovo
    </NavButton>{/snippet}

  <Group header="Veza" footer="Offline: traka „Nema interneta“, keširani podaci, izmene onemogućene.">
    <Row onclick={() => demoActions.setOffline(!demo.offline)}>
      Offline
      {#snippet trailing()}<span class="text-label-secondary">
          {demo.offline ? 'Uključeno' : 'Isključeno'}
        </span>{/snippet}
    </Row>
  </Group>

  <Group header="Mreža za upis">
    {#each networks as [value, label, hint] (value)}
      <Row onclick={() => (demo.network = value)}>
        <span class="block">{label}</span>
        <span class="block text-[13px] text-label-secondary">{hint}</span>
        {#snippet trailing()}{#if demo.network === value}<span class="text-tint">✓</span>{/if}{/snippet}
      </Row>
    {/each}
  </Group>

  {#if store.phase === 'ready'}
    <Group
      header="Drugi član"
      footer={currentList ? undefined : 'Otvorite deljenu listu da biste ovo probali.'}
    >
      <Row
        disabled={!currentList || demo.offline}
        onclick={() => currentList && demoActions.otherMemberEdits(currentList)}
      >
        Neko drugi menja ovu listu
      </Row>
    </Group>
    <Group footer="Kod za pridruživanje listi „Rođendan“ (Ana i Marko).">
      <div class="flex min-h-row items-center px-4 font-mono text-[17px]">{DEMO_JOIN_CODE}</div>
    </Group>
  {/if}

  <Group footer="Briše demo bazu, keš i sesiju, pa ponovo učitava aplikaciju.">
    <Row tone="danger" onclick={demoActions.reset}>Resetuj demo</Row>
  </Group>
</Sheet>
