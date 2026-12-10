"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle, Banknote, Boxes, Eye,
  Package, Pencil, ShoppingCart, Tags,
  Trash2, TrendingUp, Users, FileText,
} from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { API_V1 } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";
import { DataTable } from "@/components/admin/data-table";
import { RowActions } from "@/components/admin/row-actions";

type Product = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  regularPrice: string | null;
  stockQuantity: number;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  shortDescription?: string | null;
  images?: { url: string; altText?: string | null }[];
  category?: { name: string } | null;
};

type Category = { id: string; name: string; slug: string };
type Order = { id: string; status: string; payableTotal: string; currency: string };
type Customer = { id: string };
type QuoteItem = { id: string; status: string };

type Metric = {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  tone: string;
  iconBg: string;
  href: string;
};

export default function AdminOverviewPage() {
  const router = useRouter();
  const [products, setProducts]   = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders]       = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [quotes, setQuotes]       = useState<QuoteItem[]>([]);
  const [loading, setLoading]     = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      adminFetch(`${API_V1}/products/admin/all`).then((r) => r.json()),
      adminFetch(`${API_V1}/categories/admin/all`).then((r) => r.json()),
      adminFetch(`${API_V1}/orders`).then((r) => r.json()),
      adminFetch(`${API_V1}/customers`).then((r) => r.json()),
      adminFetch(`${API_V1}/quote-requests`).then((r) => r.json()),
    ])
      .then(([productData, categoryData, orderData, customerData, quoteData]) => {
        if (!active) return;
        setProducts(Array.isArray(productData) ? productData : []);
        setCategories(Array.isArray(categoryData) ? categoryData : (categoryData?.items ?? []));
        setOrders(Array.isArray(orderData) ? orderData : []);
        setCustomers(Array.isArray(customerData) ? customerData : []);
        // quote-requests returns either array (old) or { items } (new)
        const qItems = Array.isArray(quoteData) ? quoteData : (quoteData?.items ?? []);
        setQuotes(qItems);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // ── Computed stats ────────────────────────────────────────────────────────
  const activeProducts  = products.filter((p) => p.status === "ACTIVE").length;
  const draftProducts   = products.filter((p) => p.status === "DRAFT").length;
  const lowStock        = products.filter((p) => p.status === "ACTIVE" && p.stockQuantity < 5).length;
  const pendingOrders   = orders.filter((o) => o.status === "PENDING_PAYMENT" || o.status === "PROCESSING").length;
  const pendingQuotes   = quotes.filter((q) => q.status === "PENDING").length;
  const revenue         = orders
    .filter((o) => o.status !== "CANCELLED" && o.status !== "REFUNDED")
    .reduce((sum, o) => sum + Number(o.payableTotal), 0);
  const currency        = orders[0]?.currency ?? "KES";

  const fmt = (n: number) =>
    Intl.NumberFormat("en-KE", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

  const metrics: Metric[] = [
    {
      label: "Active products",
      value: activeProducts,
      sub: draftProducts > 0 ? `${draftProducts} draft` : "All published",
      icon: Package,
      iconBg: "bg-[#e7efe3]",
      tone: "text-[#173f35]",
      href: "/admin/products",
    },
    {
      label: "Categories",
      value: categories.length,
      sub: "In catalogue",
      icon: Tags,
      iconBg: "bg-[#edf1e9]",
      tone: "text-[#536154]",
      href: "/admin/categories",
    },
    {
      label: "Low stock",
      value: lowStock,
      sub: lowStock > 0 ? "Need restocking" : "All good",
      icon: Boxes,
      iconBg: lowStock > 0 ? "bg-[#fdebea]" : "bg-[#edf1e9]",
      tone: lowStock > 0 ? "text-[#9a4b43]" : "text-[#536154]",
      href: "/admin/inventory",
    },
    {
      label: "Total orders",
      value: orders.length,
      sub: pendingOrders > 0 ? `${pendingOrders} pending` : "All fulfilled",
      icon: ShoppingCart,
      iconBg: pendingOrders > 0 ? "bg-[#fff2d7]" : "bg-[#edf1e9]",
      tone: pendingOrders > 0 ? "text-[#8b6518]" : "text-[#536154]",
      href: "/admin/orders",
    },
    {
      label: "Customers",
      value: customers.length,
      sub: "Registered accounts",
      icon: Users,
      iconBg: "bg-[#edf1e9]",
      tone: "text-[#536154]",
      href: "/admin/customers",
    },
    {
      label: "Quote requests",
      value: quotes.length,
      sub: pendingQuotes > 0 ? `${pendingQuotes} pending reply` : "All replied",
      icon: FileText,
      iconBg: pendingQuotes > 0 ? "bg-[#fff9eb]" : "bg-[#edf1e9]",
      tone: pendingQuotes > 0 ? "text-[#765b24]" : "text-[#536154]",
      href: "/admin/quote-requests",
    },
    {
      label: "Revenue",
      value: fmt(revenue),
      sub: "Excluding cancelled",
      icon: Banknote,
      iconBg: "bg-[#e7efe3]",
      tone: "text-[#173f35]",
      href: "/admin/payments",
    },
    {
      label: "Avg order value",
      value: orders.length > 0 ? fmt(revenue / orders.filter((o) => o.status !== "CANCELLED").length || 0) : fmt(0),
      sub: "Non-cancelled orders",
      icon: TrendingUp,
      iconBg: "bg-[#edf1e9]",
      tone: "text-[#536154]",
      href: "/admin/orders",
    },
    {
      label: "Quote backlog",
      value: pendingQuotes,
      sub: pendingQuotes === 1 ? "Needs reply" : pendingQuotes > 0 ? "Need reply" : "Inbox clear",
      icon: AlertCircle,
      iconBg: pendingQuotes > 0 ? "bg-[#fdebea]" : "bg-[#edf1e9]",
      tone: pendingQuotes > 0 ? "text-[#9a4b43]" : "text-[#536154]",
      href: "/admin/quote-requests",
    },
  ];

  const columns: ColumnDef<Product>[] = [
    {
      accessorKey: "name",
      header: "Product",
      cell: (info) => <span className="font-semibold">{info.getValue<string>()}</span>,
    },
    {
      id: "category",
      header: "Category",
      accessorFn: (row) => row.category?.name ?? "Uncategorised",
      cell: (info) => <span className="text-[#718071]">{info.getValue<string>()}</span>,
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: (info) => {
        const status = info.getValue<string>();
        return (
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${
            status === "ACTIVE"
              ? "bg-[#e7efe3] text-[#315a43]"
              : status === "DRAFT"
              ? "bg-[#fff2d7] text-[#8b6518]"
              : "bg-[#edf0ea] text-[#718071]"
          }`}>
            {status}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => (
        <RowActions
          label={`Actions for ${row.original.name}`}
          actions={[
            { label: "View",    icon: <Eye size={16} />,    onClick: () => router.push(`/admin/products/${row.original.id}`) },
            { label: "Edit",    icon: <Pencil size={16} />, onClick: () => router.push(`/admin/products/${row.original.id}/edit`) },
            { label: "Archive", icon: <Trash2 size={16} />, destructive: true, onClick: () => router.push(`/admin/products/${row.original.id}/archive`) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">

      {/* ── Page header ── */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#718071]">Dashboard</p>
          <h1 className="mt-1 text-3xl font-bold">Store overview</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/products/new" className="rounded-xl border border-[#dfe4dc] bg-white px-4 py-2.5 text-sm font-bold hover:border-[#173f35]">
            + Add product
          </Link>
          <Link href="/admin/settings" className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#245b4d]">
            Store settings
          </Link>
        </div>
      </div>

      {/* ── Metric cards — 1 col mobile / 2 col tablet / 3 col desktop ── */}
      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Link
              key={metric.label}
              href={metric.href}
              className="group flex items-center gap-5 rounded-2xl border border-[#dfe4dc] bg-white p-5 transition hover:border-[#173f35] hover:shadow-[0_4px_20px_rgba(23,63,53,.08)] active:scale-[.985]"
            >
              {/* Icon */}
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${metric.iconBg} ${metric.tone} transition group-hover:scale-105`}>
                <Icon size={22} />
              </div>

              {/* Text */}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-[.1em] text-[#9aaa9a]">{metric.label}</p>
                <p className={`mt-1 text-2xl font-bold leading-none ${loading ? "text-[#cdd4ca]" : "text-[#172117]"}`}>
                  {loading ? "—" : metric.value}
                </p>
                {metric.sub && (
                  <p className={`mt-1 text-xs font-medium ${metric.tone} opacity-80`}>
                    {loading ? "" : metric.sub}
                  </p>
                )}
              </div>

              {/* Chevron hint */}
              <svg
                className="shrink-0 text-[#cdd4ca] transition group-hover:translate-x-0.5 group-hover:text-[#173f35]"
                width="16" height="16" viewBox="0 0 16 16" fill="none"
              >
                <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </Link>
          );
        })}
      </div>

      {/* ── Recent products + Categories ── */}
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_.6fr]">

        <section className="rounded-2xl border border-[#dfe4dc] bg-white">
          <div className="flex items-center justify-between border-b border-[#edf0ea] px-5 py-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.12em] text-[#718071]">Catalogue</p>
              <h2 className="mt-0.5 font-bold">Recent products</h2>
            </div>
            <Link href="/admin/products" className="text-sm font-bold text-[#173f35] underline underline-offset-4 hover:text-[#245b4d]">
              View all
            </Link>
          </div>
          <DataTable
            columns={columns}
            data={products.slice(0, 6)}
            searchPlaceholder="Search recent products"
            pageSize={6}
            emptyMessage={loading ? "Loading products…" : "No products found."}
          />
        </section>

        <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.12em] text-[#718071]">Categories</p>
              <h2 className="mt-0.5 font-bold">Active catalogue</h2>
            </div>
            <Link href="/admin/categories" className="text-sm font-bold text-[#173f35] underline underline-offset-4 hover:text-[#245b4d]">
              Manage
            </Link>
          </div>
          <div className="mt-4 space-y-2">
            {loading ? (
              [1, 2, 3].map((n) => (
                <div key={n} className="h-11 animate-pulse rounded-xl bg-[#edf1e9]" />
              ))
            ) : categories.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#dfe4dc] p-4 text-center text-sm text-[#718071]">
                No categories yet.
              </p>
            ) : (
              categories.slice(0, 10).map((category) => (
                <Link
                  key={category.id}
                  href={`/admin/categories/${category.id}`}
                  className="flex items-center justify-between rounded-xl border border-[#edf0ea] px-4 py-3 text-sm font-semibold transition hover:border-[#173f35] hover:bg-[#fafbf8]"
                >
                  <span>{category.name}</span>
                  <svg className="text-[#cdd4ca]" width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </Link>
              ))
            )}
          </div>
        </section>

      </div>
    </div>
  );
}
