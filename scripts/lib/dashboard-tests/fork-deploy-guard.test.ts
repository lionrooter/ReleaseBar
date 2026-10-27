import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { initWasm, Resvg } from "@resvg/resvg-wasm";

const officialRepo = "steipete/ReleaseBar";
const steipeteAccountId = "de09342a728de2c25c85cc6b34d68739";

test("fork Deploy workflow cannot wrangler-deploy or smoke release.bar", async () => {
  const workflow = await readFile(".github/workflows/deploy.yml", "utf8");
  assert.match(
    workflow,
    new RegExp(
      String.raw`cloudflare:\n(?: {4}.*\n)* {4}if: github\.repository == '${officialRepo}'`,
    ),
  );
  assert.match(workflow, /if: github\.repository != 'steipete\/ReleaseBar'/);
  assert.match(workflow, /This fork must not wrangler-deploy or smoke https:\/\/release\.bar\./);
});

test("fork Monitor workflow cannot smoke release.bar", async () => {
  const workflow = await readFile(".github/workflows/monitor.yml", "utf8");
  assert.match(workflow, new RegExp(`if: github\\.repository == '${officialRepo}'`));
  assert.match(workflow, /if: github\.repository != 'steipete\/ReleaseBar'/);
});

test("Lionroot product config is not reverted to upstream defaults", async () => {
  const config = JSON.parse(await readFile("releasebar.config.json", "utf8")) as {
    title: string;
    canonicalDomain: string;
    includeUnreleased?: boolean;
    includeForks?: boolean;
    includeArchived?: boolean;
    owners: Array<{ type: string; login: string }>;
  };
  assert.equal(config.title, "Lionroot ReleaseBar");
  assert.equal(config.canonicalDomain, "releasebar.lionroot.ai");
  assert.equal(config.includeUnreleased, true);
  assert.equal(config.includeForks, false);
  assert.equal(config.includeArchived, false);
  assert.deepEqual(
    config.owners.map((owner) => `${owner.type}:${owner.login}`),
    [
      "user:lionrooter",
      "org:openclaw",
      "org:lionroot-game-dev",
      "org:fisher-family-code",
      "org:lionroot-studio",
    ],
  );
});

test("wrangler.toml stays on the Lionroot worker and OpenClaw account", async () => {
  const wrangler = await readFile("wrangler.toml", "utf8");
  assert.match(wrangler, /^name = "lionroot-releasebar"$/m);
  assert.match(wrangler, /^account_id = "91b59577e757131d68d55a471fe32aca"$/m);
  assert.doesNotMatch(wrangler, /releasedeck-api/);
  assert.doesNotMatch(wrangler, new RegExp(steipeteAccountId));
});

test("AGENTS.md deploy section cannot revert to steipete prod", async () => {
  const agents = await readFile("AGENTS.md", "utf8");
  assert.match(agents, /Worker service is `lionroot-releasebar`/);
  assert.match(agents, /Optional local Wrangler: see `docs\/lionroot-deploy\.md`\./);
  assert.match(
    agents,
    /Do not add `CLOUDFLARE_API_TOKEN` to this repository to "enable" the inherited deploy workflow\./,
  );
  assert.doesNotMatch(agents, /Cloudflare Worker service name is still `releasedeck-api`/);
  assert.doesNotMatch(
    agents,
    /Push to `main` runs `\.github\/workflows\/deploy\.yml`, then `npm exec --yes --package wrangler -- wrangler deploy`\./,
  );
  assert.doesNotMatch(agents, /Required GitHub secret: `CLOUDFLARE_API_TOKEN`\./);
  assert.doesNotMatch(
    agents,
    /Post-deploy smoke compares live JS\/CSS hashes against local `dist\/index\.html`/,
  );
});

