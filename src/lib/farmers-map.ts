import type { ItLevel } from "./it-map";
import { legalZones } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/**
 * The Farmers' Wing's organisation map (Founder, 26 Dec 2026): for land owners, tenant farmers and farm workers, on everything about farming.
 * Hyderabad district is all city, so its 1 district, 15 constituencies, 16 mandals and 17 villages are not counted. A team can still be added there.
 */
export const farmersLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "The helpline and the departments", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Farmers Head", does: "Leads the wing in the state." },
      { people: 1, title: "Deputy Head", does: "Helps the State Farmers Head and stands in when needed." },
      { people: 1, title: "Crops and water in-charge", does: "Seeds, fertiliser, canals and farm power." },
      { people: 1, title: "Prices in-charge", does: "Buying centres and late crop payments." },
      { people: 1, title: "Tenants and workers in-charge", does: "Tenant proof and farm wages." },
      { people: 1, title: "Loss and loans in-charge", does: "Crop damage, insurance and bank loans." },
      { people: 1, title: "Women farmers in-charge", does: "Guides the woman farmer in every district." },
      { people: 1, title: "Farmer helpline in-charge", does: "Answers farmers' calls in Telugu." },
      { people: 1, title: "Village teams in-charge", does: "Tracks empty posts and gets them filled." },
    ],
  },
  {
    key: "district", name: "District", role: "Takes problems to the Collector", places: { AP: states.AP.districts.length, TG: states.TG.districts.length - 1 }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District Farmers Head", does: "Meets the Collector and the farm officers. Follows up until there is an answer." },
      { people: 1, title: "Crops and water in-charge", does: "Seeds, fertiliser, canals and farm power." },
      { people: 1, title: "Market in-charge", does: "Price problems and late payments." },
      { people: 1, title: "Tenants and workers in-charge", does: "Tenant proof and farm wages." },
      { people: 1, title: "Loss and loans in-charge", does: "Crop damage, insurance and bank loans." },
      { people: 1, title: "Woman farmer", does: "Leads the women farmers of the district." },
      { people: 1, title: "Family support in-charge", does: "Visits farm families in trouble and stays in touch." },
      { people: 1, title: "Village teams in-charge", does: "Trains the village leaders." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "Buying centres, papers and water", places: { AP: 175, TG: 119 - 15 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Farmers Coordinator", does: "Works with the constituency committee." },
      { people: 1, title: "Market in-charge", does: "Visits the buying centres in the harvest season." },
      { people: 1, title: "Tenants and workers in-charge", does: "Helps with papers and wages." },
      { people: 1, title: "Water in-charge", does: "Follows canals and tanks to the last field." },
    ],
    note: "Students and members join as harvest volunteers at the buying centres: open a team to add a seat for each.",
  },
  {
    key: "mandal", name: "Mandal", role: "Reaches the fields", places: { AP: 671, TG: 587 - 16 }, one: "mandal", many: "mandals",
    jobs: [
      { people: 1, title: "Mandal Farmers Head", does: "Meets the mandal farm officer every week." },
      { people: 1, title: "Crop loss in-charge", does: "Reaches a damaged field in 24 hours, takes photos and helps the farmer report it." },
      { people: 1, title: "Woman farmer", does: "Forms women farmer groups." },
    ],
    note: "One of the three is a tenant farmer, so their voice is always heard.",
  },
  {
    key: "village", name: "Village", role: "First person every farmer calls", places: { AP: 15431, TG: 10735 - 17 }, one: "village", many: "villages", holders: "village leaders",
    jobs: [
      { people: 1, title: "Village Farmers Leader", does: "Listens to farmers, writes down every problem and holds a meeting every month." },
      { people: 1, title: "Woman farmer", does: "Brings women to the meetings." },
      { people: 1, title: "Tenant farmer", does: "Speaks for tenant farmers." },
      { people: 1, title: "Farm worker", does: "Speaks for farm workers." },
      { people: 1, title: "Young farmer", does: "Helps with the phone, photos and forms." },
    ],
    note: "Start with the Village Farmers Leader and grow to the team of 5. Village teams are not counted in the full plan.",
  },
];

/** The seats of a new Farmers' Wing team at one level. */
export const farmersSeatTitles = (type: UnitType) =>
  (farmersLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The Farmers' Wing uses the Legal Wing's zones. Each zone has a head and three expert farmers, one for each of its main crops. */
export const farmersZoneSeat = (zone: string) => `Zone Farmers Head, ${zone}`;
export const cropSeat = (zone: string) => `Lead Crop Farmer, ${zone}`;
export const farmersZoneSeats = legalZones.flatMap((z) => [farmersZoneSeat(z.name), `${cropSeat(z.name)} x3`]);

export const farmersPanels: { title: string; items: [string, string][] }[] = [
  { title: "When a crop is damaged", items: [["At once", "The farmer calls the Village Farmers Leader"], ["In 24 hours", "The mandal in-charge visits and takes photos"], ["In 72 hours", "An insured crop's loss is reported on 14447 or the Crop Insurance app"], ["Every week", "The district follows up until there is an answer"]] },
  { title: "5 numbers checked every month", items: [["Problems", "Answered within 7 days"], ["Crop loss", "Fields reached within 24 hours"], ["Tenants", "Helped to get proof"], ["Payments", "Late crop payments released"], ["Villages", "With an active leader"]] },
  { title: "How it stays strong", items: [["Every week", "The Group Leader calls the village leaders"], ["Every month", "Village farmers' meeting (Rythu Sabha)"], ["Every 3 months", "Training, and inactive posts are refilled"], ["Every year", "Farmers rate our work, best teams get awards"], ["Always", "Every head has a stand-in"]] },
  { title: "Rules for everyone in the wing", items: [["Farmers first", "Most posts go to working farmers"], ["No money", "Never takes a rupee to help"], ["No clash", "Seed dealers and crop brokers cannot hold these posts"], ["No false hope", "Never promises a loan waiver or payment"], ["Peaceful", "No road blocks, permission for every protest"]] },
  { title: "Who it works with", items: [["Public Grievance Wing", "Pension, roads and other problems"], ["Women's Wing", "Women farmer groups"], ["Social Media Wing", "Farm videos and alerts"], ["Research Team", "Farm policy and promises"], ["Legal Wing", "Checks protest papers"]] },
];
