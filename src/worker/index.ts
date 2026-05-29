import { SAVE_VERSION } from "../game/state/initialState";

type Env = {
  ASSETS: Fetcher;
  DB?: D1Database;
};

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return json({ ok: true, service: "grid-brave", saveVersion: SAVE_VERSION });
    }

    if (url.pathname === "/api/config") {
      return json({
        saveVersion: SAVE_VERSION,
        maintenance: false,
        offlineRewardMaxHours: 6,
        cloudSaveEnabled: Boolean(env.DB)
      });
    }

    if (url.pathname === "/api/cloud-save") {
      return handleCloudSave(request, env);
    }

    if (url.pathname === "/api/leaderboard") {
      return handleLeaderboard(request, env);
    }

    return env.ASSETS.fetch(request);
  }
};

async function handleCloudSave(request: Request, env: Env): Promise<Response> {
  if (!env.DB) return json({ error: "D1 is not configured" }, 501);

  const url = new URL(request.url);
  const userId = url.searchParams.get("userId");
  if (!userId) return json({ error: "userId is required" }, 400);

  if (request.method === "GET") {
    const row = await env.DB.prepare("SELECT save_json, save_version, updated_at FROM cloud_saves WHERE user_id = ?")
      .bind(userId)
      .first<{ save_json: string; save_version: number; updated_at: number }>();
    if (!row) return json({ save: null });
    return json({ save: JSON.parse(row.save_json), version: row.save_version, updatedAt: row.updated_at });
  }

  if (request.method === "PUT") {
    const body = await request.json<unknown>();
    const now = Date.now();
    await env.DB.prepare(
      `INSERT INTO cloud_saves (user_id, save_json, save_version, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         save_json = excluded.save_json,
         save_version = excluded.save_version,
         updated_at = excluded.updated_at`
    )
      .bind(userId, JSON.stringify(body), SAVE_VERSION, now)
      .run();
    return json({ ok: true, updatedAt: now });
  }

  return methodNotAllowed(["GET", "PUT"]);
}

async function handleLeaderboard(request: Request, env: Env): Promise<Response> {
  if (!env.DB) return json({ error: "D1 is not configured" }, 501);

  const url = new URL(request.url);
  const boardId = url.searchParams.get("boardId") ?? "common_stage";

  if (request.method === "GET") {
    const rows = await env.DB.prepare(
      "SELECT user_id, score, payload_json, updated_at FROM leaderboard_scores WHERE board_id = ? ORDER BY score DESC LIMIT 100"
    )
      .bind(boardId)
      .all<{ user_id: string; score: number; payload_json: string; updated_at: number }>();
    return json({
      boardId,
      entries: rows.results.map((row) => ({
        userId: row.user_id,
        score: row.score,
        payload: JSON.parse(row.payload_json),
        updatedAt: row.updated_at
      }))
    });
  }

  if (request.method === "PUT") {
    const body = await request.json<{ userId?: string; score?: number; payload?: unknown }>();
    if (!body.userId || typeof body.score !== "number") return json({ error: "userId and score are required" }, 400);
    const now = Date.now();
    await env.DB.prepare(
      `INSERT INTO leaderboard_scores (user_id, board_id, score, payload_json, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, board_id) DO UPDATE SET
         score = MAX(score, excluded.score),
         payload_json = excluded.payload_json,
         updated_at = excluded.updated_at`
    )
      .bind(body.userId, boardId, Math.floor(body.score), JSON.stringify(body.payload ?? {}), now)
      .run();
    return json({ ok: true, updatedAt: now });
  }

  return methodNotAllowed(["GET", "PUT"]);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function methodNotAllowed(methods: string[]): Response {
  return new Response("Method Not Allowed", {
    status: 405,
    headers: {
      Allow: methods.join(", ")
    }
  });
}
