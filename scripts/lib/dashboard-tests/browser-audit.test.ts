import assert from "node:assert/strict";
import test from "node:test";
import { isGitHubRateLimit } from "../../../src/rate-limit.js";
import worker from "../../../worker/index.js";
import {
  fixtureOrigin,
  fixtureRequest,
  githubAccessRouteRecords,
  kvStore,
  refreshAuditEvents,
  webhookSignature,
} from "../dashboard-test-harness.js";

test("browser rate-limit detection covers HTTP and cached GitHub quota failures", () => {
  assert.equal(isGitHubRateLimit(429), true);
  assert.equal(isGitHubRateLimit(403, "API rate limit exceeded"), true);
  assert.equal(isGitHubRateLimit(200, "shared GitHub quota paused until reset"), true);
  assert.equal(
    isGitHubRateLimit(200, "Repository detail is cache-only while shared GitHub quota recovers."),
    true,
  );
  assert.equal(isGitHubRateLimit(500, "dashboard fetch failed"), false);
  assert.equal(isGitHubRateLimit(200, "shared quota · 4,812 left"), false);
});

test("worker rejects client timing beacons from a mismatched Origin or Host", async () => {
  const cache = kvStore();
  const waits: Array<Promise<unknown>> = [];
  const ctx = { waitUntil: (promise: Promise<unknown>) => waits.push(promise) };
  const env = { DASHBOARD_CACHE: cache };
  const body = JSON.stringify({
    source: "fetch",
    cacheState: "ok",
    totalMs: 10,
  });

  const mismatchedOrigin = await worker.fetch(
    fixtureRequest("/api/_client-timing", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body,
    }),
    env,
    ctx,
  );
  assert.equal(mismatchedOrigin.status, 403);

  const mismatchedHost = await worker.fetch(
    fixtureRequest("/api/_client-timing", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "evil.example",
      },
      body,
    }),
    env,
    ctx,
  );
  assert.equal(mismatchedHost.status, 403);

  const matchingHost = await worker.fetch(
    fixtureRequest("/api/_client-timing", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: fixtureOrigin,
        host: new URL(fixtureOrigin).host,
      },
      body,
    }),
    env,
    ctx,
  );
  assert.equal(matchingHost.status, 202);
  await Promise.all(waits);
  assert.equal((await refreshAuditEvents(cache)).length, 1);
});

