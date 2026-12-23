// Safe canonical redirect: sends browser HTML visits on workers.dev -> https://tonrace.games/
// Preserves /health, /match, /custom, /room/* and WebSocket connections!
const url = new URL(req.url);
if (
  url.hostname === "tonrace.faiazelahee.workers.dev" &&
  req.method === "GET" &&
  !api &&
  req.headers.get("Upgrade")?.toLowerCase() !== "websocket" &&
  (req.headers.get("Accept") || "").includes("text/html")
) {
  const dest = new URL(url.pathname + url.search, "https://tonrace.games");
  return Response.redirect(dest.toString(), 308);
}
