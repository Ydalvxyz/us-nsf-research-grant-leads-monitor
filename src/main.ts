import { Actor, log } from "apify";
import { fetchNsfAwards } from "./sources/nsfAwards.js";
import type { ActorInput, NsfGrantLeadRecord } from "./types.js";
import { matchesFilters, normalizeNsfDateToIso, safeCharge } from "./utils.js";

const PUSH_BATCH_SIZE = 25;

function defaultSinceDateIso(): string {
  const d = new Date(Date.now() - 90 * 86_400_000);
  return d.toISOString().slice(0, 10);
}

await Actor.init();

try {
  const input = (await Actor.getInput<ActorInput>()) ?? {};
  const maxItems = Math.max(1, Math.min(1000, input.maxItems ?? 60));
  const keywords = input.keywords ?? [];
  const states = input.states ?? [];
  const directorates = input.directorates ?? [];
  const minAmountUsd = typeof input.minAmountUsd === "number" ? input.minAmountUsd : undefined;
  const sinceDateIso = normalizeNsfDateToIso(input.sinceDate) ?? defaultSinceDateIso();
  const scrapedAt = new Date().toISOString();

  log.info("Starting US NSF Research & Tech Transfer Grant Leads Monitor", {
    keywords,
    states,
    directorates,
    minAmountUsd: minAmountUsd ?? null,
    sinceDate: sinceDateIso,
    maxItems
  });

  await safeCharge("run-start", 1);

  const serverKeyword = keywords.length === 1 ? keywords[0].trim() : undefined;
  const serverState = states.length === 1 ? states[0].trim().toUpperCase() : undefined;
  const hasExtraClientFilters =
    keywords.length > 1 || states.length > 1 || directorates.length > 0 || (minAmountUsd ?? 0) > 0;

  const fetchTarget = hasExtraClientFilters ? Math.min(500, maxItems * 4) : maxItems;
  const rawRecords = await fetchNsfAwards({
    maxFetch: fetchTarget,
    sinceDateIso,
    keyword: serverKeyword,
    state: serverState,
    scrapedAt
  });

  const seenIds = new Set<string>();
  const collected: NsfGrantLeadRecord[] = [];

  for (const rec of rawRecords) {
    if (collected.length >= maxItems) break;
    if (seenIds.has(rec.recordId)) continue;
    if (
      !matchesFilters(rec, {
        keywords,
        states,
        directorates,
        minAmountUsd,
        sinceDate: sinceDateIso
      })
    ) {
      continue;
    }
    seenIds.add(rec.recordId);
    collected.push(rec);
  }

  collected.sort((a, b) => b.awardDate.localeCompare(a.awardDate));

  if (collected.length > 0) {
    for (let i = 0; i < collected.length; i += PUSH_BATCH_SIZE) {
      await Actor.pushData(collected.slice(i, i + PUSH_BATCH_SIZE));
    }
    const charge = await safeCharge("nsf-grant-lead-extracted", collected.length);
    log.info("Pushed NSF grant leads to dataset", {
      totalEmitted: collected.length,
      chargedCount: charge.chargedCount
    });
  } else {
    log.warning("No NSF grant leads matched the configured filters.");
  }

  const totalObligatedUsd = collected.reduce((sum, r) => sum + (r.obligatedAmountUsd ?? 0), 0);
  const withPiEmailCount = collected.filter((r) => Boolean(r.piEmail)).length;

  await Actor.setValue("RUN_SUMMARY", {
    actor: "us-nsf-research-grant-leads-monitor",
    scrapedAt,
    totalFetched: rawRecords.length,
    totalEmitted: collected.length,
    withPiEmailCount,
    totalObligatedUsd,
    filters: {
      keywords,
      states,
      directorates,
      minAmountUsd: minAmountUsd ?? null,
      sinceDate: sinceDateIso,
      maxItems
    }
  });

  await Actor.exit();
} catch (err) {
  log.exception(err as Error, "Actor failed");
  await Actor.fail((err as Error).message);
}
