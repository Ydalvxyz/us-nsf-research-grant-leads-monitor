export interface ActorInput {
  keywords?: string[];
  states?: string[];
  directorates?: string[];
  minAmountUsd?: number;
  sinceDate?: string;
  maxItems?: number;
}

export interface NsfGrantLeadRecord {
  recordId: string;
  source: string;
  awardId: string;
  title: string;
  awardeeName: string;
  awardeeCity: string | null;
  awardeeState: string | null;
  awardeeZip: string | null;
  awardeePhone: string | null;
  ueiNumber: string | null;
  piName: string | null;
  piEmail: string | null;
  programOfficerName: string | null;
  programOfficerEmail: string | null;
  directorateCode: string | null;
  directorateName: string | null;
  divisionCode: string | null;
  programName: string | null;
  transactionType: string | null;
  obligatedAmountUsd: number | null;
  estimatedTotalAmountUsd: number | null;
  awardDate: string;
  startDate: string | null;
  expirationDate: string | null;
  abstractText: string | null;
  sourceUrl: string;
  scrapedAt: string;
}
