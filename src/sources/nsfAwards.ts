import type { NsfGrantLeadRecord } from "../types.js";
import { cleanText, fetchJsonWithRetry, isoToNsfMdy, normalizeNsfDateToIso, parseUsdAmount } from "../utils.js";

export interface RawNsfAward {
  id?: string;
  title?: string;
  awardeeName?: string;
  awardee?: string;
  awardeeCity?: string;
  awardeeStateCode?: string;
  awardeeZipCode?: string;
  awardeePhone?: string;
  ueiNumber?: string;
  pdPIName?: string;
  piEmail?: string;
  poName?: string;
  poEmail?: string;
  dirAbbr?: string;
  orgLongName?: string;
  divAbbr?: string;
  fundProgramName?: string;
  transType?: string;
  fundsObligatedAmt?: string | number;
  estimatedTotalAmt?: string | number;
  date?: string;
  startDate?: string;
  expDate?: string;
  abstractText?: string;
}

interface NsfApiResponse {
  response?: {
    award?: RawNsfAward[];
  };
}

const PRINT_FIELDS = [
  "id",
  "title",
  "awardeeName",
  "awardeeCity",
  "awardeeStateCode",
  "awardeeZipCode",
  "awardeePhone",
  "ueiNumber",
  "pdPIName",
  "piEmail",
  "poName",
  "poEmail",
  "dirAbbr",
  "orgLongName",
  "divAbbr",
  "fundProgramName",
  "transType",
  "fundsObligatedAmt",
  "estimatedTotalAmt",
  "date",
  "startDate",
  "expDate",
  "abstractText"
].join(",");

export function normalizeNsfAward(raw: RawNsfAward, scrapedAt: string): NsfGrantLeadRecord | null {
  const awardId = cleanText(raw.id);
  const title = cleanText(raw.title);
  const awardeeName = cleanText(raw.awardeeName) ?? cleanText(raw.awardee);
  const awardDate = normalizeNsfDateToIso(raw.date) ?? normalizeNsfDateToIso(raw.startDate);

  if (!awardId || !title || !awardeeName || !awardDate) return null;

  const abstractRaw = cleanText(raw.abstractText);
  const abstractText = abstractRaw ? abstractRaw.slice(0, 2000) : null;

  return {
    recordId: `nsf-${awardId}`,
    source: "nsf-award-search-api",
    awardId,
    title,
    awardeeName,
    awardeeCity: cleanText(raw.awardeeCity),
    awardeeState: cleanText(raw.awardeeStateCode)?.toUpperCase() ?? null,
    awardeeZip: cleanText(raw.awardeeZipCode),
    awardeePhone: cleanText(raw.awardeePhone),
    ueiNumber: cleanText(raw.ueiNumber),
    piName: cleanText(raw.pdPIName),
    piEmail: cleanText(raw.piEmail)?.toLowerCase() ?? null,
    programOfficerName: cleanText(raw.poName),
    programOfficerEmail: cleanText(raw.poEmail)?.toLowerCase() ?? null,
    directorateCode: cleanText(raw.dirAbbr)?.toUpperCase() ?? null,
    directorateName: cleanText(raw.orgLongName),
    divisionCode: cleanText(raw.divAbbr)?.toUpperCase() ?? null,
    programName: cleanText(raw.fundProgramName),
    transactionType: cleanText(raw.transType),
    obligatedAmountUsd: parseUsdAmount(raw.fundsObligatedAmt),
    estimatedTotalAmountUsd: parseUsdAmount(raw.estimatedTotalAmt),
    awardDate,
    startDate: normalizeNsfDateToIso(raw.startDate),
    expirationDate: normalizeNsfDateToIso(raw.expDate),
    abstractText,
    sourceUrl: `https://www.nsf.gov/awardsearch/showAward?AWD_ID=${encodeURIComponent(awardId)}`,
    scrapedAt
  };
}

export async function fetchNsfAwards(opts: {
  maxFetch: number;
  sinceDateIso: string;
  keyword?: string;
  state?: string;
  scrapedAt: string;
}): Promise<NsfGrantLeadRecord[]> {
  const results: NsfGrantLeadRecord[] = [];
  const pageSize = 25;
  let offset = 1;

  while (results.length < opts.maxFetch && offset <= 1000) {
    const params = new URLSearchParams({
      rpp: String(pageSize),
      offset: String(offset),
      dateStart: isoToNsfMdy(opts.sinceDateIso),
      printFields: PRINT_FIELDS
    });
    if (opts.keyword) params.set("keyword", opts.keyword);
    if (opts.state) params.set("awardeeStateCode", opts.state.toUpperCase());

    const url = `https://api.nsf.gov/services/v1/awards.json?${params.toString()}`;
    const data = await fetchJsonWithRetry<NsfApiResponse>(url);
    const batch = data.response?.award ?? [];
    if (batch.length === 0) break;

    for (const raw of batch) {
      const normalized = normalizeNsfAward(raw, opts.scrapedAt);
      if (normalized) results.push(normalized);
    }

    offset += batch.length;
    if (batch.length < pageSize) break;
  }

  return results;
}
