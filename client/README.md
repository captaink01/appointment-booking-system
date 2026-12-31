# Bookly web client

React 19, React Router 7, TypeScript, Luxon and Vite. See the [root instructions](../README.md) to start the app. The Vite proxy uses `API_PROXY_TARGET` for local development and preview. [Vercel rewrites](vercel.json) serve the API under the frontend origin in production. No database passwords or owner credentials belong in this package.

## Where to start

- [App](src/App.tsx) selects guest, client and owner routes. The API checks authorization independently.
- [Session provider](src/auth/AuthContext.tsx) restores sign-in before routing. The two [API](src/api/client.ts) and [sample](src/api/demo.ts) implementations share a TypeScript interface. Demo data is fictional, local and resettable.
- [Booking](src/pages/Book.tsx) displays times in the configured studio timezone. [useLoad](src/api/useLoad.ts) discards stale responses when a visitor changes dates quickly.
- [Dashboard](src/pages/owner/OwnerOverview.tsx) shows day and week views. Choose a day in the week view to manage individual requests. The weekly grid scrolls horizontally on small screens.
- Themes follow the operating system until changed with the sun or moon. Browser storage keeps the selection.

Run `npm run lint`, `npm test` and `npm run build` here. The [browser tests](e2e/bookly.spec.ts) use the built files and the local API sandbox. Set `SCREENSHOTS` to an output directory when running `npm run e2e` to capture the example screens. Use `CHROMIUM_PATH` to specify an existing Chromium executable.

## Assets

Gallery photographs are served locally from Unsplash under the [Unsplash License](https://unsplash.com/license). Original sources include the [barber](https://images.unsplash.com/photo-1503951914875-452162b0f3f1), [studio](https://images.unsplash.com/photo-1585747860715-2ba37e788b70) and [tools](https://images.unsplash.com/photo-1621605815971-fbc98d665033). Manrope and Instrument Serif are bundled through Fontsource. Icons are from Lucide.
