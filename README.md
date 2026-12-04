# Workroo Job Progress

Static React + TypeScript web application for tracking vehicle service progress with Workroo, designed for Amazon S3 + CloudFront hosting.

## Development

```sh
npm install
npm run dev
```

## Build for Amazon S3

```sh
npm run build
```

Upload the generated `dist/` directory to your S3 bucket (and invalidate CloudFront if configured).

## Checks

```sh
npm test
npm run lint
```

## Temporary Netlify Testing Proxy (`public/_redirects` — Remove Before Production)

`public/_redirects` defines two Netlify rewrite rules for temporary testing without cross-origin `OPTIONS` preflight errors:

- `/proxy/dev/*` → `https://workroo-dev-env-api.23jh68hqd51w4.ap-southeast-2.cs.amazonlightsail.com/api/v0.1/:splat` (`200`)
- `/proxy/main/*` → `https://mainapi.workroo.com/api/v0.1/:splat` (`200`)

When hosted on `.netlify.app`, `src/lib/workroo-api.ts` routes API calls through `/proxy/dev` instead of hitting the API origin directly.

Before deploying to real production (S3 + CloudFront):

1. Delete `public/_redirects`.
2. Remove the `.netlify.app` `/proxy/dev` check in `src/lib/workroo-api.ts` and restore `DEFAULT_API_BASE_URL` to `https://mainapi.workroo.com/api/v0.1`.
3. Ensure your production origin (`https://progress.workroo.click` / CloudFront) is allowlisted in the backend's `CorsConfig.java`.
