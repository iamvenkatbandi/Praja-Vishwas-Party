import type { ItLevel } from "./it-map";
import { legalZones } from "./legal-map";
import { states } from "./places";
import type { UnitType } from "./types";

/**
 * The Traders and Small Business Wing's organisation map (Founder, 27 Dec 2026), for every shop, vendor and small factory that is already running.
 * Below the constituency it has two sides: the mandal with its villages, and the market groups of towns, street by street.
 * A first business under 35 stays with the Youth Wing, home business and self-help groups with the Women's Wing, and the pay of shop staff with the Workers' Wing.
 */
export const tradersLevels: ItLevel[] = [
  {
    key: "state", name: "State", role: "Guides every district", places: { AP: 1, TG: 1 }, one: "state", many: "states",
    jobs: [
      { people: 1, title: "State Traders' Head", does: "Leads the wing in the state and sits in the party's state committee." },
      { people: 1, title: "Deputy Head", does: "Helps the State Head and tracks districts with no team." },
      { people: 1, title: "Shops and services in-charge", does: "Every kind of shop and repair service." },
      { people: 1, title: "Street vendors in-charge", does: "Vending places and vendor loans." },
      { people: 1, title: "Hotels and food in-charge", does: "Food licence and clean kitchens." },
      { people: 1, title: "Markets and wholesale in-charge", does: "Market yards and wholesale markets." },
      { people: 1, title: "Small factories in-charge", does: "Power, land and permissions." },
      { people: 1, title: "Women in business in-charge", does: "Finds and trains women owners." },
      { people: 1, title: "Licences and tax in-charge", does: "State rules in simple Telugu." },
      { people: 1, title: "Loans and schemes in-charge", does: "Tracks bank and scheme delays." },
      { people: 1, title: "Payments and fraud in-charge", does: "Late payments and online fraud." },
      { people: 1, title: "Safety and loss in-charge", does: "Fire, flood and theft." },
      { people: 1, title: "Budget and demands in-charge", does: "Traders' problems become party demands." },
      { people: 1, title: "Help desk in-charge", does: "Gives each call a number." },
    ],
  },
  {
    key: "district", name: "District", role: "A free help day every month", places: { AP: states.AP.districts.length, TG: states.TG.districts.length }, one: "district", many: "districts",
    jobs: [
      { people: 1, title: "District Traders' Head", does: "Leads the district and sits in the party's district committee." },
      { people: 1, title: "Shops and services in-charge", does: "All shops, hotels and repair services." },
      { people: 1, title: "Street vendors in-charge", does: "Speaks to the municipality." },
      { people: 1, title: "Small factories in-charge", does: "Industrial areas and mills." },
      { people: 1, title: "Markets and wholesale in-charge", does: "Market yards and wholesale streets." },
      { people: 1, title: "Women in business in-charge", does: "Women owners and vendors." },
      { people: 1, title: "Licences and tax in-charge", does: "One free help day each month, with an accountant." },
      { people: 1, title: "Loans and schemes in-charge", does: "Goes to the bank with the trader." },
      { people: 1, title: "Safety and loss in-charge", does: "Reaches the shop the same day." },
      { people: 1, title: "Payments and fraud in-charge", does: "Late payments and online fraud." },
      { people: 1, title: "Teams in-charge", does: "Village, ward and market groups." },
    ],
  },
  {
    key: "constituency", name: "Constituency", role: "Teams in villages, wards and markets", places: { AP: 175, TG: 119 }, one: "constituency", many: "constituencies",
    jobs: [
      { people: 1, title: "Traders' Coordinator", does: "Leads the constituency and sits in its committee." },
      { people: 1, title: "Licences and loans in-charge", does: "The first senior person to call." },
      { people: 1, title: "Street vendors in-charge", does: "Visits every vending place." },
      { people: 1, title: "Village teams in-charge", does: "Visits every mandal, every month." },
      { people: 1, title: "Town teams in-charge", does: "Finds a leader for every ward." },
      { people: 1, title: "Market groups in-charge", does: "Visits every main street." },
      { people: 1, title: "Women in business in-charge", does: "Finds women leaders." },
    ],
  },
  {
    key: "mandal", name: "Mandal", role: "Help with papers, loans and losses", places: { AP: 671, TG: 587 }, one: "mandal", many: "mandals",
    jobs: [
      { people: 1, title: "Mandal Traders' Leader", does: "Guides the village leaders and sits in the mandal committee." },
      { people: 1, title: "Mandal Business Help Contact", does: "Checks papers before they are sent. The trader keeps every original." },
    ],
  },
  {
    key: "village", name: "Village", role: "Help near home", places: { AP: 15431, TG: 10735 }, one: "village", many: "villages", holders: "village leaders",
    jobs: [
      { people: 1, title: "Village Traders' Leader", does: "A shopkeeper who runs the monthly traders' meeting." },
      { people: 1, title: "Papers and loans helper", does: "Licence, registration and loan forms." },
      { people: 1, title: "Phone payments helper", does: "QR payments and safety from fraud." },
      { people: 1, title: "Woman owner", does: "Speaks for women who run a business." },
      { people: 1, title: "Weekly market helper", does: "Vendors at the village santha." },
    ],
    note: "Start with the Village Traders' Leader and grow to the team of 5. Each helper keeps in touch with 10 shops. Village teams are not counted in the full plan. The monthly meeting takes 1 hour, after the shops close, and is open to every trader. Farmers who sell their crop stay with the Farmers' Wing.",
  },
  {
    // The number of market groups depends on the town, so the page shows no target.
    key: "market", name: "Market group", role: "Street by street", places: { AP: 0, TG: 0 }, one: "market group", many: "market groups", holders: "10 or more businesses in each group",
    jobs: [
      { people: 1, title: "Market Group Leader", does: "Holds a 30-minute meeting once a month, before the shops open." },
      { people: 1, title: "Papers helper", does: "Licences, registration and notices." },
      { people: 1, title: "Loans helper", does: "Helps make the loan file. The bank decides." },
      { people: 1, title: "Shop safety helper", does: "Fire checks, and photos and papers after a loss." },
      { people: 1, title: "Woman owner", does: "Speaks for women who run a business." },
    ],
    note: "A group is one market street, vending place, industrial area, market yard or wholesale market. These 5 people run it, and are not counted in the full plan. A group above 50 businesses becomes 2 groups. Once a month all group leaders of a town sit together at the Town Traders' Table.",
  },
];

