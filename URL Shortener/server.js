require('dotenv').config();
const crypto = require('crypto');
const express = require('express');
const path = require('path');
const Url = require('./urlModel');

const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL; // e.g. https://sho.rt (falls back to request host)

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const CODE_LENGTH = 7;
const MAX_RETRIES = 5;

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Random base62 code (62^7 ≈ 3.5 trillion combinations)
function generateCode(length = CODE_LENGTH) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }
  return code;
}

// Accept only well-formed http/https URLs
function isValidHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function baseUrl(req) {
  return (BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
}

function sendError(res, err) {
  console.error(err);
  if (err && err.code === 'PGRST205') {
    return res.status(503).json({
      error: "Database table 'public.urls' not found. Run supabase/schema.sql in Supabase SQL Editor.",
    });
  }
  const status = err && err.statusCode ? err.statusCode : 500;
  const message = status === 503 ? err.message : 'Internal server error';
  return res.status(status).json({ error: message });
}

// ---------- API ----------

// Create a short URL
app.post('/api/shorten', async (req, res) => {
  try {
    const { longUrl } = req.body || {};

    if (typeof longUrl !== 'string' || !isValidHttpUrl(longUrl.trim())) {
      return res.status(400).json({ error: 'Provide a valid http(s) URL in "longUrl".' });
    }
    const cleanUrl = longUrl.trim();

    // Reuse the existing short code if this URL was already shortened
    const existing = await Url.findByLongUrl(cleanUrl);
    if (existing) {
      return res.json({
        shortCode: existing.shortCode,
        shortUrl: `${baseUrl(req)}/${existing.shortCode}`,
        longUrl: existing.longUrl,
      });
    }

    // Create a new one; retry on the (very rare) Postgres unique_violation (23505)
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const doc = await Url.createShortUrl({ shortCode: generateCode(), longUrl: cleanUrl });
        return res.status(201).json({
          shortCode: doc.shortCode,
          shortUrl: `${baseUrl(req)}/${doc.shortCode}`,
          longUrl: doc.longUrl,
        });
      } catch (err) {
        if (err.code !== '23505') throw err;
      }
    }
    return res.status(500).json({ error: 'Could not generate a unique code. Try again.' });
  } catch (err) {
    return sendError(res, err);
  }
});

// Stats for a short code
app.get('/api/stats/:code', async (req, res) => {
  try {
    const doc = await Url.findByShortCode(req.params.code);
    if (!doc) return res.status(404).json({ error: 'Short URL not found' });
    return res.json({
      shortCode: doc.shortCode,
      longUrl: doc.longUrl,
      clicks: doc.clicks,
      createdAt: doc.createdAt,
    });
  } catch (err) {
    return sendError(res, err);
  }
});

// Recent shortened URLs
app.get('/api/recent', async (req, res) => {
  try {
    const docs = await Url.getRecentUrls(10);
    const results = docs.map((doc) => ({
      shortCode: doc.shortCode,
      shortUrl: `${baseUrl(req)}/${doc.shortCode}`,
      longUrl: doc.longUrl,
      clicks: doc.clicks,
      createdAt: doc.createdAt,
    }));
    return res.json(results);
  } catch (err) {
    return sendError(res, err);
  }
});

app.get('/health', (_req, res) =>
  res.json({
    status: 'ok',
    database: 'supabase',
    configured: Url.hasSupabaseConfig(),
  })
);

// ---------- Redirect ----------
app.get('/:code', async (req, res) => {
  try {
    if (req.params.code === 'favicon.ico') {
      return res.status(204).end();
    }
    const doc = await Url.incrementClicksAndGet(req.params.code);
    if (!doc) return res.status(404).json({ error: 'Short URL not found' });
    return res.redirect(302, doc.longUrl);
  } catch (err) {
    return sendError(res, err);
  }
});

// ---------- Start ----------
async function start() {
  if (Url.hasSupabaseConfig()) {
    try {
      await Url.verifyConnection();
      console.log('Supabase connected');
    } catch (err) {
      console.error('Supabase connection check failed:', err.message);
      console.error('Ensure public.urls exists by running supabase/schema.sql in Supabase SQL Editor.');
    }
  } else {
    console.warn('Supabase credentials not set. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.');
  }

  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

if (require.main === module) {
  start();
}

module.exports = app;
