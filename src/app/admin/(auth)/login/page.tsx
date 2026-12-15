import Image from "next/image";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata = { title: "Sign in" };

export default async function Login() {
  if (await currentAdmin()) redirect("/admin");
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="relative hidden lg:flex flex-col justify-between bg-teal-900 text-white p-12 overflow-hidden">
        <div aria-hidden className="absolute inset-0 rays" />
        <div className="relative flex items-center gap-3">
          <Image src="/brand/mark.png" alt="" width={48} height={48} className="rounded-xl" />
          <span className="font-display text-xl font-semibold">Praja Vishwas Party</span>
        </div>
        <div className="relative">
          <p className="font-display text-5xl font-semibold leading-tight">Control room</p>
          <p className="mt-4 text-teal-100/85 text-lg max-w-md">Members, verification, recruitment and messages, in one secure place. Every action is logged.</p>
        </div>
        <p className="relative text-sm text-teal-100/60">Authorised party team only.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl font-semibold">Sign in</h1>
          <p className="mt-2 text-muted">Use the email and password the founder gave you.</p>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
