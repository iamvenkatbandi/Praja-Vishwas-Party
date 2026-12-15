// Districts as of December 2026. Andhra Pradesh: 28 (Polavaram and Markapuram added in 2025).
export const states = {
  AP: {
    en: "Andhra Pradesh",
    te: "ఆంధ్రప్రదేశ్",
    districts: [
      "Alluri Sitharama Raju", "Anakapalli", "Anantapur", "Annamayya", "Bapatla", "Chittoor",
      "Dr. B.R. Ambedkar Konaseema", "East Godavari", "Eluru", "Guntur", "Kakinada", "Krishna",
      "Kurnool", "Markapuram", "Nandyal", "NTR", "Palnadu", "Parvathipuram Manyam", "Polavaram",
      "Prakasam", "Sri Potti Sriramulu Nellore", "Sri Sathya Sai", "Srikakulam", "Tirupati",
      "Visakhapatnam", "Vizianagaram", "West Godavari", "YSR Kadapa",
    ],
  },
  TG: {
    en: "Telangana",
    te: "తెలంగాణ",
    districts: [
      "Adilabad", "Bhadradri Kothagudem", "Hanumakonda", "Hyderabad", "Jagtial", "Jangaon",
      "Jayashankar Bhupalpally", "Jogulamba Gadwal", "Kamareddy", "Karimnagar", "Khammam",
      "Kumuram Bheem Asifabad", "Mahabubabad", "Mahabubnagar", "Mancherial", "Medak",
      "Medchal-Malkajgiri", "Mulugu", "Nagarkurnool", "Nalgonda", "Narayanpet", "Nirmal",
      "Nizamabad", "Peddapalli", "Rajanna Sircilla", "Rangareddy", "Sangareddy", "Siddipet",
      "Suryapet", "Vikarabad", "Wanaparthy", "Warangal", "Yadadri Bhuvanagiri",
    ],
  },
  OTHER: { en: "Other state / outside India", te: "ఇతర రాష్ట్రం / విదేశం", districts: [] as string[] },
} as const;

export type StateCode = keyof typeof states;
export const stateCodes = Object.keys(states) as StateCode[];

export function isValidDistrict(state: StateCode, district: string) {
  if (state === "OTHER") return true;
  return (states[state].districts as readonly string[]).includes(district);
}
