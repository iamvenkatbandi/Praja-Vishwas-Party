import { useLocation } from "react-router";

export const usePathname = () => useLocation().pathname;
