<script lang="ts">
  import { Block, Button, Page, Preloader } from 'konsta/svelte';
  import { connection, store } from '$lib/data';
</script>

<Page class="flex flex-col items-center justify-center">
  <img src="{import.meta.env.BASE_URL}favicon.svg" alt="" class="mb-6 size-20 rounded-[22px] shadow-lg" />
  {#if connection.online}
    <Preloader />
  {:else}
    <Block class="text-center">
      <p class="text-[17px] font-semibold">Nema interneta</p>
      <p class="mt-1 text-[15px] text-label-secondary">
        Na ovom uređaju još nema sačuvanih podataka. Učitaće se čim se veza vrati.
      </p>
      <Button clear inline class="mt-4" onclick={() => store.refresh()}>Pokušaj ponovo</Button>
    </Block>
  {/if}
</Page>
