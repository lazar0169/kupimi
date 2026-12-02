/** The only module UI code may import for data. */
import { Store } from './store.svelte';
import { SupabaseBackend } from './supabase';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set (see README)');

export const store = new Store(new SupabaseBackend(url, key));
export { connection } from './connection.svelte';
export type { AddResult, ItemEdit, Phase, UndoNotice, WriteError } from './store.svelte';
export type { Item, List, Member, Profile, Purchase } from './types';
