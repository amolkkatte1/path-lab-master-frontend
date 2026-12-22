import Image from "next/image";
import Link from "next/link";

import { redirectIfAuthenticated } from "@/lib/auth";
import { RegistrationForm } from "./registration-form";

export const metadata = {
  title: "Register your laboratory",
  alternates: { canonical: "/register" },
};

export default async function RegisterPage() {
  await redirectIfAuthenticated();

  return (
    <main
      className="min-h-screen bg-slate-100 bg-cover bg-center px-4 py-6 sm:py-10"
      style={{ backgroundImage: "linear-gradient(#ffffff80, #ffffff80), url('/login_bg.jpg')" }}
    >
      <section className="mx-auto max-w-4xl rounded-[22px] bg-white/95 p-5 text-slate-900 shadow-[0_24px_80px_rgba(15,23,42,0.18)] backdrop-blur-sm sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <Image src="/PM2.png" alt="Path Lab Master" width={132} height={30} priority />
          <Link href="/" className="text-sm font-semibold text-sky-700 hover:underline">
            Back to login
          </Link>
        </div>
        <h1 className="mt-5 font-serif text-3xl sm:text-4xl">Register your laboratory</h1>
        <p className="mt-2 text-slate-600">
          Your free demo ends after 30 days or 100 patient registrations, whichever comes first.
        </p>
        <RegistrationForm />
      </section>
    </main>
  );
}
