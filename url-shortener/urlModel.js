const { createClient } = require('@supabase/supabase-js');

const TABLE = 'urls';

const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseKey = (
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  ''
).trim();

function hasSupabaseConfig() {
  return Boolean(
    supabaseUrl &&
      supabaseKey &&
      /^https?:\/\//i.test(supabaseUrl) &&
      !supabaseUrl.includes('your-project-id') &&
      !supabaseKey.includes('your-supabase-')
  );
}

const supabase = hasSupabaseConfig()
  ? createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

function requireClient() {
  if (!supabase) {
    const err = new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.');
    err.statusCode = 503;
    throw err;
  }
  return supabase;
}

function toDto(row) {
  if (!row) return null;
  return {
    shortCode: row.short_code,
    longUrl: row.long_url,
    clicks: Number(row.clicks || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function verifyConnection() {
  const client = requireClient();
  const { error } = await client.from(TABLE).select('short_code').limit(1);
  if (error) throw error;
}

async function findByLongUrl(longUrl) {
  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .select('short_code, long_url, clicks, created_at, updated_at')
    .eq('long_url', longUrl)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return toDto(data);
}

async function findByShortCode(shortCode) {
  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .select('short_code, long_url, clicks, created_at, updated_at')
    .eq('short_code', shortCode)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return toDto(data);
}

async function createShortUrl({ shortCode, longUrl }) {
  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .insert({ short_code: shortCode, long_url: longUrl })
    .select('short_code, long_url, clicks, created_at, updated_at')
    .single();

  if (error) throw error;
  return toDto(data);
}

async function getRecentUrls(limit = 10) {
  const client = requireClient();
  const { data, error } = await client
    .from(TABLE)
    .select('short_code, long_url, clicks, created_at, updated_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data || []).map(toDto);
}

async function incrementClicksAndGet(shortCode) {
  const client = requireClient();
  const { data, error } = await client.rpc('increment_url_clicks', { p_code: shortCode });

  if (!error) {
    const row = Array.isArray(data) ? data[0] : data;
    return toDto(row);
  }

  // Fallback if increment_url_clicks RPC has not been created yet
  if (error.code === 'PGRST202' || /increment_url_clicks/i.test(error.message || '')) {
    const existing = await findByShortCode(shortCode);
    if (!existing) return null;
    const { data: updated, error: updateErr } = await client
      .from(TABLE)
      .update({ clicks: existing.clicks + 1, updated_at: new Date().toISOString() })
      .eq('short_code', shortCode)
      .select('short_code, long_url, clicks, created_at, updated_at')
      .single();

    if (updateErr) throw updateErr;
    return toDto(updated);
  }

  throw error;
}

module.exports = {
  hasSupabaseConfig,
  verifyConnection,
  findByLongUrl,
  findByShortCode,
  createShortUrl,
  getRecentUrls,
  incrementClicksAndGet,
};