test("lionroot-deploy notes keep inherited workflows from targeting release.bar", async () => {
  const notes = await readFile("docs/lionroot-deploy.md", "utf8");
  assert.match(notes, /wrangler\.toml` uses Worker service `lionroot-releasebar`/);
  assert.match(
    notes,
    /Push to `main` on this fork must not `wrangler deploy` or smoke `https:\/\/release\.bar`\./,
  );
  assert.match(
    notes,
    /Do not add `CLOUDFLARE_API_TOKEN` to this repository to "enable" that workflow\./,
  );
});

test("self-hosting docs cannot restore upstream releasedeck-api or main-push deploy", async () => {
  const docs = await readFile("docs/self-hosting.md", "utf8");
  assert.match(docs, /This fork's Cloudflare Worker service is `lionroot-releasebar`/);
  assert.match(
    docs,
    /Optional local Wrangler is documented in \[Lionroot deployment\]\(lionroot-deploy\.md\)/,
  );
  assert.doesNotMatch(docs, /The deployed Cloudflare service remains named `releasedeck-api`/);
  assert.doesNotMatch(docs, /Pushes to `main` run `\.github\/workflows\/deploy\.yml`\./);
  assert.doesNotMatch(
    docs,
    /smokes `\/`, `\/steipete`, `\/openclaw\/openclaw`, and `\/api\/_discover`/,
  );
});

test("self-hosting local-dev example opens a Lionroot owner, not /steipete", async () => {
  const docs = await readFile("docs/self-hosting.md", "utf8");
  assert.match(
    docs,
    /Open `http:\/\/localhost:8787\/lionrooter` or another configured owner route/,
  );
  assert.doesNotMatch(docs, /http:\/\/localhost:8787\/steipete/);
});

test("product-guide query example uses Lionroot owners, not steipete", async () => {
  const docs = await readFile("docs/product-guide.md", "utf8");
  assert.match(docs, /`owners=openclaw,lionrooter` to add public owners/);
  assert.doesNotMatch(docs, /owners=openclaw,steipete/);
});

test("README dashboard query example uses Lionroot owners, not steipete", async () => {
  const readme = await readFile("README.md", "utf8");
  assert.match(readme, /`owners=openclaw,lionrooter`/);
  assert.doesNotMatch(readme, /owners=openclaw,steipete/);
});

test("README quick start uses the Lionroot dashboard and API, not release.bar/steipete", async () => {
  const readme = await readFile("README.md", "utf8");
  assert.match(
    readme,
    /\[releasebar\.lionroot\.ai\/lionrooter\]\(https:\/\/releasebar\.lionroot\.ai\/lionrooter\)/,
  );
  assert.match(readme, /curl -fsSL https:\/\/releasebar\.lionroot\.ai\/api\/lionrooter \\/);
  assert.doesNotMatch(readme, /release\.bar\/steipete/);
  assert.doesNotMatch(readme, /release\.bar\/api\/steipete/);
});

test("README live badge, install clone, and OpenAPI use Lionroot, not release.bar", async () => {
  const readme = await readFile("README.md", "utf8");
  assert.match(
    readme,
    /\[!\[Live\]\(https:\/\/img\.shields\.io\/badge\/live-releasebar\.lionroot\.ai-6fda44\?style=flat-square\)\]\(https:\/\/releasebar\.lionroot\.ai\)/,
  );
  assert.match(
    readme,
    /The public service runs at \[releasebar\.lionroot\.ai\]\(https:\/\/releasebar\.lionroot\.ai\)/,
  );
  assert.match(readme, /git clone https:\/\/github\.com\/lionrooter\/ReleaseBar\.git/);
  assert.match(
    readme,
    /\[`\/openapi\.json`\]\(https:\/\/releasebar\.lionroot\.ai\/openapi\.json\)/,
  );
  assert.doesNotMatch(readme, /live-release\.bar/);
  assert.doesNotMatch(readme, /https:\/\/release\.bar\/openapi\.json/);
  assert.doesNotMatch(readme, /git clone https:\/\/github\.com\/steipete\/ReleaseBar\.git/);
});

test("README CI, release, and license badges point at lionrooter/ReleaseBar", async () => {
  const readme = await readFile("README.md", "utf8");
  assert.match(
    readme,
    /\[!\[CI\]\(https:\/\/img\.shields\.io\/github\/actions\/workflow\/status\/lionrooter\/ReleaseBar\/ci\.yml\?branch=main&style=flat-square&label=ci\)\]\(https:\/\/github\.com\/lionrooter\/ReleaseBar\/actions\/workflows\/ci\.yml\)/,
  );
  assert.match(
    readme,
    /\[!\[GitHub release\]\(https:\/\/img\.shields\.io\/github\/v\/release\/lionrooter\/ReleaseBar\?style=flat-square&label=release\)\]\(https:\/\/github\.com\/lionrooter\/ReleaseBar\/releases\/latest\)/,
  );
  assert.match(
    readme,
    /\[!\[License\]\(https:\/\/img\.shields\.io\/github\/license\/lionrooter\/ReleaseBar\?style=flat-square\)\]\(LICENSE\)/,
  );
  assert.doesNotMatch(readme, /workflow\/status\/steipete\/ReleaseBar\/ci\.yml/);
  assert.doesNotMatch(readme, /github\/v\/release\/steipete\/ReleaseBar/);
  assert.doesNotMatch(readme, /github\/license\/steipete\/ReleaseBar/);
});

test("API docs use the Lionroot base URL, not release.bar", async () => {
  const docs = await readFile("docs/api.md", "utf8");
  assert.match(docs, /^https:\/\/releasebar\.lionroot\.ai$/m);
  assert.match(docs, /curl -s https:\/\/releasebar\.lionroot\.ai\/api\/users\/octocat\/trust/);
  assert.doesNotMatch(docs, /https:\/\/release\.bar/);
});

test("app shell title suffix uses canonicalDomainFromEnv, not a hardcoded domain", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(source, /canonicalDomainFromEnv\(env\)/);
  assert.match(
    source,
    /<title>\$\{escapeHtml\(title\)\} · \$\{escapeHtml\(canonicalDomainFromEnv\(env\)\)\}<\/title>/,
  );
  assert.doesNotMatch(source, /· release\.bar<\/title>/);
  assert.doesNotMatch(source, /· releasebar\.lionroot\.ai<\/title>/);
});

test("app shell rewrites multiline title per request, not a baked-in title", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(source, /<title\[\\s\\S\]\*\?<\\\/title>/);
  assert.match(
    source,
    /<title>\$\{escapeHtml\(title\)\} · \$\{escapeHtml\(canonicalDomainFromEnv\(env\)\)\}<\/title>/,
  );
});

test("dashboard document.title suffix uses canonicalDomain, not a hardcoded domain", async () => {
  const source = await readFile("src/App.svelte", "utf8");
  assert.match(source, /canonicalDomain,/);
  assert.match(source, /document\.title = `\$\{label\} · \$\{canonicalDomain\}`;/);
  assert.doesNotMatch(source, /· release\.bar`;/);
  assert.doesNotMatch(source, /· releasebar\.lionroot\.ai`;/);
});

test("AppHeader brand uses canonicalDomain, not a hardcoded domain", async () => {
  const source = await readFile("src/components/AppHeader.svelte", "utf8");
  assert.match(source, /canonicalDomain,/);
  assert.match(source, /<a class="eyebrow brand" href="\/">\{canonicalDomain\}<\/a>/);
  assert.doesNotMatch(source, />release\.bar</);
  assert.doesNotMatch(source, />releasebar\.lionroot\.ai</);

  const { canonicalDomain } = await import("../../../src/routing.js");
  assert.equal(canonicalDomain, "releasebar.lionroot.ai");
});

test("index.html title suffix uses canonicalDomain placeholder, not a hardcoded domain", async () => {
  const source = await readFile("src/index.html", "utf8");
  assert.match(source, /<title>ReleaseBar Hot · __CANONICAL_DOMAIN__<\/title>/);
  assert.doesNotMatch(source, /· release\.bar<\/title>/);
  assert.doesNotMatch(source, /· releasebar\.lionroot\.ai<\/title>/);

  const { canonicalDomain } = await import("../../../src/routing.js");
  assert.equal(canonicalDomain, "releasebar.lionroot.ai");
});

test("index.html og, twitter image, and canonical use canonicalDomain placeholder, not a hardcoded domain", async () => {
  const source = await readFile("src/index.html", "utf8");
  assert.match(source, /<meta property="og:url" content="https:\/\/__CANONICAL_DOMAIN__\/" \/>/);
  assert.match(
    source,
    /<meta property="og:image" content="https:\/\/__CANONICAL_DOMAIN__\/og-card\.png" \/>/,
  );
  assert.match(
    source,
    /<meta name="twitter:image" content="https:\/\/__CANONICAL_DOMAIN__\/og-card\.png" \/>/,
  );
  assert.match(source, /<link rel="canonical" href="https:\/\/__CANONICAL_DOMAIN__\/" \/>/);
  assert.doesNotMatch(source, /https:\/\/release\.bar\//);
  assert.doesNotMatch(source, /https:\/\/releasebar\.lionroot\.ai\//);
});

test("vite injects canonicalDomain into index.html", async () => {
  const source = await readFile("vite.config.ts", "utf8");
  assert.match(source, /import \{ canonicalDomain \} from "\.\/src\/routing\.ts"/);
  assert.match(source, /html\.replaceAll\("__CANONICAL_DOMAIN__", canonicalDomain\)/);
});

test("app shell rewrites canonical href per request, not a baked-in domain", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(source, /rel="canonical"/);
  assert.match(
    source,
    /<link rel="canonical" href="\$\{escapeHtml\(originalUrl\.href\)\}" \/>/,
  );
  assert.doesNotMatch(source, /rel="canonical" href="https:\/\/release\.bar/);
  assert.doesNotMatch(source, /rel="canonical" href="https:\/\/releasebar\.lionroot\.ai/);
});

test("app shell rewrites multiline canonical href per request, not a baked-in domain", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(
    source,
    /<link\\b\[\^>\]\*\\brel=\[\"'\]canonical\[\"'\]\[\^>\]\*\\\/\?>/,
  );
  assert.match(
    source,
    /<link rel="canonical" href="\$\{escapeHtml\(originalUrl\.href\)\}" \/>/,
  );
});

test("app shell rewrites og:description per request, not a baked-in blurb", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(
    source,
    /<meta\\s\+\(\?:property="og:description"\\s\+content="\[\^"\]\*"|content="\[\^"\]\*"\\s\+property="og:description"\)\[\^>\]\*\\\/\?>/,
  );
  assert.match(
    source,
    /<meta property="og:description" content="\$\{escapeHtml\(description\)\}" \/>/,
  );
});

test("app shell rewrites twitter:description per request, not a baked-in blurb", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(
    source,
    /<meta\\s\+\(\?:name="twitter:description"\\s\+content="\[\^"\]\*"|content="\[\^"\]\*"\\s\+name="twitter:description"\)\\s\*\\\/\?>/,
  );
  assert.match(
    source,
    /<meta name="twitter:description" content="\$\{escapeHtml\(description\)\}" \/>/,
  );
});

test("app shell rewrites meta name=description per request, not a baked-in blurb", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(
    source,
    /<meta\\s\+\(\?:name="description"\\s\+content="\[\^"\]\*"|content="\[\^"\]\*"\\s\+name="description"\)\\s\*\\\/\?>/,
  );
  assert.match(
    source,
    /<meta name="description" content="\$\{escapeHtml\(description\)\}" \/>/,
  );
});

test("app shell rewrites multiline og:title per request, not a baked-in title", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(
    source,
    /<meta\\s\+\(\?:property="og:title"\\s\+content="\[\^"\]\*"|content="\[\^"\]\*"\\s\+property="og:title"\)\[\^>\]\*\\\/\?>/,
  );
  assert.match(
    source,
    /<meta property="og:title" content="\$\{escapeHtml\(title\)\}" \/>/,
  );
});

test("app shell rewrites multiline twitter:title per request, not a baked-in title", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(
    source,
    /<meta\\s\+\(\?:name="twitter:title"\\s\+content="\[\^"\]\*"|content="\[\^"\]\*"\\s\+name="twitter:title"\)\\s\*\\\/\?>/,
  );
  assert.match(
    source,
    /<meta name="twitter:title" content="\$\{escapeHtml\(title\)\}" \/>/,
  );
});

test("app shell rewrites multiline og:url per request, not a baked-in url", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(
    source,
    /<meta\\s\+\(\?:property="og:url"\\s\+content="\[\^"\]\*"|content="\[\^"\]\*"\\s\+property="og:url"\)\[\^>\]\*\\\/\?>/,
  );
  assert.match(
    source,
    /<meta property="og:url" content="\$\{escapeHtml\(originalUrl\.href\)\}" \/>/,
  );
});

test("app shell rewrites multiline og:image per request, not a baked-in image", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(
    source,
    /<meta\\s\+\(\?:property="og:image"\\s\+content="\[\^"\]\*"|content="\[\^"\]\*"\\s\+property="og:image"\)\[\^>\]\*\\\/\?>/,
  );
  assert.match(
    source,
    /<meta property="og:image" content="\$\{escapeHtml\(image\)\}" \/>/,
  );
});

test("app shell rewrites multiline twitter:image per request, not a baked-in image", async () => {
  const source = await readFile("worker/app-shell.ts", "utf8");
  assert.match(
    source,
    /<meta\\s\+\(\?:name="twitter:image"\\s\+content="\[\^"\]\*"|content="\[\^"\]\*"\\s\+name="twitter:image"\)\[\^>\]\*\\\/\?>/,
  );
  assert.match(
    source,
    /<meta name="twitter:image" content="\$\{escapeHtml\(image\)\}" \/>/,
  );
});

test("social-card SVG brand uses canonicalDomainFromEnv, not a hardcoded domain", async () => {
  const source = await readFile("worker/social-card.ts", "utf8");
  assert.match(source, /canonicalDomainFromEnv\(env\)/);
  assert.match(source, /escapeHtml\(canonicalDomain\)/);
  assert.match(source, /\$\{brand\}<\/text>/);
  assert.doesNotMatch(source, />release\.bar<\/text>/);
  assert.doesNotMatch(source, />releasebar\.lionroot\.ai<\/text>/);

  const { defaultCanonicalDomain } = await import("../../../worker/config.js");
  const { socialSvg } = await import("../../../worker/social-card.js");
  const card = {
    title: "ReleaseBar Hot",
    avatarUrl: null,
    detail: "Open source release freshness",
    metric: "cached",
  };
  const defaultSvg = await socialSvg(card);
  assert.match(defaultSvg, new RegExp(`>${defaultCanonicalDomain.replaceAll(".", "\\.")}</text>`));
  const overrideSvg = await socialSvg(card, "example.com");
  assert.match(overrideSvg, />example\.com<\/text>/);
  assert.doesNotMatch(overrideSvg, />releasebar\.lionroot\.ai<\/text>/);
});

test("worker canonical-domain fallbacks use the Lionroot domain, not release.bar", async () => {
  const { canonicalDomainFromEnv, defaultCanonicalDomain } =
    await import("../../../worker/config.js");
  assert.equal(defaultCanonicalDomain, "releasebar.lionroot.ai");
  assert.equal(canonicalDomainFromEnv({}), "releasebar.lionroot.ai");
  assert.equal(
    canonicalDomainFromEnv({ RELEASEDECK_CANONICAL_DOMAIN: "example.com" }),
    "example.com",
  );

  const workerFiles = [
    "worker/admin.ts",
    "worker/app-shell.ts",
    "worker/build-progress.ts",
    "worker/config.ts",
    "worker/dashboard-rebuild.ts",
    "worker/discover.ts",
    "worker/scheduler.ts",
  ];
  for (const file of workerFiles) {
    const source = await readFile(file, "utf8");
    assert.doesNotMatch(source, /\?\? ["']release\.bar["']/);
  }
});

test("dashboard test harness fixtures use the Lionroot domain, not release.bar", async () => {
  const { defaultCanonicalDomain } = await import("../../../worker/config.js");
  const { fixtureOrigin, fixtureRequest, fixtureUrl, testDashboard } =
    await import("../dashboard-test-harness.js");
  assert.equal(testDashboard("owner", []).canonicalDomain, defaultCanonicalDomain);
  assert.equal(fixtureOrigin, `https://${defaultCanonicalDomain}`);
  assert.equal(fixtureUrl("/api/owner"), `${fixtureOrigin}/api/owner`);
  assert.equal(new URL(fixtureRequest("/api/owner").url).origin, fixtureOrigin);
  assert.doesNotMatch(fixtureRequest("/api/owner").url, /release\.bar/);

  const source = await readFile("scripts/lib/dashboard-test-harness.ts", "utf8");
  assert.doesNotMatch(source, /canonicalDomain: ["']release\.bar["']/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("browser-audit dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/browser-audit.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/_client-timing"/);
  assert.match(source, /fixtureRequest\("\/api\/owner"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("rate-limits-streams dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/rate-limits-streams.test.ts", "utf8");
  assert.match(source, /fixtureRequest\(path, \{ method: "POST" \}\)/);
  assert.match(source, /fixtureRequest\("\/api\/_discover\?period=week"\)/);
  assert.match(source, /fixtureRequest\("\/api\/owner\/events"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("trust-profiles dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/trust-profiles.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/users\/principal\/trust"\)/);
  assert.match(source, /fixtureRequest\("\/api\/users\/crawlerbot\/trust"\)/);
  assert.match(source, /fixtureRequest\("\/api\/users\/openclaw\/trust"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("activity-summaries dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/activity-summaries.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/acme\/activity\?range=week"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/releasebar\/activity\?range=day"/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/activity"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("progress-consistency dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/progress-consistency.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/delete-failure\?unreleased=false"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("session-refresh dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/session-refresh.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/me"/);
  assert.match(source, /fixtureRequest\("\/api\/auth\/login\?returnTo=\/openclaw"\)/);
  assert.match(
    source,
    /fixtureRequest\(`\/api\/auth\/callback\?code=code&state=\$\{encodeURIComponent\(state\)\}`/,
  );
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("webhook-admission dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/webhook-admission.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/github\/webhook"/);
  assert.match(source, /fixtureRequest\(`\/api\/\$\{owner\}`\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("scheduler-locks dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/scheduler-locks.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/owner"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("stale-mutations dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/stale-mutations.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/owner"\)/);
  assert.match(source, /fixtureRequest\(`\/api\/\$\{owner\}`\)/);
  assert.match(source, /fixtureRequest\("\/api\/github\/webhook"/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("webhooks-core dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/webhooks-core.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/github\/webhook"/);
  assert.match(source, /fixtureRequest\(path\)/);
  assert.match(source, /fixtureRequest\("\/api\/_discover\?period=week"\)/);
  assert.match(source, /fixtureRequest\("\/api\/contributor\/activity\?range=week"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/owner\/repo"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("app-quota dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/app-quota.test.ts", "utf8");
  assert.match(
    source,
    /fixtureRequest\(`\/api\/me\?returnTo=\$\{encodeURIComponent\("\/\?repos=steipete\/public-repo"\)\}`/,
  );
  assert.match(source, /fixtureRequest\("\/api\/me\?returnTo=\/openclaw\?owners=steipete"/);
  assert.match(source, /fixtureRequest\("\/api\/openclaw\?owners=steipete"/);
  assert.match(source, /fixtureRequest\("\/api\/owner"\)/);
  assert.match(source, /fixtureRequest\("\/api\/openclaw"/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("background-refresh dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/background-refresh.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/warmbar"\)/);
  assert.match(source, /crawlerRequest\(fixtureUrl\("\/api\/repos\/acme\/warmbar"\)\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/releasebar"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/unreleased\/activity\?range=month"\)/);
  assert.match(source, /fixtureRequest\("\/api\/acme\/activity\?range=week"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("repo-detail-core dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/repo-detail-core.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/releasebar"\)/);
  assert.match(source, /fixtureRequest\(`\/api\/repos\/\$\{fullName\}`\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/graphql"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/pending"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/private"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/coalesced"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("audience dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/audience.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/releasebar\/audience"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/restbar\/audience"\)/);
  assert.match(
    source,
    /crawlerRequest\(fixtureUrl\("\/api\/repos\/acme\/releasebar\/audience"\)\)/,
  );
  assert.match(source, /fixtureRequest\(path\)/);
  assert.match(source, /fixtureRequest\("\/api\/openclaw\/openclaw\/audience"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/releasebar\/audience\/backfill"/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/releasebar\/audience\?range=week"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("repo-detail-failures dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/repo-detail-failures.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/private"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/retrybar"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/missing"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/limitedbar"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/warmstats"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/slowbar"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/trendbar"\)/);
  assert.match(source, /fixtureRequest\("\/api\/repos\/acme\/cachebar"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("scheduler-basics dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/scheduler-basics.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/admin\/installations\/sync"/);
  assert.match(source, /fixtureRequest\("\/api\/admin\/scheduler"/);
  assert.match(source, /fixtureRequest\("\/api\/admin\/scheduler\/run"/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("scheduler-quota dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/scheduler-quota.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/admin\/scheduler\/run"/);
  assert.match(source, /fixtureRequest\("\/api\/admin\/github-access\?hours=1"/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("queue-deadlines dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/queue-deadlines.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/openclaw"\)/);
  assert.match(source, /fixtureRequest\("\/api\/owner"\)/);
  assert.match(source, /crawlerRequest\(fixtureUrl\("\/api\/owner"\)/);
  assert.match(source, /crawlerRequest\(fixtureUrl\("\/api\/coldbot"\)/);
  assert.match(source, /fixtureRequest\("\/api\/auth\/logout\?returnTo=/);
  assert.match(source, /fixtureRequest\(`\/api\/\$\{accountLogin\}`/);
  assert.match(source, /https:\/\/lionroot-releasebar\.workers\.dev/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
  assert.doesNotMatch(source, /releasedeck-api\.steipete\.workers\.dev/);
});

test("metadata-consistency dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/metadata-consistency.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/owner"\)/);
  assert.match(source, /fixtureRequest\("\/api\/owner\?owners=other"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("auth-ui dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/auth-ui.test.ts", "utf8");
  assert.match(source, /fixtureUrl\("\/api\/auth\/login"\)/);
  assert.match(source, /fixtureUrl\("\/api\/auth\/logout"\)/);
  assert.match(source, /fixtureUrl\("\/api\/auth\/install"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("partial-dashboards dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/partial-dashboards.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/alpha\?owners=beta,stale&unreleased=false"\)/);
  assert.match(source, /fixtureRequest\("\/api\/dashboard\?repos=other\/repo"\)/);
  assert.match(source, /fixtureRequest\("\/api\/dashboard\?repos=owner\/repo"\)/);
  assert.match(source, /fixtureRequest\("\/api\/alpha\?owners=beta"\)/);
  assert.match(source, /fixtureRequest\("\/api\/big"\)/);
  assert.match(source, /fixtureRequest\("\/api\/slowmeta"\)/);
  assert.match(source, /fixtureRequest\("\/api\/slowtoken"\)/);
  assert.match(source, /fixtureRequest\("\/api\/checkpoint"\)/);
  assert.match(source, /fixtureRequest\("\/api\/slow\?unreleased=false"\)/);
  assert.match(source, /fixtureRequest\("\/api\/owner"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("manual-refresh dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/manual-refresh.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/owner", \{ method: "POST" \}\)/);
  assert.match(source, /fixtureRequest\("\/api\/owner"\)/);
  assert.match(source, /fixtureRequest\("\/api\/wide", \{ method: "POST" \}\)/);
  assert.match(source, /fixtureRequest\("\/api\/wide"\)/);
  assert.match(source, /fixtureRequest\("\/api\/owner\?unreleased=false", \{ method: "POST" \}\)/);
  assert.match(source, /fixtureRequest\("\/api\/owner\?unreleased=false"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("app-shell-caches dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/app-shell-caches.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/openclaw\?owners=steipete"/);
  assert.match(source, /fixtureRequest\("\/openclaw\?owners=steipete"/);
  assert.match(source, /crawlerRequest\(fixtureUrl\("\/owner"\)/);
  assert.match(source, /fixtureRequest\("\/\?period=day&hotLang=TypeScript"\)/);
  assert.match(source, /fixtureRequest\("\/"\)/);
  assert.match(source, /fixtureRequest\("\/\?period=day&lang=TypeScript"\)/);
  assert.match(source, /fixtureRequest\("\/acme\/releasebar"\)/);
  assert.match(source, /fixtureRequest\("\/og\/acme%2Freleasebar\.svg"\)/);
  assert.match(source, /fixtureRequest\("\/og\/openclaw\.svg"\)/);
  assert.match(source, /fixtureRequest\("\/og\/acme%2Freleasebar\.png"\)/);
  assert.match(source, /fixtureRequest\("\/og\/cold%2Frepo\.svg"\)/);
  assert.match(source, /fixtureRequest\("\/og\/stale%2Frepo\.svg"\)/);
  assert.match(source, /fixtureRequest\("\/api\/_discover\?period=week&lang=TypeScript"\)/);
  assert.match(source, /fixtureRequest\("\/api\/_discover\?period=week"\)/);
  assert.match(source, /crawlerRequest\(fixtureUrl\("\/api\/_discover\?period=week"\)/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("hot-dashboard-shell dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/hot-dashboard-shell.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/_hot"\)/);
  assert.match(source, /fixtureRequest\("\/api\/hot"\)/);
  assert.match(source, /fixtureRequest\("\/-\/openclaw\/react\.dev"\)/);
  assert.match(source, /fixtureRequest\("\/acme\/activity"\)/);
  assert.match(source, /fixtureRequest\("\/-\/acme\/activity"\)/);
  assert.match(source, /fixtureRequest\(`\/-\/owners\/\$\{owner\}\/activity`\)/);
  assert.match(source, /fixtureRequest\("\/api\/activity"\)/);
  assert.match(source, /fixtureRequest\("\/og\/activity"\)/);
  assert.match(source, /fixtureRequest\("\/"\)/);
  assert.match(
    source,
    /fixtureRequest\("\/owner", \{ headers: \{ cookie: "rd_session=bogus" \} \}\)/,
  );
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("auth-installations dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/auth-installations.test.ts", "utf8");
  assert.match(source, /fixtureRequest\(`\/api\/dashboard\?owners=\$\{owners\}`\)/);
  assert.match(source, /fixtureRequest\("\/api\/me"\)/);
  assert.match(source, /fixtureUrl\("\/api\/auth\/login"\)/);
  assert.match(source, /fixtureUrl\("\/api\/auth\/logout"\)/);
  assert.match(source, /fixtureUrl\("\/api\/auth\/install"\)/);
  assert.match(source, /fixtureUrl\("\/api\/auth\/callback"\)/);
  assert.match(
    source,
    /fixtureRequest\("\/api\/auth\/login\?returnTo=\/openclaw\?owners=steipete"\)/,
  );
  assert.match(source, /fixtureRequest\("\/api\/auth\/callback\?code=x&state=bad"\)/);
  assert.match(source, /fixtureRequest\("\/api\/auth\/install\?returnTo=\/openclaw"\)/);
  assert.match(source, /fixtureRequest\(callbackPath\)/);
  assert.match(source, /fixtureRequest\("\/api\/auth\/login\?returnTo=\/openclaw"\)/);
  assert.match(
    source,
    /fixtureRequest\("\/api\/auth\/install\?installation_id=77&setup_action=install"/,
  );
  assert.match(source, /fixtureRequest\("\/api\/me\?returnTo=\/openclaw"/);
  assert.match(source, /fixtureRequest\("\/api\/me\?returnTo=\/steipete"/);
  assert.match(source, /fixtureRequest\("\/api\/me\?returnTo=\/-\/f\/prompts\.chat"/);
  assert.match(
    source,
    /fixtureRequest\("\/api\/auth\/install\?installation_id=99&setup_action=install"/,
  );
  assert.match(
    source,
    /fixtureRequest\("\/api\/auth\/install\?installation_id=101&setup_action=install"\)/,
  );
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("profiles-auth-admin dashboard tests request the Lionroot origin, not release.bar", async () => {
  const source = await readFile("scripts/lib/dashboard-tests/profiles-auth-admin.test.ts", "utf8");
  assert.match(source, /fixtureRequest\("\/api\/openclaw"\)/);
  assert.match(source, /fixtureRequest\("\/api\/profile\/steipete"/);
  assert.match(source, /fixtureRequest\("\/api\/steipete"\)/);
  assert.match(source, /fixtureRequest\("\/api\/auth\/logout\?returnTo=\/openclaw"/);
  assert.match(source, /fixtureRequest\("\/api\/auth\/login"\)/);
  assert.match(source, /fixtureRequest\("\/api\/admin\/scheduler"\)/);
  assert.match(source, /fixtureRequest\("\/api\/admin\/scheduler", \{/);
  assert.match(source, /fixtureRequest\("\/api\/admin\/github-access\?hours=1"/);
  assert.match(source, /fixtureRequest\("\/api\/admin\/installations"/);
  assert.match(source, /fixtureRequest\("\/api\/admin\/scheduler\/run"/);
  assert.doesNotMatch(source, /https:\/\/release\.bar/);
});

test("leftover dashboard suites do not request release.bar hosts", async () => {
  const files = [
    "dashboard-build-basics.test.ts",
    "dashboard-build-graphql.test.ts",
    "queue-refresh.test.ts",
    "webhook-retries.test.ts",
    "routing-view.test.ts",
    "dashboard-hydration.test.ts",
    "dashboard-pagination.test.ts",
    "dashboard-cache-caps.test.ts",
  ];
  for (const file of files) {
    const source = await readFile(`scripts/lib/dashboard-tests/${file}`, "utf8");
    assert.doesNotMatch(source, /https:\/\/release\.bar/, file);
  }
  const webhookRetries = await readFile(
    "scripts/lib/dashboard-tests/webhook-retries.test.ts",
    "utf8",
  );
  assert.match(webhookRetries, /https:\/\/releasebar\.internal\/job\/release/);
  assert.match(webhookRetries, /https:\/\/releasebar\.internal\/job\/reserve/);
  assert.match(webhookRetries, /https:\/\/releasebar\.internal\/webhook\/process/);
  const routingView = await readFile("scripts/lib/dashboard-tests/routing-view.test.ts", "utf8");
  assert.match(routingView, /workersDevApiOrigin/);
  assert.doesNotMatch(routingView, /releasedeck-api\.steipete\.workers\.dev/);
});

test("index.html twitter:creator uses the Lionroot owner, not @steipete", async () => {
  const source = await readFile("src/index.html", "utf8");
  assert.match(source, /<meta name="twitter:creator" content="@lionrooter" \/>/);
  assert.doesNotMatch(source, /twitter:creator" content="@steipete"/);
});

test("og-card.svg owner label uses the Lionroot owner, not @steipete", async () => {
  const source = await readFile("src/og-card.svg", "utf8");
  assert.match(source, />@lionrooter<\/text>/);
  assert.doesNotMatch(source, /@steipete/);
});

let ogCardPngFromSvg: Promise<Buffer> | undefined;

async function renderOgCardPngFromSvg(): Promise<Buffer> {
  ogCardPngFromSvg ??= (async () => {
    const wasm = await readFile("node_modules/@resvg/resvg-wasm/index_bg.wasm");
    try {
      await initWasm(wasm);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/already(?: been)? initialized/i.test(message)) throw error;
    }
    const [svg, regular, bold] = await Promise.all([
      readFile("src/og-card.svg", "utf8"),
      readFile(
        "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2",
      ),
      readFile(
        "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2",
      ),
    ]);
    const resvg = new Resvg(svg, {
      fitTo: { mode: "width", value: 1200 },
      font: {
        loadSystemFonts: false,
        defaultFontFamily: "JetBrains Mono",
        monospaceFamily: "JetBrains Mono",
        fontBuffers: [regular, bold],
      },
    });
    const image = resvg.render();
    const png = Buffer.from(image.asPng());
    image.free();
    resvg.free();
    return png;
  })();
  return ogCardPngFromSvg;
}

test("og-card.png is a resvg of og-card.svg, not the stale @steipete card", async () => {
  const [committed, rendered] = await Promise.all([
    readFile("src/og-card.png"),
    renderOgCardPngFromSvg(),
  ]);
  assert.equal(committed.equals(rendered), true);
});

test("isAdminLogin uses the Lionroot user owner, not steipete", async () => {
  const { isAdminLogin } = await import("../../../worker/auth-oauth.js");
  assert.equal(isAdminLogin("lionrooter"), true);
  assert.equal(isAdminLogin("LIONROOTER"), true);
  assert.equal(isAdminLogin("steipete"), false);
});

test("dashboard admin console uses the Lionroot user owner, not steipete", async () => {
  const source = await readFile("src/App.svelte", "utf8");
  assert.match(source, /login\.toLowerCase\(\) === "lionrooter"/);
  assert.doesNotMatch(source, /login\.toLowerCase\(\) === "steipete"/);
});

test("AdminConsole sign-in copy uses the Lionroot user owner, not @steipete", async () => {
  const source = await readFile("src/components/AdminConsole.svelte", "utf8");
  assert.match(source, /Admin access requires signing in as @lionrooter\./);
  assert.doesNotMatch(source, /signing in as @steipete/);
});

test("dashboard footer credits Lionroot, not steipete.me / steipete/ReleaseBar LICENSE", async () => {
  const source = await readFile("src/App.svelte", "utf8");
  assert.match(source, /href="https:\/\/github\.com\/lionrooter"/);
  assert.match(source, />Lionroot</);
  assert.match(source, /href="https:\/\/github\.com\/lionrooter\/ReleaseBar\/blob\/main\/LICENSE"/);
  assert.doesNotMatch(source, /https:\/\/steipete\.me/);
  assert.doesNotMatch(source, /github\.com\/steipete\/ReleaseBar\/blob\/main\/LICENSE/);
  assert.doesNotMatch(source, /Peter Steinberger/);
});

test("refresh-scheduler admin docs use the Lionroot user owner, not @steipete", async () => {
  const docs = await readFile("docs/refresh-scheduler.md", "utf8");
  assert.match(docs, /hardcoded `@lionrooter` admin login/);
  assert.doesNotMatch(docs, /hardcoded `@steipete` admin login/);
});

test("workersDevApiOrigin uses the Lionroot canonical API, not releasedeck-api.steipete.workers.dev", async () => {
  const { canonicalDomain, workersDevApiOrigin } = await import("../../../src/routing.js");
  assert.equal(canonicalDomain, "releasebar.lionroot.ai");
  assert.equal(workersDevApiOrigin, `https://${canonicalDomain}`);
  assert.equal(workersDevApiOrigin, "https://releasebar.lionroot.ai");
});

test("self-hosting GitHub App URLs use the Lionroot canonical domain", async () => {
  const docs = await readFile("docs/self-hosting.md", "utf8");
  assert.match(
    docs,
    /Set the GitHub App setup URL to `https:\/\/releasebar\.lionroot\.ai\/api\/auth\/install`/,
  );
  assert.match(
    docs,
    /Set the webhook URL to `https:\/\/releasebar\.lionroot\.ai\/api\/github\/webhook`/,
  );
  assert.doesNotMatch(docs, /https:\/\/release\.bar\/api\/auth\/install/);
  assert.doesNotMatch(docs, /https:\/\/release\.bar\/api\/github\/webhook/);
});
