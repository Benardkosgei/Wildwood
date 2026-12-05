"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  error?: string;
};

export function PasswordInput({ error, className = "", ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative mt-2">
      <input
        {...props}
        type={visible ? "text" : "password"}
        aria-invalid={error ? "true" : undefined}
        className={`w-full rounded-xl border bg-white py-3 pl-4 pr-11 text-sm font-normal text-[#172117] outline-none transition focus:border-[#173f35] ${
          error ? "border-red-400 focus:border-red-600" : "border-[#cfd7cb]"
        } ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[#536154] transition hover:bg-[#edf1e9] hover:text-[#173f35]"
      >
        {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
      </button>
    </div>
  );
}
