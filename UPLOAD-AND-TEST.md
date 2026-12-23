# Ton Race custom-room test build

This ZIP contains BOTH the game and Cloudflare backend. Deploy together so WebSockets use the same origin. Existing chatgpt.site preview is unchanged.

## Website-only deployment
1. Extract this ZIP. Create a private GitHub repository through github.com.
2. Use Add file > Upload files. Upload `dist/`, `server/`, `package.json`, and `wrangler.jsonc` to the repository root, preserving folders. Do not upload the ZIP itself, node_modules, or .git. GitHub accepts individual files up to 25 MB through its website; preview MP4 files are below this limit.
3. Cloudflare dashboard > Workers & Pages > Create application > Import GitHub repository. Select that repository.
4. Worker name: `ton-race-custom` (must match wrangler.jsonc).
5. Root directory: repository root. Build command: leave blank. Deploy command: `npx wrangler deploy`.
6. Save and Deploy. The configuration creates the ROOMS Durable Object binding and SQLite class migration automatically.
7. Open the resulting HTTPS workers.dev address. Use THIS address for every player; not the older ChatGPT preview.

If this Worker already exists, connect its Git repository under Settings > Builds. Keep its existing name and migration history. Do not replace an unrelated Worker's configuration.

## Test with two devices or browser profiles
1. Host chooses CUSTOM, map, maximum players (2–15), and rounds.
2. Click CUSTOM ROOMS, then CREATE ROOM. Share the displayed 10-character code privately.
3. Guest opens the same workers.dev URL, chooses CUSTOM > CUSTOM ROOMS, enters code, then JOIN ROOM.
4. Host sees names and clicks START ROUND. Host may start with 2 players even if capacity is higher. No bots fill empty slots.
5. Everyone receives the same map, three-second countdown, pickups, trails, eliminations and sudden death. The server validates controls and owns physics; clients cannot submit positions.
6. After elimination, choose SPECTATE RIDERS. After the round, PLAY AGAIN returns to lobby. Host starts the next round. Scores appear in the lobby. After the selected rounds, leave and create a new room.
7. Leaving/disconnecting eliminates that rider. Host transfers to the next connected player. No reconnect in this initial test. Online public matchmaking remains disabled.

## Optional local commands
npm install
npm run dev
npm run deploy

## Verification and limits
Automated simulation and room-rule tests plus syntax checks are included (`npm test`). Cloudflare deployment and two-device WebSocket gameplay have NOT been tested here. Verify these before CrazyGames submission.

This is a multiplayer performance test, not a production networking release. Server simulates 60 Hz, sends full state at 10 Hz. No client prediction or snapshot interpolation yet; remote steering can feel delayed. Start with 2 players before testing 6/10/15. Full trail snapshots and continuously active rooms can consume significant bandwidth/compute. Cloudflare plan limits apply. Room state is memory-only and can reset on deployment or server eviction. Room codes are access tokens; do not share publicly. Rate limiting, reconnect, matchmaking and durable match recovery need further work.

Only upload this package to your own Cloudflare Worker. No ad revenue or CrazyGames approval is implied.