test("worker rejects owner refresh POSTs from a mismatched Origin or Host", async () => {
  const originalFetch = globalThis.fetch;
  let githubCalls = 0;
  globalThis.fetch = async () => {
    githubCalls += 1;
    throw new Error("github should not be called");
  };
  try {
    const env = { DASHBOARD_CACHE: kvStore() };
    const ctx = { waitUntil: () => undefined };

    const mismatchedOrigin = await worker.fetch(
      fixtureRequest("/api/owner", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
      env,
      ctx,
    );
    assert.equal(mismatchedOrigin.status, 403);
    assert.equal(githubCalls, 0);

    const mismatchedHost = await worker.fetch(
      fixtureRequest("/api/owner", {
        method: "POST",
        headers: { host: "evil.example" },
      }),
      env,
      ctx,
    );
    assert.equal(mismatchedHost.status, 403);
    assert.equal(githubCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("worker rejects admin scheduler POSTs from a mismatched Origin or Host", async () => {
  const originalFetch = globalThis.fetch;
  let githubCalls = 0;
  globalThis.fetch = async () => {
    githubCalls += 1;
    throw new Error("github should not be called");
  };
  try {
    const env = { DASHBOARD_CACHE: kvStore() };
    const ctx = { waitUntil: () => undefined };

    const mismatchedOrigin = await worker.fetch(
      fixtureRequest("/api/admin/scheduler/run", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
      env,
      ctx,
    );
    assert.equal(mismatchedOrigin.status, 403);
    assert.equal(githubCalls, 0);

    const mismatchedHost = await worker.fetch(
      fixtureRequest("/api/admin/scheduler/run", {
        method: "POST",
        headers: { host: "evil.example" },
      }),
      env,
      ctx,
    );
    assert.equal(mismatchedHost.status, 403);
    assert.equal(githubCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("worker rejects profile POSTs from a mismatched Origin or Host", async () => {
  const env = { DASHBOARD_CACHE: kvStore() };
  const ctx = { waitUntil: () => undefined };
  const body = JSON.stringify({ includeRepos: ["openclaw/peekaboo"] });

  const mismatchedOrigin = await worker.fetch(
    fixtureRequest("/api/profile/steipete", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body,
    }),
    env,
    ctx,
  );
  assert.equal(mismatchedOrigin.status, 403);
  assert.deepEqual(await mismatchedOrigin.json(), { error: "forbidden" });

  const mismatchedHost = await worker.fetch(
    fixtureRequest("/api/profile/steipete", {
      method: "POST",
      headers: { "content-type": "application/json", host: "evil.example" },
      body,
    }),
    env,
    ctx,
  );
  assert.equal(mismatchedHost.status, 403);
  assert.deepEqual(await mismatchedHost.json(), { error: "forbidden" });
});

test("worker rejects audience backfill POSTs from a mismatched Origin or Host", async () => {
  const originalFetch = globalThis.fetch;
  let githubCalls = 0;
  globalThis.fetch = async () => {
    githubCalls += 1;
    throw new Error("github should not be called");
  };
  try {
    const env = { DASHBOARD_CACHE: kvStore() };
    const ctx = { waitUntil: () => undefined };

    const mismatchedOrigin = await worker.fetch(
      fixtureRequest("/api/repos/acme/releasebar/audience/backfill", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
      env,
      ctx,
    );
    assert.equal(mismatchedOrigin.status, 403);
    assert.deepEqual(await mismatchedOrigin.json(), { error: "forbidden" });
    assert.equal(githubCalls, 0);

    const mismatchedHost = await worker.fetch(
      fixtureRequest("/api/repos/acme/releasebar/audience/backfill", {
        method: "POST",
        headers: { host: "evil.example" },
      }),
      env,
      ctx,
    );
    assert.equal(mismatchedHost.status, 403);
    assert.deepEqual(await mismatchedHost.json(), { error: "forbidden" });
    assert.equal(githubCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("worker authenticates GitHub webhooks by HMAC, not Origin or Host", async () => {
  const env = { GITHUB_WEBHOOK_SECRET: "webhook-secret" };
  const ctx = { waitUntil: () => undefined };
  const pingBody = JSON.stringify({ zen: "hmac-only" });
  const pingHeaders = {
    "content-type": "application/json",
    "x-github-event": "ping",
    "x-github-delivery": "delivery-ping",
  };

  const mismatchedOriginUnsigned = await worker.fetch(
    fixtureRequest("/api/github/webhook", {
      method: "POST",
      headers: { ...pingHeaders, origin: "https://evil.example" },
      body: pingBody,
    }),
    env,
    ctx,
  );
  assert.equal(mismatchedOriginUnsigned.status, 401);
  assert.deepEqual(await mismatchedOriginUnsigned.json(), { error: "invalid signature" });

  const mismatchedHostUnsigned = await worker.fetch(
    fixtureRequest("/api/github/webhook", {
      method: "POST",
      headers: { ...pingHeaders, host: "evil.example" },
      body: pingBody,
    }),
    env,
    ctx,
  );
  assert.equal(mismatchedHostUnsigned.status, 401);
  assert.deepEqual(await mismatchedHostUnsigned.json(), { error: "invalid signature" });

  const signature = await webhookSignature("webhook-secret", pingBody);
  const mismatchedOriginSigned = await worker.fetch(
    fixtureRequest("/api/github/webhook", {
      method: "POST",
      headers: {
        ...pingHeaders,
        origin: "https://evil.example",
        "x-hub-signature-256": signature,
      },
      body: pingBody,
    }),
    env,
    ctx,
  );
  assert.equal(mismatchedOriginSigned.status, 200);
  assert.deepEqual(await mismatchedOriginSigned.json(), { ok: true });

  const mismatchedHostSigned = await worker.fetch(
    fixtureRequest("/api/github/webhook", {
      method: "POST",
      headers: {
        ...pingHeaders,
        host: "evil.example",
        "x-hub-signature-256": signature,
      },
      body: pingBody,
    }),
    env,
    ctx,
  );
  assert.equal(mismatchedHostSigned.status, 200);
  assert.deepEqual(await mismatchedHostSigned.json(), { ok: true });
});

test("worker records client dashboard timing beacons in audit log", async () => {
  const cache = kvStore();
  const waits: Array<Promise<unknown>> = [];
  const response = await worker.fetch(
    fixtureRequest("/api/_client-timing", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        route: "dashboard",
        source: "fetch",
        path: "/steipete",
        apiPath: "/api/steipete",
        attempt: 0,
        httpStatus: 200,
        cacheState: "stale",
        headerMs: 42.4,
        bodyMs: 3.2,
        renderMs: 17.8,
        totalMs: 63.4,
        navigationTtfbMs: 91.2,
        projects: 58,
        scanned: 12,
        limit: 200,
        done: false,
      }),
    }),
    { DASHBOARD_CACHE: cache },
    { waitUntil: (promise) => waits.push(promise) },
  );

  assert.equal(response.status, 202);
  await Promise.all(waits);
  const [event] = await refreshAuditEvents(cache);
  assert.equal(event?.event, "client_dashboard_timing");
  assert.equal(event?.source, "browser");
  assert.equal(event?.reason, "fetch");
  assert.equal(event?.status, "stale");
  assert.equal(event?.durationMs, 63);
  assert.equal(event?.projects, 58);
  assert.equal(event?.scanned, 12);
  assert.equal(event?.limit, 200);
  assert.equal(event?.done, false);
  assert.match(event?.detail ?? "", /path=\/steipete/);
  assert.match(event?.detail ?? "", /headerMs=42/);
  assert.match(event?.detail ?? "", /navTtfbMs=91/);
});

test("worker stores GitHub access counters and cached owner identity", async () => {
  const backingCache = kvStore();
  let releaseAuditWrites: () => void = () => undefined;
  const auditWriteGate = new Promise<void>((resolve) => {
    releaseAuditWrites = resolve;
  });
  const cache = {
    ...backingCache,
    async put(key: string, value: string) {
      if (key.startsWith("github:access:")) await auditWriteGate;
      await backingCache.put(key, value);
    },
  };
  const originalFetch = globalThis.fetch;
  const originalRandom = Math.random;
  const waits: Array<Promise<unknown>> = [];
  try {
    Math.random = () => 0;
    globalThis.fetch = async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/users/owner") {
        return Response.json(
          {
            login: "owner",
            type: "User",
            avatar_url: "https://github.com/owner.png",
            html_url: "https://github.com/owner",
          },
          {
            headers: {
              "x-ratelimit-remaining": "4999",
              "x-ratelimit-resource": "core",
            },
          },
        );
      }
      if (url.pathname === "/graphql") {
        return Response.json(
          {
            data: {
              repositoryOwner: {
                __typename: "User",
                repositories: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [],
                },
              },
            },
          },
          {
            headers: {
              "x-ratelimit-remaining": "4998",
              "x-ratelimit-resource": "graphql",
            },
          },
        );
      }
      throw new Error(`unexpected ${url.pathname}`);
    };

    let foregroundTimeout: ReturnType<typeof setTimeout> | undefined;
    const response = await Promise.race([
      worker.fetch(
        fixtureRequest("/api/owner"),
        { DASHBOARD_CACHE: cache, GITHUB_TOKEN: "token" },
        { waitUntil: (promise) => waits.push(promise) },
      ),
      new Promise<never>((_resolve, reject) => {
        foregroundTimeout = setTimeout(
          () => reject(new Error("foreground response waited for GitHub audit KV")),
          1000,
        );
      }),
    ]);
    if (foregroundTimeout) clearTimeout(foregroundTimeout);

    assert.equal(response.status, 200);
    releaseAuditWrites();
    await Promise.all(waits);
    const owner = JSON.parse((await cache.get("owner:v1:owner")) ?? "{}") as {
      login?: string;
    };
    assert.equal(owner.login, "owner");
    const records = await githubAccessRouteRecords(cache);
    assert.ok(
      records.some(
        (record) =>
          record.area === "dashboard" &&
          record.source === "shared" &&
          record.route === "users/:owner",
      ),
    );
    assert.ok(
      records.some(
        (record) =>
          record.area === "dashboard" &&
          record.source === "shared" &&
          record.route === "graphql/ReleaseBarOwnerRepos.metadata",
      ),
    );
  } finally {
    releaseAuditWrites();
    Math.random = originalRandom;
    globalThis.fetch = originalFetch;
  }
});
