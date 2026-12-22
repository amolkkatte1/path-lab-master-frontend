"use client";

import { useActionState, useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";

import { registerLab } from "@/app/actions";
import { requiredRegistrationFields } from "./required-fields";

const sections = [
  {
    title: "Lab and contact details",
    fields: [
      ["labName", "Lab name", "text", "organization"],
      ["firstName", "First name", "text", "given-name"],
      ["lastName", "Last name", "text", "family-name"],
      ["personalMobileNumber", "Personal mobile", "tel", "mobile tel-national"],
      ["workMobileNumber", "Work mobile", "tel", "work tel-national"],
      ["mailId", "Email address", "email", "email"],
    ],
  },
  {
    title: "Lab address",
    fields: [
      ["address", "Address", "text", "address-line1"],
      ["landmark", "Landmark", "text", "address-line2"],
      ["city", "City", "text", "address-level2"],
      ["distirct", "District", "text", "off"],
      ["state", "State", "text", "address-level1"],
      ["country", "Country", "text", "country-name"],
      ["pincode", "PIN code", "text", "postal-code"],
    ],
  },
  {
    title: "Administrator login",
    fields: [
      ["userName", "Username", "text", "username"],
      ["password", "Password", "password", "new-password"],
      ["confirmPassword", "Confirm password", "password", "new-password"],
    ],
  },
] as const;

export function RegistrationForm() {
  const [state, action, pending] = useActionState(registerLab, null);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  return (
    <form action={action} className="mt-6 space-y-6">
      {sections.map(({ title, fields }) => (
        <fieldset key={title} className="min-w-0">
          <legend className="mb-3 w-full border-b border-slate-200 pb-2 text-lg font-semibold text-emerald-800">
            {title}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map(([name, label, type, autoComplete]) => (
              <label key={name} className={name === "address" ? "sm:col-span-2 lg:col-span-3" : ""}>
                <span className="mb-1 block text-sm font-semibold">
                  {label} {requiredRegistrationFields.has(name) && <span className="text-red-500">*</span>}
                </span>
                <div className={type === "password" ? "relative" : undefined}>
                  <input
                    name={name}
                    type={type === "password" && visiblePasswords[name] ? "text" : type}
                    autoComplete={autoComplete}
                    defaultValue={type === "password" ? "" : state?.values[name] ?? (name === "country" ? "India" : "")}
                    inputMode={type === "tel" || name === "pincode" ? "numeric" : undefined}
                    pattern={type === "tel" ? "[1-9][0-9]{9}" : name === "pincode" ? "[1-9][0-9]{5}" : undefined}
                    placeholder={type === "tel" ? "10 digits" : name === "pincode" ? "6 digits" : undefined}
                    required={requiredRegistrationFields.has(name)}
                    className={`h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100 ${type === "password" ? "pr-12" : ""}`}
                  />
                  {type === "password" && (
                    <button
                      type="button"
                      onClick={() => setVisiblePasswords((current) => ({ ...current, [name]: !current[name] }))}
                      className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 transition hover:text-slate-700"
                      aria-label={visiblePasswords[name] ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
                      aria-pressed={visiblePasswords[name] ?? false}
                    >
                      {visiblePasswords[name] ? <FiEyeOff className="h-5 w-5" /> : <FiEye className="h-5 w-5" />}
                    </button>
                  )}
                </div>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {state?.error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-11 w-full rounded-xl bg-emerald-600 px-6 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60 sm:w-auto"
      >
        {pending ? "Registering…" : "Start free demo"}
      </button>
    </form>
  );
}
