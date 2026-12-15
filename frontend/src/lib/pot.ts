/**
 * YouTube PO-token (proof-of-origin) minter.
 *
 * YouTube gates downloadable formats behind a PO token for requests
 * from datacenter IPs (Vercel). This mints tokens with bgutils-js
 * (BotGuard) the same way the web player does, so the FastAPI backend
 * can pass them to yt-dlp via the bgutil HTTP provider plugin.
 *
 * The endpoint path carries a key derived from the YTDLP_COOKIES env
 * var (shared by both Vercel services), so the minter is not public.
 */
import { createHash } from "node:crypto";
import { JSDOM } from "jsdom";
import { createCanvas } from "@napi-rs/canvas";
import { Innertube } from "youtubei.js";
import { BotGuardClient } from "bgutils-js/botguard";
import { WebPoMinter } from "bgutils-js/webpo";
import { buildURL, getHeaders, USER_AGENT } from "bgutils-js/utils";
import type { WebPoSignalOutput } from "bgutils-js/shared-types";

// Public request key the YouTube web player has used for years.
const REQUEST_KEY = "O43z0dpjhgX20SCx4KAo";

export function potKey(): string | null {
  const secret = process.env.YTDLP_COOKIES || process.env.YTDLP_COOKIES_B64;
  if (!secret) return null;
  return createHash("sha256").update(secret).digest("hex").slice(0, 32);
}

export function potKeyValid(key: string): boolean {
  const expected = potKey();
  return expected !== null && key === expected;
}

let domReady = false;
function ensureDom() {
  if (domReady) return;
  const dom = new JSDOM(
    '<!DOCTYPE html><html lang="en"><head><title></title></head><body></body></html>',
    {
      url: "https://www.youtube.com/",
      referrer: "https://www.youtube.com/",
      pretendToBeVisual: true,
    },
  );
  // Real canvas implementation for BotGuard fingerprinting; jsdom
  // alone reports canvas as not implemented, which lowers the
  // integrity score of minted tokens.
  const canvasProto = dom.window.HTMLCanvasElement.prototype as unknown as {
    getContext: (type: string) => unknown;
    toDataURL: (...args: unknown[]) => string;
  };
  canvasProto.getContext = function (this: Record<string, unknown>, type: string) {
    if (type !== "2d") return null;
    if (!this.__ctx) {
      const width = (this.width as number) || 300;
      const height = (this.height as number) || 150;
      this.__canvas = createCanvas(width, height);
      this.__ctx = (this.__canvas as ReturnType<typeof createCanvas>).getContext("2d");
    }
    return this.__ctx;
  };
  canvasProto.toDataURL = function (this: Record<string, unknown>, ...args: unknown[]) {
    if (!this.__canvas) {
      (canvasProto.getContext as (t: string) => unknown).call(this, "2d");
    }
    const canvas = this.__canvas as { toDataURL: (t?: string) => string };
    return canvas.toDataURL(args[0] as string | undefined);
  };
  Object.defineProperty(dom.window.navigator, "userAgent", {
    get: () => USER_AGENT,
  });
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    location: dom.window.location,
    origin: dom.window.origin,
  });
  if (!Reflect.has(globalThis, "navigator")) {
    Object.defineProperty(globalThis, "navigator", {
      value: dom.window.navigator,
    });
  }
  domReady = true;
}

interface CachedMinter {
  minter: WebPoMinter;
  expiresAt: number;
}

let cached: CachedMinter | null = null;
let pending: Promise<WebPoMinter> | null = null;

async function createMinter(): Promise<WebPoMinter> {
  ensureDom();
  const innertube = await Innertube.create();
  const challenge = await innertube.getAttestationChallenge(
    "ENGAGEMENT_TYPE_UNBOUND",
  );
  const bg = challenge.bg_challenge;
  if (!bg) throw new Error("Could not get BotGuard challenge");

  const interpreterUrl =
    bg.interpreter_url
      .private_do_not_access_or_else_trusted_resource_url_wrapped_value;
  const interpreterJs = await (
    await fetch(`https:${interpreterUrl}`)
  ).text();
  if (!interpreterJs) throw new Error("Could not load BotGuard VM");
  new Function(interpreterJs)();

  const bgClient = await BotGuardClient.create({
    program: bg.program,
    globalName: bg.global_name,
    globalObject: globalThis,
  });
  const webPoSignalOutput: WebPoSignalOutput = [];
  const botguardResponse = await bgClient.snapshot({ webPoSignalOutput });

  const resp = await fetch(buildURL("GenerateIT"), {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify([REQUEST_KEY, botguardResponse]),
  });
  const [integrityToken, estimatedTtlSecs, mintRefreshThreshold, fallback] =
    (await resp.json()) as [string, number, number, string];
  if (!integrityToken) throw new Error("Empty integrity token");

  const minter = await WebPoMinter.create(
    {
      integrityToken,
      estimatedTtlSecs,
      mintRefreshThreshold,
      websafeFallbackToken: fallback,
    },
    webPoSignalOutput,
  );
  cached = {
    minter,
    // Refresh a bit before the integrity token actually expires.
    expiresAt: Date.now() + Math.max(60, estimatedTtlSecs - 300) * 1000,
  };
  return minter;
}

async function getMinter(): Promise<WebPoMinter> {
  if (cached && Date.now() < cached.expiresAt) return cached.minter;
  if (!pending) {
    pending = createMinter().finally(() => {
      pending = null;
    });
  }
  return pending;
}

let visitorDataCache: string | null = null;

export async function mintPoTokenForVisitor(): Promise<{
  poToken: string;
  visitorData: string;
}> {
  if (!visitorDataCache) {
    const innertube = await Innertube.create();
    visitorDataCache =
      innertube.session.context.client.visitorData ?? null;
    if (!visitorDataCache) throw new Error("No visitor data");
  }
  const poToken = await mintPoToken(visitorDataCache);
  return { poToken, visitorData: visitorDataCache };
}

export async function mintPoToken(contentBinding: string): Promise<string> {
  const minter = await getMinter();
  try {
    return await minter.mintAsWebsafeString(contentBinding);
  } catch {
    // Integrity token may have been revoked; rebuild once.
    cached = null;
    const fresh = await getMinter();
    return fresh.mintAsWebsafeString(contentBinding);
  }
}
