// Vercel server function: tells the page where EasyFit's accounts live (Supabase).
// Set SUPABASE_URL and SUPABASE_ANON_KEY in Vercel. The publishable key (or the old anon key) is made to be used in the
// browser: what each person can do is decided by Supabase, not by keeping this key secret. A secret key is never sent.
//
// GET /api/config → { url, anon }, {} when accounts are not set up yet, or { problem } (see api/_supabase.js).
import { readKeys } from './_supabase.js';

export function GET() {
  return new Response(JSON.stringify(readKeys()), {
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}