/** The seats of a new Traders Wing team at one level. */
export const tradersSeatTitles = (type: UnitType | "market") =>
  (tradersLevels.find((l) => l.key === type)?.jobs ?? []).flatMap((j) => Array.from({ length: j.people }, () => j.seat ?? j.title));

/** The Traders Wing uses the Legal Wing's zones. Each zone has these five people; the Telugu titles are drafts. */
export const tradersZoneJobs: { title: string; te: string }[] = [
  { title: "Zone Traders' Head", te: "జోన్ వ్యాపారుల విభాగం అధిపతి" },
  { title: "Zone Traders' Trainer", te: "జోన్ వ్యాపారుల విభాగం శిక్షకులు" },
  { title: "Zone Tax Guide", te: "జోన్ పన్నుల మార్గదర్శి" },
  { title: "Zone Loan Guide", te: "జోన్ రుణాల మార్గదర్శి" },
  { title: "Zone Women in Business Leader", te: "జోన్ మహిళా వ్యాపారుల నాయకురాలు" },
];
export const tradersZoneSeat = (zone: string, job = tradersZoneJobs[0].title) => `${job}, ${zone}`;
export const tradersZoneSeats = legalZones.flatMap((z) => tradersZoneJobs.map((j) => tradersZoneSeat(z.name, j.title)));

