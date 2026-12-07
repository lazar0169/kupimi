<script lang="ts">
  import {
    Block,
    BlockFooter,
    Button,
    List,
    ListInput,
    Page,
    Preloader,
    Segmented,
    SegmentedButton,
  } from 'konsta/svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { connection, store } from '$lib/data';

  let mode = $state<'login' | 'register'>('login');
  let name = $state('');
  let email = $state('');
  let password = $state('');
  let showPassword = $state(false);
  let error = $state<string | null>(null);
  let busy = $state(false);

  const valid = $derived(
    email.includes('@') && password.length > 0 && (mode === 'login' || name.trim().length > 0),
  );

  async function submit(e?: Event) {
    e?.preventDefault();
    if (!valid || busy) return;
    busy = true;
    error =
      mode === 'login' ? await store.signIn(email, password) : await store.signUp(name, email, password);
    busy = false;
  }

  function setMode(m: 'login' | 'register') {
    mode = m;
    error = null;
  }
</script>

<Page>
  <div class="pt-[calc(var(--k-safe-area-top)+56px)] text-center">
    <img
      src="{import.meta.env.BASE_URL}favicon.svg"
      alt=""
      class="mx-auto mb-4 size-20 rounded-[22px] shadow-lg"
    />
    <h1 class="text-[28px] font-bold tracking-tight">Kupimi</h1>
    <p class="mt-1 text-[15px] text-label-secondary">Zajednička lista za kupovinu</p>
  </div>

  <Block class="mt-8! mb-4!">
    <Segmented strong rounded>
      <SegmentedButton active={mode === 'login'} onclick={() => setMode('login')}>Prijava</SegmentedButton>
      <SegmentedButton active={mode === 'register'} onclick={() => setMode('register')}>
        Registracija
      </SegmentedButton>
    </Segmented>
  </Block>

  <form onsubmit={submit}>
    <List strong inset class="my-4!">
      {#if mode === 'register'}
        <ListInput
          label="Ime"
          type="text"
          placeholder="Kako da vas zovemo"
          bind:value={name}
          autocomplete="name"
        />
      {/if}
      <ListInput
        label="Email"
        type="email"
        placeholder="ime@primer.rs"
        bind:value={email}
        autocomplete="email"
        autocapitalize="off"
        inputmode="email"
      />
      <!-- Own input so the show/hide button sits inside the field, where Konsta puts its clear button. -->
      <ListInput label="Lozinka" inputId="password">
        {#snippet input()}
          <input
            id="password"
            class="block h-10 w-full appearance-none bg-transparent pr-10 text-base focus:outline-none"
            type={showPassword ? 'text' : 'password'}
            placeholder={mode === 'register' ? 'Bar 8 znakova' : 'Lozinka'}
            bind:value={password}
            autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
            autocapitalize="off"
            spellcheck="false"
          />
          <button
            type="button"
            class="absolute top-1/2 right-0 grid size-10 -translate-y-1/2 place-items-center text-label-secondary"
            aria-label={showPassword ? 'Sakrij lozinku' : 'Prikaži lozinku'}
            aria-pressed={showPassword}
            onclick={() => (showPassword = !showPassword)}
          >
            <Icon name={showPassword ? 'eye-off' : 'eye'} class="size-5" />
          </button>
        {/snippet}
      </ListInput>
    </List>
    {#if error}
      <BlockFooter class="text-danger!">{error}</BlockFooter>
    {/if}

    <Block>
      <Button large rounded type="submit" disabled={!valid || busy || !connection.online}>
        {#if busy}<Preloader class="mr-2 size-5 text-white" />{/if}
        {mode === 'login' ? 'Prijavi se' : 'Napravi nalog'}
      </Button>
    </Block>
  </form>
</Page>
