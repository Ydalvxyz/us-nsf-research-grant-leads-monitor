import { Actor, log } from "apify";
import type { NsfGrantLeadRecord } from "./types.js";

export function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function parseUsdAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[^0-9.-]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function normalizeNsfDateToIso(value: unknown): string | null {
  const s = cleanText(value);
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const mdy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mdy) {
    const mm = mdy[1].padStart(2, "0");
    const dd = mdy[2].padStart(2, "0");
    return `${mdy[3]}-${mm}-${dd}`;
  }
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export function isoToNsfMdy(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  return `${m[2]}/${m[3]}/${m[1]}`;
}

export async function fetchJsonWithRetry<T>(url: string, retries = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "OrbitGuardLabs-NSF-Grant-Monitor/0.1"
        },
        signal: AbortSignal.timeout(25_000)
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status} for ${url}: ${body.slice(0, 200)}`);
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, attempt * 600));
      }
    }
  }
  throw lastError;
}

export interface FilterCriteria {
  keywords?: string[];
  states?: string[];
  directorates?: string[];
  minAmountUsd?: number;
  sinceDate?: string;
}

export function matchesFilters(rec: NsfGrantLeadRecord, filters: FilterCriteria): boolean {
  if (filters.states && filters.states.length > 0) {
    const allowed = new Set(filters.states.map((s) => s.trim().toUpperCase()).filter(Boolean));
    if (allowed.size > 0 && (!rec.awardeeState || !allowed.has(rec.awardeeState.toUpperCase()))) {
      return false;
    }
  }

  if (filters.directorates && filters.directorates.length > 0) {
    const allowed = new Set(filters.directorates.map((d) => d.trim().toUpperCase()).filter(Boolean));
    if (allowed.size > 0 && (!rec.directorateCode || !allowed.has(rec.directorateCode.toUpperCase()))) {
      return false;
    }
  }

  if (typeof filters.minAmountUsd === "number" && filters.minAmountUsd > 0) {
    if (rec.obligatedAmountUsd === null || rec.obligatedAmountUsd < filters.minAmountUsd) {
      return false;
    }
  }

  if (filters.sinceDate) {
    const sinceIso = normalizeNsfDateToIso(filters.sinceDate);
    if (sinceIso && rec.awardDate < sinceIso) return false;
  }

  if (filters.keywords && filters.keywords.length > 0) {
    const cleanKeywords = filters.keywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
    if (cleanKeywords.length > 0) {
      const haystack = [
        rec.awardId,
        rec.title,
        rec.awardeeName,
        rec.piName,
        rec.programName,
        rec.directorateName,
        rec.abstractText
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!cleanKeywords.some((kw) => haystack.includes(kw))) return false;
    }
  }

  return true;
}

export async function safeCharge(eventName: string, count: number): Promise<{ chargedCount: number }> {
  try {
    const result = await Actor.charge({ eventName, count });
    return { chargedCount: result?.chargedCount ?? count };
  } catch (err) {
    log.debug(`Charge skipped or unavailable for event "${eventName}": ${err instanceof Error ? err.message : String(err)}`);
    return { chargedCount: 0 };
  }
}
