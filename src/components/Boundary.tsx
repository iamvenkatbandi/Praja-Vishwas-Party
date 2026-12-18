import { Component, Suspense, type ReactNode } from "react";
import { useLocation } from "react-router";
import { NotFoundError, RedirectError } from "@/lib/api";

type Props = { notFound: ReactNode; children: ReactNode; resetOnNavigate?: boolean };

class Catch extends Component<Props, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (error instanceof NotFoundError) return this.props.notFound;
    if (error instanceof RedirectError) return null;
    return (
      <div role="alert" className="mx-auto max-w-xl px-5 py-24 text-center">
        <p className="font-display text-3xl font-semibold">Something went wrong · ఏదో పొరపాటు జరిగింది</p>
        <button onClick={() => window.location.reload()} className="mt-8 rounded-full bg-gold-500 px-7 py-3 font-semibold text-teal-950">
          Try again · మళ్ళీ ప్రయత్నించండి
        </button>
      </div>
    );
  }
}

export function Loading() {
  return (
    <div className="grid min-h-[50vh] place-items-center" aria-busy="true" aria-live="polite">
      <span className="size-8 animate-spin rounded-full border-4 border-teal-100 border-t-teal-700" />
    </div>
  );
}

/** Shows a spinner while page data loads, and the not-found or error screen if it fails. Resets on navigation. */
export default function Boundary({ notFound, children, resetOnNavigate = true }: Props) {
  const { pathname, search } = useLocation();
  return (
    <Catch key={resetOnNavigate ? pathname + search : undefined} notFound={notFound}>
      <Suspense fallback={<Loading />}>{children}</Suspense>
    </Catch>
  );
}
