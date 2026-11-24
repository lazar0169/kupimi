<script lang="ts">
  import { Block, Button, Page, Preloader } from 'konsta/svelte';
  import { demoActions, store } from '$lib/data';

  let checking = $state(false);

  async function check() {
    checking = true;
    await store.refresh();
    checking = false;
  }
</script>

<Page class="flex flex-col justify-center">
  <Block class="text-center">
    <img src="/favicon.svg" alt="" class="mx-auto mb-6 size-20 rounded-[22px] shadow-lg" />
    <h1 class="text-[24px] font-bold tracking-tight">Nalog čeka odobrenje</h1>
    <p class="mx-auto mt-3 max-w-sm text-[16px] leading-relaxed text-label-secondary">
      Zdravo{store.profile ? `, ${store.profile.displayName}` : ''}! Vaš nalog je napravljen. Moći ćete da koristite
      aplikaciju čim ga administrator odobri.
    </p>
  </Block>
  <Block class="mx-auto w-full max-w-sm space-y-3">
    <Button large rounded onclick={check}>
      {#if checking}<Preloader class="mr-2 size-5 text-white" />{/if}Proveri ponovo
    </Button>
    <Button large rounded clear onclick={() => store.signOut()}>Odjavi se</Button>
    <Button small rounded tonal class="mt-8!" onclick={demoActions.approveMe}>Demo: odobri nalog</Button>
  </Block>
</Page>
