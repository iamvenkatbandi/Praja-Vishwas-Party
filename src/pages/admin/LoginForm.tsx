
import { useActionState } from "react";
import { loginAction } from "@/actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="mt-8 space-y-5">
      {state?.error && <p role="alert" className="rounded-md bg-red-50 text-red-800 px-4 py-3 text-sm">{state.error}</p>}
      <label className="block">
        <span className="text-sm font-semibold">Email</span>
        <input name="email" type="email" required autoComplete="username" className="mt-2 w-full rounded-md bg-white px-4 py-3 border border-line focus:outline-none focus:ring-2 focus:ring-teal-600" />
      </label>
      <label className="block">
        <span className="text-sm font-semibold">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className="mt-2 w-full rounded-md bg-white px-4 py-3 border border-line focus:outline-none focus:ring-2 focus:ring-teal-600" />
      </label>
      <button disabled={pending} className="w-full rounded-md bg-teal-700 text-white py-3.5 font-semibold hover:bg-teal-800 disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
