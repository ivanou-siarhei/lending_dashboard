# Lending Risk Dashboard

React dashboard for simulating and inspecting lending positions across Aave v3, Fluid, and Morpho Blue.

## Development

```bash
npm install
npm run dev
```

The Vite development server runs the same-origin API middleware used by the frontend.

## Production

```bash
npm run build
npm start
```

`npm run build` creates the frontend in `dist/` and bundles the production Express server as `server.js`. The server hosts both the SPA and these cached API routes:

- `/api/llama/*`
- `/api/morpho/*`
- `/api/fluid/*`

Deploy `server.js`, `dist/`, and production dependencies together. Set `PORT` when required by the hosting provider.

## Morpho Access

The public Morpho API is keyless but may block some server regions. In that case, deploy the server in a supported region or configure enterprise access:

```env
MORPHO_API_KEY=your_api_key
MORPHO_API_URL=https://private.api.morpho.org/graphql
```

The frontend falls back to bundled Morpho market snapshots when the upstream API is unavailable.

## Railway Deployment

The checked-in `railway.json` configures Railpack, `npm run build`, `npm start`, `/health`, restart behavior, and one EU West replica.

```bash
npx @railway/cli login
npx @railway/cli init
npx @railway/cli up
npx @railway/cli domain
```

After deployment, verify:

```text
GET https://<railway-domain>/health
GET https://<railway-domain>/api/morpho/markets?chainId=1
```

## Validation

```bash
npm run lint
npm test
npm run build
```

Run the opt-in live Morpho schema check from a deployment region with API access:

```bash
MORPHO_LIVE_TEST=1 npm run test:morpho-live
```

On Windows PowerShell:

```powershell
$env:MORPHO_LIVE_TEST='1'; npm run test:morpho-live
```
