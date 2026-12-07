"use client";

import { useCallback, useEffect, useState } from "react";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type QuoteRequest = {
  id: string;
  createdAt: string;
  metadata: {
    productName?: string;
    productSku?: string;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string | null;
    quantity?: number;
    message?: string | null;
  } | null;
};

export default function AdminQuoteRequestsPage() {
  const [requests, setRequests] = useState<QuoteRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_V1}/quote-requests`, {
        headers: adminHeaders(false),
        cache: "no-store",
      });
      if (!response.ok) {
        const data = (await response.json()) as { message?: string | string[] };
        const msg = data.message;
        throw new Error(Array.isArray(msg) ? msg.join(", ") : (msg ?? "Could not load quote requests."));
      }
      const data = (await response.json()) as QuoteRequest[];
      setRequests(Array.isArray(data) ? data : []);
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : "Could not load quote requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-8 lg:px-8">
      <div>
        <p className="text-sm font-bold text-[#718071]">Sales enquiries</p>
        <h1 className="mt-1 text-3xl font-bold">Quote requests</h1>
        <p className="mt-2 text-sm text-[#718071]">
          Customers who requested pricing on products marked as quote-only.
        </p>
      </div>

      {notice && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">
          Loading quote requests…
        </p>
      ) : requests.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-[#ccd4c8] p-8 text-center text-sm text-[#718071]">
          No quote requests yet.
        </p>
      ) : (
        <div className="mt-6 space-y-3">
          {requests.map((req) => {
            const meta = req.metadata ?? {};
            return (
              <article
                key={req.id}
                className="rounded-2xl border border-[#dfe4dc] bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-[#172117]">
                      {meta.productName ?? "Unknown product"}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#718071]">
                      SKU: {meta.productSku ?? "—"} · {new Date(req.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {meta.quantity && (
                    <span className="rounded-full bg-[#edf1e9] px-3 py-1 text-xs font-bold text-[#315a43]">
                      Qty {meta.quantity}
                    </span>
                  )}
                </div>
                <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold text-[#718071]">Customer</dt>
                    <dd className="mt-0.5 text-[#172117]">{meta.customerName ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-[#718071]">Email</dt>
                    <dd className="mt-0.5">
                      {meta.customerEmail ? (
                        <a
                          href={`mailto:${meta.customerEmail}`}
                          className="font-semibold text-[#173f35] underline underline-offset-2"
                        >
                          {meta.customerEmail}
                        </a>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                  {meta.customerPhone && (
                    <div>
                      <dt className="text-xs font-semibold text-[#718071]">Phone</dt>
                      <dd className="mt-0.5 text-[#172117]">{meta.customerPhone}</dd>
                    </div>
                  )}
                  {meta.message && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-semibold text-[#718071]">Message</dt>
                      <dd className="mt-0.5 whitespace-pre-line text-[#536154]">{meta.message}</dd>
                    </div>
                  )}
                </dl>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
