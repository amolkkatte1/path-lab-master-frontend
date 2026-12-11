"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type PrefixGenderContextValue = {
  prefix: string;
  gender: string;
  setPrefix: (prefix: string) => void;
  setGender: (gender: string) => void;
};

type PrefixGenderProviderProps = {
  children: ReactNode;
  initialPrefix: string;
};

type FieldProps = {
  inputClassName: string;
  labelClassName: string;
};

const PrefixGenderContext = createContext<PrefixGenderContextValue | null>(null);

export const PATIENT_PREFIXES = [
  "Mr.",
  "Mrs.",
  "Ms.",
  "Miss.",
  "Dr.",
  "Dr.Mrs.",
  "Dr.Ms.",
  "Prof.",
  "Rev.",
  "Baby",
  "Baby of Mrs.",
  "Smt.",
  "Master",
  "Baby of",
] as const;

export function genderForPrefix(prefix: string) {
  if (["Mr.", "Master", "Baby"].includes(prefix)) return "Male";
  if (["Mrs.", "Ms.", "Miss.", "Dr.Mrs.", "Dr.Ms.", "Smt.", "Baby of Mrs."].includes(prefix)) return "Female";
  if (["Dr.", "Prof.", "Rev.", "Baby of"].includes(prefix)) return "Other";
  return "";
}

function usePrefixGender() {
  const context = useContext(PrefixGenderContext);
  if (!context) throw new Error("Prefix and gender fields must be inside PrefixGenderProvider.");
  return context;
}

export function PrefixGenderProvider({
  children,
  initialPrefix,
}: PrefixGenderProviderProps) {
  const defaultPrefix = PATIENT_PREFIXES.includes(initialPrefix as (typeof PATIENT_PREFIXES)[number])
    ? initialPrefix
    : "Mr.";
  const [prefix, setPrefix] = useState(defaultPrefix);
  const [gender, setGender] = useState(genderForPrefix(defaultPrefix));

  function updatePrefix(value: string) {
    setPrefix(value);
    setGender(genderForPrefix(value));
  }

  return (
    <PrefixGenderContext.Provider value={{ prefix, gender, setPrefix: updatePrefix, setGender }}>
      {children}
    </PrefixGenderContext.Provider>
  );
}

export function PrefixField({ inputClassName, labelClassName }: FieldProps) {
  const { prefix, setPrefix } = usePrefixGender();

  return (
    <label>
      <span className={labelClassName}>
        Prefix <span className="text-red-500">*</span>
      </span>
      <select
        name="prefix"
        value={prefix}
        onChange={(event) => setPrefix(event.target.value)}
        required
        className={inputClassName}
      >
        {PATIENT_PREFIXES.map((prefixOption) => (
          <option key={prefixOption}>{prefixOption}</option>
        ))}
      </select>
    </label>
  );
}

export function GenderField({ inputClassName, labelClassName }: FieldProps) {
  const { gender, setGender } = usePrefixGender();

  return (
    <label>
      <span className={labelClassName}>
        Gender <span className="text-red-500">*</span>
      </span>
      <select
        name="gender"
        value={gender}
        onChange={(event) => setGender(event.target.value)}
        required
        className={inputClassName}
      >
        <option value="">Select gender</option>
        <option>Male</option>
        <option>Female</option>
        <option>Other</option>
      </select>
    </label>
  );
}
