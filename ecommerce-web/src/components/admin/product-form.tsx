"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { API_V1, mediaUrl } from "@/lib/api";
import { adminHeaders } from "@/lib/admin-api";

type Category = { id: string; name: string };
type ProductSpecification = { name: string; value: string };
type ProductImage = { id: string; url: string; altText: string | null; sortOrder: number };
type GalleryImage = { key: string; id?: string; file?: File; url: string; altText: string };
type ProductFormValues = {
  name: string;
  slug: string;
  sku: string;
  shortDescription: string;
  description: string;
  specifications: ProductSpecification[];
  regularPrice: string;
  stockQuantity: string;
  categoryId: string;
  currency: string;
};

const maxGalleryImages = 20;
const maxImageSize = 5 * 1024 * 1024;
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];

const emptyForm: ProductFormValues = {
  name: "",
  slug: "",
  sku: "",
  shortDescription: "",
  description: "",
  specifications: [],
  regularPrice: "",
  stockQuantity: "0",
  categoryId: "",
  currency: "KES",
};

async function responseData<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json() as T & { message?: string | string[] };
  if (!response.ok) {
    throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? fallback);
  }
  return data;
}

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<ProductFormValues>(emptyForm);
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  const [initialImageIds, setInitialImageIds] = useState<string[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(Boolean(productId));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [createdProductId, setCreatedProductId] = useState<string | null>(null);
  const previewUrls = useRef(new Set<string>());

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [categoryResponse, settingsResponse] = await Promise.all([
          fetch(`${API_V1}/categories`),
          fetch(`${API_V1}/store-settings/admin/settings`, { headers: adminHeaders(false) }),
        ]);
        if (!categoryResponse.ok || !settingsResponse.ok) throw new Error("Could not load product form settings.");
        const categoryData = await categoryResponse.json() as Category[];
        const storeSettings = await settingsResponse.json() as { currency?: string };
        if (active) setCategories(Array.isArray(categoryData) ? categoryData : []);
        if (active) setForm((current) => ({ ...current, currency: storeSettings.currency ?? "KES" }));

        if (productId) {
          const productResponse = await fetch(`${API_V1}/products/${productId}`);
          if (!productResponse.ok) throw new Error("Could not load product.");
          const product = await productResponse.json() as {
            name: string;
            slug: string;
            sku: string;
            regularPrice: string | null;
            stockQuantity: number;
            categoryId: string | null;
            currency: string;
            shortDescription: string | null;
            description: string | null;
            specifications: ProductSpecification[] | null;
            images: ProductImage[];
          } | null;
          if (!product) throw new Error("Product not found.");
          if (active) {
            setForm({
              name: product.name,
              slug: product.slug,
              sku: product.sku,
              shortDescription: product.shortDescription ?? "",
              description: product.description ?? "",
              specifications: product.specifications ?? [],
              regularPrice: product.regularPrice ?? "",
              stockQuantity: String(product.stockQuantity),
              categoryId: product.categoryId ?? "",
              currency: product.currency,
            });
            const productImages = product.images ?? [];
            setGallery(productImages.map((image) => ({
              key: image.id,
              id: image.id,
              url: image.url,
              altText: image.altText ?? "",
            })));
            setInitialImageIds(productImages.map((image) => image.id));
          }
        }
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load product form.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [productId]);

  function addImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (gallery.length + files.length > maxGalleryImages) {
      setNotice(`A product can have up to ${maxGalleryImages} images.`);
      return;
    }
    const invalidFile = files.find((file) => !allowedImageTypes.includes(file.type) || file.size > maxImageSize);
    if (invalidFile) {
      setNotice("Images must be PNG, JPEG, or WebP files no larger than 5 MB each.");
      return;
    }
    const newImages = files.map((file) => {
      const url = URL.createObjectURL(file);
      previewUrls.current.add(url);
      return {
        key: crypto.randomUUID(),
        file,
        url,
        altText: file.name.replace(/\.[^.]+$/, ""),
      };
    });
    setNotice("");
    setGallery((current) => [...current, ...newImages]);
  }

  function moveImage(index: number, offset: -1 | 1) {
    setGallery((current) => {
      const target = index + offset;
      if (target < 0 || target >= current.length) return current;
      const reordered = [...current];
      [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
      return reordered;
    });
  }

  function removeImage(index: number) {
    const image = gallery[index];
    if (image?.file) {
      URL.revokeObjectURL(image.url);
      previewUrls.current.delete(image.url);
    }
    setGallery((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  async function saveGallery(savedProductId: string) {
    const retainedIds = new Set(gallery.flatMap((image) => image.id ? [image.id] : []));
    for (const id of initialImageIds) {
      if (!retainedIds.has(id)) {
        await responseData(
          await fetch(`${API_V1}/products/${savedProductId}/images/${id}`, {
            method: "DELETE",
            headers: adminHeaders(false),
          }),
          "Could not remove product image.",
        );
        setInitialImageIds((current) => current.filter((imageId) => imageId !== id));
      }
    }

    const newImages = gallery.filter(
      (image): image is GalleryImage & { file: File } => Boolean(image.file),
    );
    let uploadedImages: ProductImage[] = [];
    if (newImages.length) {
      const body = new FormData();
      newImages.forEach((image) => body.append("files", image.file));
      uploadedImages = await responseData<ProductImage[]>(
        await fetch(`${API_V1}/products/${savedProductId}/images`, {
          method: "POST",
          headers: adminHeaders(false),
          body,
        }),
        "Could not upload product images.",
      );
      if (uploadedImages.length !== newImages.length) {
        throw new Error("Not all selected product images were uploaded.");
      }
    }

    let newImageIndex = 0;
    const savedGallery = gallery.map((image) => {
      if (image.id) return image;
      const uploaded = uploadedImages[newImageIndex++];
      return {
        key: uploaded.id,
        id: uploaded.id,
        url: uploaded.url,
        altText: image.altText,
      };
    });
    setGallery(savedGallery);
    setInitialImageIds(savedGallery.flatMap((image) => image.id ? [image.id] : []));

    const images = savedGallery.map((image) => {
      if (!image.id) throw new Error("An uploaded product image is missing its identifier.");
      return { id: image.id, altText: image.altText.trim() };
    });
    await responseData<ProductImage[]>(
      await fetch(`${API_V1}/products/${savedProductId}/images`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({ images }),
      }),
      "Could not update product gallery.",
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const body = {
        name: form.name,
        slug: form.slug,
        sku: form.sku,
        shortDescription: form.shortDescription,
        description: form.description,
        specifications: form.specifications.map(({ name, value }) => ({
          name: name.trim(),
          value: value.trim(),
        })),
        regularPrice: form.regularPrice ? Number(form.regularPrice) : null,
        ...(!productId && !createdProductId ? { stockQuantity: Number(form.stockQuantity) } : {}),
        categoryId: form.categoryId || undefined,
        currency: form.currency,
        ...(!productId && !createdProductId ? { status: "ACTIVE" } : {}),
      };
      const existingProductId = productId ?? createdProductId;
      const response = await fetch(existingProductId ? `${API_V1}/products/${existingProductId}` : `${API_V1}/products`, {
        method: existingProductId ? "PATCH" : "POST",
        headers: adminHeaders(),
        body: JSON.stringify(body),
      });
      const savedProduct = await responseData<{ id?: string }>(
        response,
        `Could not ${existingProductId ? "update" : "create"} product.`,
      );
      const savedProductId = existingProductId ?? savedProduct.id;
      if (!savedProductId) throw new Error("The product was saved without returning its identifier.");
      if (!existingProductId) setCreatedProductId(savedProductId);

      try {
        await saveGallery(savedProductId);
      } catch (error) {
        setNotice(
          `Product details were saved, but the gallery could not be fully updated: ${
            error instanceof Error ? error.message : "Unknown image error."
          }`,
        );
        return;
      }
      router.push(`/admin/products/${savedProductId}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : `Could not ${productId ? "update" : "create"} product.`);
    } finally {
      setBusy(false);
    }
  }

  const title = productId ? "Edit product" : "Add product";

  return (
    <div className="mx-auto max-w-[1000px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Catalogue / Products</p>
      <h1 className="mt-1 text-3xl font-bold">{title}</h1>
      {loading ? (
        <p className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6 text-sm text-[#718071]">Loading product…</p>
      ) : (
        <form onSubmit={submit} className="mt-6 rounded-2xl border border-[#dfe4dc] bg-white p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {([
              ["name", "Product name", "text"],
              ["slug", "Slug", "text"],
              ["sku", "SKU", "text"],
              ["regularPrice", "Price", "number"],
              ...(!productId ? [["stockQuantity", "Initial stock quantity", "number"] as const] : []),
            ] as const).map(([field, label, type]) => (
              <label key={field} className="text-sm font-semibold">
                {label}
                <input
                  required={field !== "regularPrice"}
                  type={type}
                  min={type === "number" ? "0" : undefined}
                  step={field === "regularPrice" ? "0.01" : undefined}
                  value={form[field]}
                  onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3 outline-none focus:border-[#173f35]"
                />
              </label>
            ))}
            <label className="text-sm font-semibold">
              Currency
              <input
                required
                minLength={3}
                maxLength={3}
                pattern="[A-Z]{3}"
                value={form.currency}
                onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value.toUpperCase() }))}
                className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3 outline-none focus:border-[#173f35]"
              />
            </label>
            <label className="text-sm font-semibold">
              Category
              <select
                value={form.categoryId}
                onChange={(event) => setForm((current) => ({ ...current, categoryId: event.target.value }))}
                className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3 outline-none focus:border-[#173f35]"
              >
                <option value="">Uncategorised</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-6 grid gap-4 border-t border-[#edf0ea] pt-6">
            <label className="text-sm font-semibold">
              Short description
              <textarea
                rows={3}
                value={form.shortDescription}
                onChange={(event) => setForm((current) => ({ ...current, shortDescription: event.target.value }))}
                className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3 outline-none focus:border-[#173f35]"
              />
            </label>
            <label className="text-sm font-semibold">
              Full description
              <textarea
                rows={6}
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                className="mt-2 w-full rounded-xl border border-[#dfe4dc] px-4 py-3 outline-none focus:border-[#173f35]"
              />
            </label>
          </div>
          <section className="mt-6 border-t border-[#edf0ea] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold">Specifications</h2>
                <p className="mt-1 text-xs text-[#718071]">Add product details such as material, dimensions, or capacity.</p>
              </div>
              <button
                type="button"
                onClick={() => setForm((current) => ({
                  ...current,
                  specifications: [...current.specifications, { name: "", value: "" }],
                }))}
                className="flex items-center gap-2 rounded-xl border border-[#dfe4dc] px-3 py-2 text-sm font-bold"
              >
                <Plus size={16} /> Add specification
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {form.specifications.map((specification, index) => (
                <div key={index} className="grid gap-3 rounded-xl bg-[#f7f8f4] p-3 sm:grid-cols-[1fr_1.5fr_auto]">
                  <label className="text-sm font-semibold">
                    Name
                    <input
                      required
                      maxLength={100}
                      value={specification.name}
                      onChange={(event) => setForm((current) => ({
                        ...current,
                        specifications: current.specifications.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, name: event.target.value } : item,
                        ),
                      }))}
                      className="mt-1 w-full rounded-lg border border-[#dfe4dc] bg-white px-3 py-2 outline-none focus:border-[#173f35]"
                    />
                  </label>
                  <label className="text-sm font-semibold">
                    Value
                    <input
                      required
                      maxLength={500}
                      value={specification.value}
                      onChange={(event) => setForm((current) => ({
                        ...current,
                        specifications: current.specifications.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, value: event.target.value } : item,
                        ),
                      }))}
                      className="mt-1 w-full rounded-lg border border-[#dfe4dc] bg-white px-3 py-2 outline-none focus:border-[#173f35]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setForm((current) => ({
                      ...current,
                      specifications: current.specifications.filter((_, itemIndex) => itemIndex !== index),
                    }))}
                    aria-label={`Remove specification ${index + 1}`}
                    className="self-end rounded-lg border border-[#ead5d2] p-2 text-[#9a4b43]"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </section>
          <section className="mt-6 border-t border-[#edf0ea] pt-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-bold">Product image &amp; gallery</h2>
                <p className="mt-1 text-xs text-[#718071]">
                  The first image is the primary product image. Upload up to {maxGalleryImages} PNG, JPEG, or WebP images, 5 MB each.
                </p>
              </div>
              <label className="cursor-pointer rounded-xl border border-[#dfe4dc] px-3 py-2 text-sm font-bold">
                Add images
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  onChange={addImages}
                  className="sr-only"
                />
              </label>
            </div>
            {gallery.length ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {gallery.map((image, index) => (
                  <article key={image.key} className="overflow-hidden rounded-xl border border-[#dfe4dc] bg-white">
                    <div className="relative aspect-[4/3] bg-[#edf1e9]">
                      <Image
                        src={mediaUrl(image.url)}
                        alt={image.altText || `Product gallery image ${index + 1}`}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                      {index === 0 && (
                        <span className="absolute left-2 top-2 rounded-full bg-[#173f35] px-2.5 py-1 text-xs font-bold text-white">
                          Primary image
                        </span>
                      )}
                    </div>
                    <div className="space-y-3 p-3">
                      <label className="block text-xs font-semibold">
                        Alt text
                        <input
                          value={image.altText}
                          maxLength={200}
                          onChange={(event) => setGallery((current) => current.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, altText: event.target.value } : item,
                          ))}
                          className="mt-1 w-full rounded-lg border border-[#dfe4dc] px-3 py-2 text-sm outline-none focus:border-[#173f35]"
                        />
                      </label>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-[#718071]">{image.file?.name ?? `Image ${index + 1}`}</span>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => moveImage(index, -1)}
                            disabled={index === 0}
                            aria-label={`Move image ${index + 1} earlier`}
                            className="rounded-lg border border-[#dfe4dc] p-2 disabled:opacity-40"
                          >
                            <ArrowUp size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveImage(index, 1)}
                            disabled={index === gallery.length - 1}
                            aria-label={`Move image ${index + 1} later`}
                            className="rounded-lg border border-[#dfe4dc] p-2 disabled:opacity-40"
                          >
                            <ArrowDown size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            aria-label={`Remove image ${index + 1}`}
                            className="rounded-lg border border-[#ead5d2] p-2 text-[#9a4b43]"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-[#f7f8f4] px-4 py-6 text-center text-sm text-[#718071]">
                No product images added yet.
              </p>
            )}
          </section>
          {productId && (
            <p className="mt-4 rounded-xl bg-[#f7f8f4] px-4 py-3 text-sm text-[#536154]">
              Stock is managed in <Link href="/admin/inventory" className="font-bold text-[#173f35] underline">Inventory</Link> so every adjustment is recorded.
            </p>
          )}
          {notice && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <Link
              href={productId ? `/admin/products/${productId}` : "/admin/products"}
              className="rounded-xl border border-[#dfe4dc] px-4 py-2.5 text-sm font-bold"
            >
              Cancel
            </Link>
            {createdProductId ? (
              <button type="submit" disabled={busy} className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                {busy ? "Saving…" : "Retry save"}
              </button>
            ) : (
              <button type="submit" disabled={busy} className="rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                {busy ? "Saving…" : productId ? "Save changes" : "Create product"}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
