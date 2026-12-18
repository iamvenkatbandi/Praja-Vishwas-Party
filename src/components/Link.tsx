import { Link as RouterLink, type LinkProps } from "react-router";

/** Router link that takes `href` (as the pages were written for Next.js). */
export default function Link({ href, ...rest }: Omit<LinkProps, "to"> & { href: string }) {
  return <RouterLink to={href} {...rest} />;
}
