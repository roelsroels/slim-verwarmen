// Check the security controls of the Slim verwarmen GitHub Pages deployment.
// Usage: node scripts/check-deployment.mjs [--local]
// No third-party dependencies or credentials required.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const deploymentUrl = new URL("https://roelsroels.github.io/slim-verwarmen/");
const localOnly = process.argv.includes("--local");
const requiredDirectives = new Map([
  ["default-src", "'none'"],
  ["script-src", "'self'"],
  ["style-src", "'self' https://fonts.googleapis.com"],
  ["font-src", "https://fonts.gstatic.com"],
  ["img-src", "'self' data:"],
  ["connect-src", "'self' https://api.open-meteo.com https://public.api.energyzero.nl"],
  ["object-src", "'none'"],
  ["base-uri", "'none'"],
  ["form-action", "'none'"],
  ["frame-src", "'none'"],
]);

function validateHtml(html, live) {
  const match = html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"\s*\/?\s*>/i);
  assert(match, "CSP meta policy is missing");
  const actual = new Map(match[1].split(";").map((part) => part.trim()).filter(Boolean).map((part) => {
    const [directive, ...values] = part.split(/\s+/);
    return [directive, values.join(" ")];
  }));
  for (const [directive, value] of requiredDirectives) {
    assert.equal(actual.get(directive), value, `Invalid CSP ${directive}`);
  }
  assert(!/\bunsafe-(?:inline|eval)\b/i.test(match[1]), "CSP may not enable unsafe-inline or unsafe-eval");
  assert(/<meta\s+name="referrer"\s+content="strict-origin-when-cross-origin"\s*\/?\s*>/i.test(html),
    "Referrer policy meta tag is missing");
  const scripts = [...html.matchAll(/<script\b([^>]*)>/gi)];
  assert(scripts.length > 0, "Application script is missing");
  for (const script of scripts) {
    assert(/\bsrc="\.\/app\.js"/i.test(script[1]), "Inline or unapproved JavaScript found");
  }
  assert(!/\s+on(?:click|error|load|submit|mouseover)\s*=/i.test(html), "Inline HTML event handler found");
  assert(html.includes('id="appVersion">Versie 1.0.0'), "Version marker missing");
  if (live) {
    assert(/id="appVersion">Versie 1\.0\.0 \(build \d+\)<\/span>/.test(html),
      "Live site is missing its stamped build version");
  }
  console.log("✓ CSP meta policy restricts script, data, frames and external origins");
  console.log("✓ Referrer policy, external scripts and version label");
}

let reportedHstsWarning = false;
let reportedNosniffWarning = false;

async function getResource(resource, mimeType) {
  const requestUrl = new URL(resource, deploymentUrl);
  const response = await fetch(requestUrl, {
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
    headers: { "User-Agent": "slim-verwarmen-deployment-security" },
    cache: "no-store",
  });
  assert.equal(response.status, 200, `${resource} returned HTTP ${response.status}`);
  assert.equal(response.url.startsWith(deploymentUrl.href), true, `${resource} left the HTTPS site origin`);
  assert(mimeType.test(response.headers.get("content-type") ?? ""), `${resource}: invalid Content-Type`);
  const hsts = response.headers.get("strict-transport-security") ?? "";
  if (!/(?:^|;)\s*max-age=[1-9]\d*/i.test(hsts)) {
    if (!reportedHstsWarning) {
      reportedHstsWarning = true;
      // GitHub Pages does not allow repository-level changes to response headers.
      // Report absence as a security finding without pretending we can fix it here.
      console.warn("WARNING: GitHub Pages did not serve Strict-Transport-Security (HSTS).");
      console.warn("WARNING: Add a configurable edge proxy/host to enforce HSTS.");
      if (process.env.GITHUB_ACTIONS) {
        console.log("::warning title=Hosting security gap::HSTS response header is missing on GitHub Pages; this requires a host or proxy with configurable response headers.");
      }
    }
  } else {
    console.log(`✓ ${resource || "index.html"}: HSTS`);
  }
  const nosniff = response.headers.get("x-content-type-options");
  if (nosniff === null) {
    if (!reportedNosniffWarning) {
      reportedNosniffWarning = true;
      console.warn("WARNING: GitHub Pages did not serve X-Content-Type-Options: nosniff.");
      console.warn("WARNING: This response header requires a host or edge proxy with configurable headers.");
      if (process.env.GITHUB_ACTIONS) {
        console.log("::warning title=Hosting security gap::X-Content-Type-Options nosniff is missing on GitHub Pages; configure it on a host or proxy that supports response headers.");
      }
    }
  } else {
    assert.equal(nosniff.toLowerCase(), "nosniff", `${resource}: invalid X-Content-Type-Options`);
    console.log(`✓ ${resource || "index.html"}: X-Content-Type-Options nosniff`);
  }
  console.log(`✓ ${resource || "index.html"}: HTTPS and valid MIME type`);
  return response.text();
}

if (localOnly) {
  validateHtml(await readFile(new URL("../dist/index.html", import.meta.url), "utf8"), false);
  console.log("✓ Local deployment policy checks passed");
} else {
  assert.equal(deploymentUrl.protocol, "https:", "Deployment must use HTTPS");
  const html = await getResource("", /^text\/html(?:;|$)/i);
  validateHtml(html, true);
  await getResource("app.js", /^(?:text|application)\/(?:java|ecma)script(?:;|$)/i);
  await getResource("styles.css", /^text\/css(?:;|$)/i);
  console.log(`✓ ${deploymentUrl.href} live deployment security checks passed`);
}
