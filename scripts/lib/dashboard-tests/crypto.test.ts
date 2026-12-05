import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";

import {
  base64Url,
  base64UrlJson,
  hmac,
  pemToPkcs8ArrayBuffer,
  randomNonce,
  sha256Base64Url,
  signedJson,
  timingSafeEqual,
  verifySignedJson,
} from "../../../worker/crypto.js";

test("base64Url emits the URL-safe alphabet without padding", () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, index) => index);
  const encoded = base64Url(bytes);
  assert.doesNotMatch(encoded, /[+/=]/);
  assert.deepEqual(Uint8Array.from(Buffer.from(encoded, "base64url")), bytes);
});

test("base64UrlJson round-trips nested JSON with unicode", () => {
  const value = { hi: "héllo ☃", nested: [1, true, null], n: 3.5 };
  const decoded = JSON.parse(Buffer.from(base64UrlJson(value), "base64url").toString("utf8"));
  assert.deepEqual(decoded, value);
});

test("timingSafeEqual compares by content and rejects different lengths", () => {
  assert.equal(timingSafeEqual("token", "token"), true);
  assert.equal(timingSafeEqual("token", "tokeN"), false);
  assert.equal(timingSafeEqual("token", "tokens"), false);
  assert.equal(timingSafeEqual("", ""), true);
});

test("hmac matches a fixed HMAC-SHA256 vector", async () => {
  assert.equal(
    await hmac("key", "The quick brown fox jumps over the lazy dog"),
    "97yD9DBThCSxMpjmqm-xQ-9NWaFJRhdZl0edvC0aPNg",
  );
});

test("sha256Base64Url matches known digests", async () => {
  assert.equal(await sha256Base64Url("abc"), "ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0");
  assert.equal(await sha256Base64Url(""), "47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU");
});

test("signedJson round-trips and rejects tampering", async () => {
  const token = await signedJson("secret", { sub: "bryan", exp: 123 });
  assert.match(token, /^[^.]+\.[^.]+$/);
  assert.deepEqual(await verifySignedJson("secret", token), { sub: "bryan", exp: 123 });
  assert.equal(await verifySignedJson("other-secret", token), null);

  const [payload, signature] = token.split(".");
  const tamperedPayload = `${base64UrlJson({ sub: "mallory" })}.${signature ?? ""}`;
  assert.equal(await verifySignedJson("secret", tamperedPayload), null);

  const flippedSignature = `${payload}.${signature!.slice(0, -1)}${
    signature!.endsWith("A") ? "B" : "A"
  }`;
  assert.equal(await verifySignedJson("secret", flippedSignature), null);

  assert.equal(await verifySignedJson("secret", "no-dot"), null);
  assert.equal(await verifySignedJson("secret", "only.two"), null);
});

test("randomNonce returns 16 random base64url bytes", () => {
  const first = randomNonce();
  const second = randomNonce();
  assert.equal(first.length, 22);
  assert.notEqual(first, second);
  assert.equal(Buffer.from(first, "base64url").length, 16);
});

test("pemToPkcs8ArrayBuffer rejects encrypted private keys", () => {
  assert.throws(
    () =>
      pemToPkcs8ArrayBuffer(
        "-----BEGIN ENCRYPTED PRIVATE KEY-----\nAAAA\n-----END ENCRYPTED PRIVATE KEY-----",
      ),
    /Encrypted GitHub App private keys are not supported/,
  );
});

test("pemToPkcs8ArrayBuffer converts PKCS#1 RSA keys to PKCS#8", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pkcs1Pem = privateKey.export({ type: "pkcs1", format: "pem" }) as string;
  const pkcs8Pem = privateKey.export({ type: "pkcs8", format: "pem" }) as string;
  const expected = Uint8Array.from(
    Buffer.from(pkcs8Pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""), "base64"),
  );

  const converted = new Uint8Array(pemToPkcs8ArrayBuffer(pkcs1Pem));
  assert.deepEqual(converted, expected);

  const escapedPem = pkcs1Pem.replaceAll("\n", "\\n");
  assert.deepEqual(new Uint8Array(pemToPkcs8ArrayBuffer(escapedPem)), expected);

  const imported = await crypto.subtle.importKey(
    "pkcs8",
    converted,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  assert.equal(imported.type, "private");
});
