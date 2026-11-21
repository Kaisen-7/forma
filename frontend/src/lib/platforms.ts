import rawData from "./downloader_platforms.json";
import { PlatformCategory, PlatformInfo } from "@/types";

interface RawPlatform {
  id: string;
  name: string;
  domains: string[];
  url_regex: string;
  supported_content: string[];
  supported_outputs: string[];
  recommended_engine: string;
}

interface RawCategory {
  id: string;
  label: string;
  platforms: RawPlatform[];
}

interface CompiledRule {
  platform: PlatformInfo;
  regex: RegExp | null;
  domains: string[];
}

const compiledRules: CompiledRule[] = [];
const allCategories: PlatformCategory[] = [];
const allPlatforms: PlatformInfo[] = [];

// Initialize rules on module load
try {
  const categories = (rawData as { categories: RawCategory[] }).categories || [];
  for (const cat of categories) {
    const categoryPlatforms: PlatformInfo[] = [];

    for (const plat of cat.platforms) {
      let compiled: RegExp | null = null;
      if (plat.url_regex) {
        try {
          compiled = new RegExp(plat.url_regex, "i");
        } catch {
          compiled = null;
        }
      }

      const defaultMode: "video_mp4" | "audio_mp3" | "photo" =
        cat.id === "music_audio" || (plat.supported_outputs.includes("mp3") && !plat.supported_outputs.includes("mp4"))
          ? "audio_mp3"
          : ["pinterest", "flickr", "deviantart", "imgur", "pixiv", "artstation"].includes(plat.id)
          ? "photo"
          : "video_mp4";

      const platformInfo: PlatformInfo = {
        ...plat,
        category_id: cat.id,
        category_label: cat.label,
        default_mode: defaultMode,
      };

      categoryPlatforms.push(platformInfo);
      allPlatforms.push(platformInfo);

      compiledRules.push({
        platform: platformInfo,
        regex: compiled,
        domains: plat.domains.map((d) => d.toLowerCase()),
      });
    }

    allCategories.push({
      id: cat.id,
      label: cat.label,
      platforms: categoryPlatforms,
    });
  }
} catch {
  // Silent fallback
}

/**
 * Detect platform by matching URL against Regex and domains.
 */
export function detectPlatform(url: string): PlatformInfo | null {
  if (!url || typeof url !== "string") return null;

  const clean = url.trim();
  const withProtocol = clean.startsWith("http://") || clean.startsWith("https://") ? clean : `https://${clean}`;

  // 1. Regex Pass
  for (const rule of compiledRules) {
    if (rule.regex && (rule.regex.test(clean) || rule.regex.test(withProtocol))) {
      return rule.platform;
    }
  }

  // 2. Domain Pass Fallback
  try {
    const hostname = new URL(withProtocol).hostname.toLowerCase();
    for (const rule of compiledRules) {
      for (const d of rule.domains) {
        if (hostname === d || hostname.endsWith("." + d)) {
          return rule.platform;
        }
      }
    }
  } catch {
    // URL parsing failed
  }

  return null;
}

export function getAllCategories(): PlatformCategory[] {
  return allCategories;
}

export function getAllPlatforms(): PlatformInfo[] {
  return allPlatforms;
}
