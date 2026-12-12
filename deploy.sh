#!/bin/bash
# Build command on Vercel and Railway. Production builds deploy the Convex
# functions first (needs CONVEX_DEPLOY_KEY); previews only build the site.

if [ "$VERCEL_ENV" = "production" ] || [ "$RAILWAY_ENVIRONMENT_NAME" = "production" ]; then
  pnpm dlx convex deploy --cmd 'pnpm run build'
else
  pnpm run build
fi
