import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import Ajv from "ajv";
import { normalizeNsfAward } from "../src/sources/nsfAwards.js";
import { isoToNsfMdy, matchesFilters, normalizeNsfDateToIso } from "../src/utils.js";

const schemaPath = resolve(process.cwd(), ".actor/dataset_schema.json");
const datasetSchema = JSON.parse(readFileSync(schemaPath, "utf8"));
const ajv = new Ajv({ allErrors: true });
const validateRecord = ajv.compile(datasetSchema.fields);

test("normalizeNsfAward extracts PI email, funding, and validates against dataset_schema.json", () => {
  const rec = normalizeNsfAward(
    {
      id: "2636325",
      title: "CAREER: Nonlinear biomimetic hydrogels using a dual-network strategy",
      awardeeName: "University of California-Davis",
      awardeeCity: "DAVIS",
      awardeeStateCode: "CA",
      awardeeZipCode: "956186153",
      awardeePhone: "5307547700",
      ueiNumber: "TX2DAGQPENZ5",
      pdPIName: "Aidan E Gilchrist",
      piEmail: "GILCHRIST@UCDAVIS.EDU",
      poName: "Nitsa Rosenzweig",
      poEmail: "nirosenz@nsf.gov",
      dirAbbr: "MPS",
      orgLongName: "Directorate for Mathematical and Physical Sciences",
      divAbbr: "MRS",
      fundProgramName: "BIOMATERIALS PROGRAM",
      transType: "Continuing Grant",
      fundsObligatedAmt: "449040",
      estimatedTotalAmt: "749688",
      date: "12/09/2026",
      startDate: "07/01/2027",
      expDate: "06/30/2032",
      abstractText: "Biomimetic hydrogel research abstract."
    },
    "2026-12-22T20:00:00.000Z"
  );

  assert.ok(rec);
  assert.equal(rec.awardDate, "2026-12-09");
  assert.equal(rec.piEmail, "gilchrist@ucdavis.edu");
  assert.equal(rec.obligatedAmountUsd, 449040);
  assert.equal(validateRecord(rec), true, JSON.stringify(validateRecord.errors));
});

test("normalizeNsfAward validates minimal award with null optional fields", () => {
  const rec = normalizeNsfAward(
    {
      id: "2699999",
      title: "Minimal Quantum Computing Grant",
      awardeeName: "MIT",
      date: "12/01/2026"
    },
    "2026-12-22T20:00:00.000Z"
  );

  assert.ok(rec);
  assert.equal(rec.piName, null);
  assert.equal(rec.piEmail, null);
  assert.equal(rec.obligatedAmountUsd, null);
  assert.equal(validateRecord(rec), true, JSON.stringify(validateRecord.errors));
});

test("matchesFilters applies state, directorate, minAmountUsd, keyword, and date helpers", () => {
  assert.equal(normalizeNsfDateToIso("12/09/2026"), "2026-12-09");
  assert.equal(isoToNsfMdy("2026-10-01"), "10/01/2026");

  const rec = normalizeNsfAward(
    {
      id: "2636325",
      title: "Quantum Photonics Lab",
      awardeeName: "Stanford University",
      awardeeStateCode: "CA",
      dirAbbr: "ENG",
      fundsObligatedAmt: "500000",
      date: "12/10/2026"
    },
    "2026-12-22T20:00:00.000Z"
  );

  assert.ok(rec);
  assert.equal(
    matchesFilters(rec, {
      states: ["CA"],
      directorates: ["ENG"],
      minAmountUsd: 250000,
      keywords: ["quantum"],
      sinceDate: "2026-12-01"
    }),
    true
  );
  assert.equal(matchesFilters(rec, { minAmountUsd: 750000 }), false);
  assert.equal(matchesFilters(rec, { directorates: ["BIO"] }), false);
});
