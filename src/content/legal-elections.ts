import type { ElectionType } from "@/lib/legal-elections";

/*
 * The first checklist for a candidate's nomination papers, copied to each new candidate, where a legal head can change it.
 * It is a guide: a lawyer must compare it with the notice and the forms of that election. Changing this file does not
 * change candidates that were already added.
 */

const DELHI = { name: "Nomination process, Chief Electoral Officer, Delhi", url: "https://ceodelhi.gov.in/PDFFolders/TrgMaterial/Nomination_Process.pdf" };
const HANDBOOK = { name: "Handbook for Candidates 2023, Election Commission of India", url: "https://ceoodisha.nic.in/docs/HandBooks/Handbook%20for%20Candidate-2023_Edition_2.pdf" };
const LOCAL = { name: "Local body nominations in Andhra Pradesh, The Hans India, March 2020", url: "https://thehansindia.com/andhra-pradesh/local-body-polls-here-are-the-prerequisites-to-file-nominations-in-the-elections-611147" };

const general = (form: string, deposit: string) => [
  `Nomination paper (${form}): newest form, every box filled in, signed by the candidate`,
  "Ten proposers have signed, and each is a voter of this constituency (one is enough only for a recognised party)",
  "Name, age (25 or above) and voter number are the same as in the voter list",
  "Certified copy of the voter list, if the candidate votes in another constituency",
  "Form 26 affidavit: no box empty (write Nil or Not applicable), every page signed and stamped",
  "Form 26 is sworn before a magistrate, notary or Oath Commissioner",
  "Every court case against the candidate is written in Form 26",
  "No-dues papers, if the candidate had a government house in the last 10 years",
  "Caste declaration and certificate, if the seat is reserved or the lower deposit is paid",
  "Forms A and B from the party: originals, signed in ink, given by 3 PM on the last day",
  `Deposit receipt: ${deposit}`,
  "Separate bank account for the election, opened at least one day before filing",
  "Photos in the size the form asks for",
  "Three free symbols, in order of choice, if the party has no symbol of its own",
  "Election Commission certificate, if dismissed from a government job in the last 5 years",
];

export const candidatePapers: Record<ElectionType, string[]> = {
  assembly: general("Form 2B", "₹10,000, or ₹5,000 for SC and ST candidates"),
  parliament: general("Form 2A", "₹25,000, or ₹12,500 for SC and ST candidates"),
  local: [
    "Nomination paper: the State Election Commission's own form, every box filled in and signed",
    "Aged 21 or above, and in the voter list of this village, mandal or town",
    "Proposer has signed, as the election notice asks",
    "Declaration of court cases, property, loans and education",
    "SC, ST or BC declaration, if the seat is reserved",
    "Deposit receipt, for the amount in the election notice",
    "Party's letter for the symbol, if this election is held on party symbols",
  ],
};

export const candidateSources: Record<ElectionType, { name: string; url: string }[]> = {
  assembly: [DELHI, HANDBOOK],
  parliament: [DELHI, HANDBOOK],
  local: [LOCAL],
};
