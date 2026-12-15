import { Inter, Fraunces, Noto_Sans_Telugu, Noto_Serif_Telugu } from "next/font/google";

export const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
export const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", axes: ["opsz", "SOFT"] });
export const teluguSans = Noto_Sans_Telugu({ subsets: ["telugu"], variable: "--font-telugu", display: "swap", weight: ["400", "500", "600", "700"] });
export const teluguSerif = Noto_Serif_Telugu({ subsets: ["telugu"], variable: "--font-telugu-serif", display: "swap", weight: ["500", "600", "700"] });

export const fontVars = `${inter.variable} ${fraunces.variable} ${teluguSans.variable} ${teluguSerif.variable}`;