export const tradersPanels: { title: string; items: [string, string][] }[] = [
  { title: "Rules for everyone in the wing", items: [["No collections", "Never collect money from a shop. When the party starts taking donations, they go only to the Finance team, with a receipt"], ["No forced closing", "Never make a shop close for a bandh"], ["Honest business", "Help people pay tax correctly, never to hide it"], ["No bribes", "Never pay or carry money to an officer"], ["Fair to staff", "A leader pays staff on time and employs no child"], ["Small traders first", "At least 2 of every 3 posts go to small shopkeepers, vendors and small unit owners"], ["Election time", "No help days, no gifts, and no names collected for benefits"]] },
  { title: "How we keep the wing clean", items: [["Poster in shops", "Pay no money to anyone in our name"], ["Complaint number", "Goes to the Ethics Committee, not the local leader"], ["Own business told", "Leaders write down their business before getting a post"], ["No favours", "A leader's own shop gets no special help"], ["Quick action", "The post is paused while a complaint is checked"]] },
  { title: "Who can join", items: [["Can join", "Any small business owner aged 18 or above: shopkeepers, vendors, hotel, small factory, workshop and vehicle owners, in any traders' association or none"], ["Check first with the Legal Wing", "Ration shop dealers, government contractors and suppliers, and anyone with a court case about the business"], ["Cannot join", "Serving state and central government staff"], ["Help is for all", "Member or not. Never ask for a vote or money in return"]] },
  { title: "When a shop has a loss", items: [["First hour", "Call 101 or 112. Keep people safe"], ["First day", "Our person comes. The owner tells the insurance company"], ["First week", "Photos, stock list and police paper"], ["First month", "Help with the claim or a loan"], ["Until it is settled", "One named person calls the family"]] },
  { title: "When a vendor is told to move", items: [["1. Ask", "For the written notice. Take photos"], ["2. Check", "The vending certificate"], ["3. Municipality", "The district asks for time and another place"], ["4. Legal Wing", "Steps in if the law was not followed"]] },
  { title: "How buying together works", items: [["1. List", "Shops write what they all need"], ["2. Ask prices", "From 3 or more suppliers"], ["3. Order", "Each shop orders in its own name"], ["4. Pay", "Each shop pays the supplier directly. The party never touches the money"], ["5. Sell", "Each shop sets its own selling price. We never fix prices"], ["Before starting", "The Legal Wing checks this plan"]] },
  { title: "Simple tools that protect a shop", items: [["Papers file", "All licences and dates in one place"], ["Daily account book", "Sales and costs, written every day"], ["Stock photos", "Taken every month, useful for insurance"], ["Fire check", "Wires, gas and exit, twice a year"], ["Weekly phone hour", "One fixed hour to ask an accountant"]] },
  { title: "Numbers every leader should know", items: [["112", "Any emergency"], ["101", "Fire"], ["1930", "Money lost online"], ["15100", "Free legal aid"], ["1800 103 4786", "GST help desk"], ["83088 09334", "Udyam help, weekdays"]] },
  { title: "How trader leaders are made", items: [["3-month trial", "Work first, then the full post"], ["Leaders' course", "Speaking, rules and phone skills"], ["Guide", "Each leader trains 1 new trader"], ["Trained stand-in", "Ready when the leader is busy at the shop"], ["Yearly meet", "The best market groups are honoured"]] },
  { title: "How market groups grow", items: [["1. Start small", "10 towns, with one main street and one vending place in each"], ["2. Fixed day", "The same day and place every month"], ["3. Bring one", "Each active trader invites 1 more"], ["4. Split", "A group above 50 becomes 2 groups"], ["5. Next towns", "Copy what worked"]] },
  { title: "From the market street to the Assembly", items: [["1. Find", "Trusted traders in each group"], ["2. Trial", "3 months of real work"], ["3. Train", "Speaking, rules and phone skills"], ["4. Local seat", "Village, ward or town elections"], ["5. Assembly", "The name goes to the Candidate Screening Committee. The Legal Wing first checks any running government contract"]] },
  { title: "Every mandal and town gets a colour each month", items: [["Green", "Most teams held their meeting. Gets praise and more support"], ["Yellow", "Few teams met. The constituency calls and helps"], ["Red", "No meeting for 3 months. A new leader is chosen"]] },
  { title: "5 numbers checked every month", items: [["Teams", "Villages, wards and market groups that are active"], ["Meetings", "Held this month"], ["Papers", "Traders helped with a licence or loan file"], ["Problems", "Cases closed"], ["Women", "Women in posts"]] },
  { title: "Who it works with", items: [["Professionals' Wing", "Accountants for the free help day"], ["Legal Wing", "Checks rules and hard cases"], ["IT Wing", "Online selling and safe payments"], ["Research Team", "Turns problems into policy"], ["Weavers and artisans", "Can join here until their own wing starts"]] },
];
