// Vercel server function: tells the page where EasyFit's accounts live (Supabase).
// Set SUPABASE_URL and SUPABASE_ANON_KEY in Vercel. The anon key is a public key made to be used in the browser:
// what each person can do is decided by Supabase, not by keeping this key secret.
//
// GET /api/config → { url, anon }, or {} when accounts are not set up yet.

export function GET() {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;
  return new Response(JSON.stringify(url && anon ? { url, anon } : {}), {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' },
  });
}
