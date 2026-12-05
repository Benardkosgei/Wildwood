"use client";

import { useState, type FormEvent } from "react";
import { API_V1 } from "@/lib/api";

type RequestQuoteFormProps = {
  productId: string;
  productName: string;
};

type ApiResponse = {
  message?: string | string[];
};

export function RequestQuoteForm({ productId, productName }: RequestQuoteFormProps) {
  const [state, setState] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setState("submitting");
    setErrorMessage("");

    try {
      const response = await fetch(`${API_V1}/quote-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          customerName: String(values.get("customerName") ?? "").trim(),
          customerEmail: String(values.get("customerEmail") ?? "").trim(),
          customerPhone: String(values.get("customerPhone") ?? "").trim(),
          quantity: Number(values.get("quantity")),
          message: String(values.get("message") ?? "").trim(),
        }),
      });

      let data: ApiResponse = {};
      try {
        data = (await response.json()) as ApiResponse;
      } catch {
        data = {};
      }

      if (!response.ok) {
        const message = Array.isArray(data.message)
          ? data.message.join(", ")
          : data.message;
        throw new Error(message ?? "Your request could not be sent. Please try again.");
      }

      form.reset();
      setState("success");
    } catch (reason) {
      setErrorMessage(reason instanceof Error ? reason.message : "Your request could not be sent. Please try again.");
      setState("error");
    }
  }

  if (state === "success") {
    return (
      <div role="status" className="rounded-2xl border border-[#c9ddca] bg-[#f0f7ef] p-5 text-sm leading-6 text-[#315a43]">
        <h2 className="text-lg font-bold">Quote request sent</h2>
        <p className="mt-2">
          The store has received your request for {productName}. We&apos;ll reply to the email address you provided.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {state === "error" && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
          {errorMessage}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-[#354536]">
          Your name
          <input
            name="customerName"
            autoComplete="name"
            required
            minLength={2}
            maxLength={100}
            className="mt-2 w-full rounded-xl border border-[#cfd7cb] bg-white px-4 py-3 font-normal outline-none focus:border-[#173f35]"
          />
        </label>
        <label className="block text-sm font-semibold text-[#354536]">
          Email address
          <input
            name="customerEmail"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            className="mt-2 w-full rounded-xl border border-[#cfd7cb] bg-white px-4 py-3 font-normal outline-none focus:border-[#173f35]"
          />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_150px]">
        <label className="block text-sm font-semibold text-[#354536]">
          Phone number <span className="font-normal text-[#718071]">(optional)</span>
          <input
            name="customerPhone"
            type="tel"
            autoComplete="tel"
            maxLength={40}
            className="mt-2 w-full rounded-xl border border-[#cfd7cb] bg-white px-4 py-3 font-normal outline-none focus:border-[#173f35]"
          />
        </label>
        <label className="block text-sm font-semibold text-[#354536]">
          Quantity
          <input
            name="quantity"
            type="number"
            min={1}
            max={10000}
            defaultValue={1}
            required
            className="mt-2 w-full rounded-xl border border-[#cfd7cb] bg-white px-4 py-3 font-normal outline-none focus:border-[#173f35]"
          />
        </label>
      </div>
      <label className="block text-sm font-semibold text-[#354536]">
        What would you like to know? <span className="font-normal text-[#718071]">(optional)</span>
        <textarea
          name="message"
          rows={4}
          maxLength={2000}
          className="mt-2 w-full resize-y rounded-xl border border-[#cfd7cb] bg-white px-4 py-3 font-normal outline-none focus:border-[#173f35]"
        />
      </label>
      <button
        type="submit"
        disabled={state === "submitting"}
        className="w-full rounded-full bg-[#173f35] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#245b4d] disabled:cursor-wait disabled:opacity-70 sm:w-auto"
      >
        {state === "submitting" ? "Sending request..." : "Send quote request"}
      </button>
      <p className="text-xs leading-5 text-[#718071]">
        Your request will be emailed to the store. We only use these details to respond to your enquiry.
      </p>
    </form>
  );
}
