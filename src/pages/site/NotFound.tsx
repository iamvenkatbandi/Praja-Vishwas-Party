import Link from "@/components/Link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 py-32 text-center">
      <p className="font-display text-7xl font-semibold text-teal-700">404</p>
      <h1 className="font-display mt-4 text-3xl font-semibold">Page not found · పేజీ కనుగొనబడలేదు</h1>
      <Link href="/" className="mt-8 inline-block rounded-full bg-gold-500 px-7 py-4 font-semibold text-teal-950">Home · హోమ్</Link>
    </div>
  );
}
