import { readFile } from "node:fs/promises";
import test from "node:test";
import { initWasm } from "@resvg/resvg-wasm";
import { initSocialRendererWasm } from "../../../worker/social-card.js";

test("initSocialRendererWasm is safe after a prior resvg initWasm", async () => {
  const wasm = await readFile("node_modules/@resvg/resvg-wasm/index_bg.wasm");
  try {
    await initWasm(wasm);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/already(?: been)? initialized/i.test(message)) throw error;
  }
  await initSocialRendererWasm(wasm);
  await initSocialRendererWasm(wasm);
});
