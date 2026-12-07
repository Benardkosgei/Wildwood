"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, Banknote, Boxes, Eye, Package, Pencil, ShoppingCart, Tags, Trash2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { API_V1 } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";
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
  description?: string | null;
  images?: { url: string; altText?: string | null }[];
  category?: { name: string } | null;
};

type Category = { id: string; name: string; slug: string };
type Order = { id: string; status: string; payableTotal: string };

export default function AdminOverviewPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`${API_V1}/products`).then((response) => response.json()),
      fetch(`${API_V1}/categories`).then((response) => response.json()),
      fetch(`${API_V1}/orders`, { headers: adminHeaders(false) }).then((r) => r.json()),
    ])
      .then(([productData, categoryData, orderData]) => {
        setProducts(Array.isArray(productData) ? productData : []);
        setCategories(Array.isArray(categoryData) ? categoryData : []);
        setOrders(Array.isArray(orderData) ? orderData : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const activeProducts = products.filter((product) => product.status === "ACTIVE").length;
  const lowStock = products.filter((product) => product.status === "ACTIVE" && product.stockQuantity < 5).length;
  const quoteProducts = products.filter((product) => product.regularPrice === null).length;
  const revenue = orders
    .filter((order) => order.status !== "CANCELLED" && order.status !== "REFUNDED")
    .reduce((sum, order) => sum + Number(order.payableTotal), 0);

  const metrics = [
    { label: "Active products", value: activeProducts, icon: Package, tone: "bg-[#e7efe3] text-[#173f35]" },
    { label: "Categories", value: categories.length, icon: Tags, tone: "bg-[#edf1e9] text-[#536154]" },
    { label: "Quote requested", value: quoteProducts, icon: AlertCircle, tone: "bg-[#fff2d7] text-[#8b6518]" },
    { label: "Low stock", value: lowStock, icon: Boxes, tone: "bg-[#fdebea] text-[#9a4b43]" },
    { label: "Total orders", value: orders.length, icon: ShoppingCart, tone: "bg-[#edf1e9] text-[#536154]" },
    {
      label: "Revenue",
      value: Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(revenue),
      icon: Banknote,
      tone: "bg-[#e7efe3] text-[#173f35]",
    },
  ];

  const columns: ColumnDef<Product>[] = [
    { accessorKey: "name", header: "Product", cell: (info) => <span className="font-semibold">{info.getValue<string>()}</span> },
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
            { label: "View", icon: <Eye size={16} />, onClick: () => router.push(`/admin/products/${row.original.id}`) },
            { label: "Edit", icon: <Pencil size={16} />, onClick: () => router.push(`/admin/products/${row.original.id}/edit`) },
            { label: "Archive", icon: <Trash2 size={16} />, destructive: true, onClick: () => router.push(`/admin/products/${row.original.id}/archive`) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#718071]">Dashboard</p>
          <h1 className="mt-1 text-3xl font-bold">Store overview</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/products" className="rounded-xl border border-[#dfe4dc] bg-white px-4 py-2.5 text-sm font-bold">
            Manage products
          </Link>
          <Link href="/admin/settings" className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white">
            Store settings
          </Link>
        </div>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <article key={metric.label} className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${metric.tone}`}>
                <Icon size={20} />
              </div>
              <p className="mt-5 text-3xl font-bold">{loading ? "-" : metric.value}</p>
              <p className="mt-1 text-sm text-[#718071]">{metric.label}</p>
            </article>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_.6fr]">
        <section className="rounded-2xl border border-[#dfe4dc] bg-white">
          <div className="flex items-center justify-between border-b border-[#edf0ea] px-5 py-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.12em] text-[#718071]">Catalogue</p>
              <h2 className="mt-1 font-bold">Recent products</h2>
            </div>
            <Link href="/admin/products" className="text-sm font-bold text-[#173f35] underline underline-offset-4">
              View all
            </Link>
          </div>
          <DataTable
            columns={columns}
            data={products.slice(0, 6)}
            searchPlaceholder="Search recent products"
            pageSize={6}
            emptyMessage={loading ? "Loading products..." : "No products found."}
          />
        </section>

        <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-[.12em] text-[#718071]">Categories</p>
          <h2 className="mt-1 font-bold">Active catalogue</h2>
          <div className="mt-5 space-y-2">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/category/${category.slug}`}
                target="_blank"
                className="flex items-center justify-between rounded-xl border border-[#edf0ea] px-4 py-3 text-sm font-semibold hover:border-[#173f35]"
              >
                <span>{category.name}</span>
                <span className="text-[#718071]">View</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
