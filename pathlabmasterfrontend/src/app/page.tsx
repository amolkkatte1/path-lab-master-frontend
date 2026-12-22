import Image from "next/image";
import Link from "next/link";

import { LoginForm } from "@/app/login-form";
import { redirectIfAuthenticated } from "@/lib/auth";

export default async function Home(props: PageProps<"/">) {
  await redirectIfAuthenticated();

  const searchParams = await props.searchParams;
  const hasInvalidCredentials = searchParams.error === "invalid";
  const hasUnsupportedRole = searchParams.error === "role";
  const hasServerError = searchParams.error === "server";

  return (
    <main className="relative min-h-screen bg-slate-100">
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/login_bg.jpg')" }}
      />
      <div className="absolute inset-0 bg-white/35" />

      <section className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center justify-start gap-8 px-4 pb-8 pt-18 sm:px-8 lg:flex-row lg:justify-between lg:gap-10 lg:px-12 lg:py-6">
        <div className="order-2 max-w-md rounded-[24px] border border-white/60 bg-white/55 p-6 text-center text-slate-950 shadow-[0_20px_60px_rgba(15,23,42,0.12)] backdrop-blur-md sm:p-8 lg:order-1 lg:text-left">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">
            PathLabMaster
          </p>
          <h2 className="mt-4 font-serif text-2xl leading-tight xl:text-3xl">
            Start managing your laboratory with confidence.
          </h2>
          <p className="mt-5 max-w-sm text-base leading-7 text-slate-700">
            Register your lab today and get a free 30-day demo with up to 100 patient registrations.
          </p>
          <Link
            href="/register"
            className="mt-7 inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-6 font-semibold text-white shadow-lg shadow-emerald-900/10 transition hover:bg-emerald-700"
          >
            Register Now
          </Link>
        </div>

        <div className="order-1 w-full max-w-[390px] rounded-[22px] bg-white/95 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.18)] backdrop-blur-sm sm:p-6 lg:order-2 lg:p-7">
          <div className="space-y-4">
            <div className="flex justify-center sm:justify-start">
              <Image
                src="/PM2.png"
                alt="Path Lab Master"
                width={132}
                height={30}
                priority
                className="w-[132px] object-contain"
              />
            </div>
            <h1 className="font-serif text-[1.9rem] leading-tight text-slate-950 sm:text-[2.2rem]">
              Log in to your Laboratory
            </h1>
            <p className="max-w-md text-sm leading-5 text-slate-600">
              Sign in to continue to your account and access the laboratory management system.
            </p>
          </div>

          {searchParams.registered === "1" && (
            <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
              Your lab is registered. Log in to start your free demo.
            </p>
          )}
          <LoginForm
            hasInvalidCredentials={hasInvalidCredentials}
            hasUnsupportedRole={hasUnsupportedRole}
            hasServerError={hasServerError}
          />
        </div>
      </section>
    </main>
  );
}
