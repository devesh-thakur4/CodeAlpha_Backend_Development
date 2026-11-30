# URL Shortener (Express.js + Supabase)

Self-hosted URL shortener powered by Express.js, Supabase (PostgreSQL), and a redesigned vanilla frontend.

## Setup

1. Create a Supabase project at supabase.com and run `supabase/schema.sql` in the **SQL Editor** to create `public.urls` and the `increment_url_clicks` function.
2. Install dependencies and configure `.env`:

```bash
npm install
cp env.example .env     # set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
npm run dev             # or: npm start
```

Requires Node 18+ and a Supabase project.

## API

### `POST /api/shorten`
```bash
curl -X POST http://localhost:3000/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"longUrl": "https://example.com/some/very/long/path"}'
```
Response:
```json
{
  "shortCode": "aB3xK9z",
  "shortUrl": "http://localhost:3000/aB3xK9z",
  "longUrl": "https://example.com/some/very/long/path"
}
```
- `400` if the URL is missing or not a valid http(s) URL
- Shortening the same URL twice returns the same short code

### `GET /:code`
Redirects (302) to the original URL and increments the click counter atomically in Supabase. `404` if the code doesn't exist.

### `GET /api/stats/:code`
Returns the original URL, click count, and creation time.

### `GET /api/recent`
Returns up to 10 most recently shortened links.

## How it works
- Short code: 7 random base62 characters (`crypto.randomInt`)
- Supabase (`public.urls`) stores `{ id, short_code, long_url, clicks, created_at, updated_at }`
- `short_code` has a unique constraint; on the rare collision (`23505`), the server retries up to 5 times with a new code
