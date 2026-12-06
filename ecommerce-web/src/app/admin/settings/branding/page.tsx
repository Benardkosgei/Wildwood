"use client";

import { useEffect, useState, type FormEvent } from "react";
import { API_URL, API_V1 } from "@/lib/api";
import { adminHeaders, notifyStoreSettingsUpdated } from "@/lib/admin-api";

type SocialLinks = {
  facebookUrl: string;
  tiktokUrl: string;
  instagramUrl: string;
  whatsappUrl: string;
  youtubeUrl: string;
};

type BrandingSettings = { storeName: string; logoUrl: string; faviconUrl: string } & SocialLinks;

const socialNetworks: { key: keyof SocialLinks; label: string; placeholder: string }[] = [
  { key: "facebookUrl", label: "Facebook", placeholder: "https://www.facebook.com/your-page" },
  { key: "tiktokUrl", label: "TikTok", placeholder: "https://www.tiktok.com/@your-account" },
  { key: "instagramUrl", label: "Instagram", placeholder: "https://www.instagram.com/your-account" },
  { key: "whatsappUrl", label: "WhatsApp", placeholder: "https://wa.me/254700000000" },
  { key: "youtubeUrl", label: "YouTube", placeholder: "https://www.youtube.com/@your-channel" },
];

function mediaUrl(path: string) {
  return path.startsWith("http") ? path : `${API_URL}${path}`;
}

export default function BrandingSettingsPage() {
  const [settings, setSettings] = useState<BrandingSettings>({
    storeName: "Wildwood",
    logoUrl: "",
    faviconUrl: "",
    facebookUrl: "",
    tiktokUrl: "",
    instagramUrl: "",
    whatsappUrl: "",
    youtubeUrl: "",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [socialBusy, setSocialBusy] = useState(false);
  const [socialNotice, setSocialNotice] = useState("");
  const [socialError, setSocialError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API_V1}/store-settings/admin/settings`, { headers: adminHeaders(false) })
      .then(async (response) => {
        const data = await response.json() as Partial<BrandingSettings> & { message?: string | string[] };
        if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not load branding settings.");
        return data;
      })
      .then((data) => {
        if (active) {
          setSettings({
            storeName: data.storeName ?? "Wildwood",
            logoUrl: data.logoUrl ?? "",
            faviconUrl: data.faviconUrl ?? "",
            facebookUrl: data.facebookUrl ?? "",
            tiktokUrl: data.tiktokUrl ?? "",
            instagramUrl: data.instagramUrl ?? "",
            whatsappUrl: data.whatsappUrl ?? "",
            youtubeUrl: data.youtubeUrl ?? "",
          });
        }
      })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load branding settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveSocialLinks(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const socialLinks = {
      facebookUrl: settings.facebookUrl.trim(),
      tiktokUrl: settings.tiktokUrl.trim(),
      instagramUrl: settings.instagramUrl.trim(),
      whatsappUrl: settings.whatsappUrl.trim(),
      youtubeUrl: settings.youtubeUrl.trim(),
    };
    setSocialBusy(true);
    setSocialNotice("");
    setSocialError(false);
    try {
      const response = await fetch(`${API_V1}/store-settings/admin/settings`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify(socialLinks),
      });
      const data = await response.json() as { message?: string | string[] };
      if (!response.ok) {
        throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not save social media links.");
      }
      setSettings((current) => ({ ...current, ...socialLinks }));
      notifyStoreSettingsUpdated();
      setSocialNotice("Social media links saved.");
    } catch (error) {
      setSocialError(true);
      setSocialNotice(error instanceof Error ? error.message : "Could not save social media links.");
    } finally {
      setSocialBusy(false);
    }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    const file = body.get("file");
    if (!(file instanceof File) || !file.name) {
      setNotice("Choose a logo image first.");
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setNotice("Logo must be a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice("Logo must be 5 MB or smaller.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/store-settings/admin/logo`, {
        method: "POST",
        headers: adminHeaders(false),
        body,
      });
      const data = await response.json() as { logoUrl?: string; message?: string | string[] };
      if (!response.ok || !data.logoUrl) {
        throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not upload logo.");
      }
      const logoUrl = data.logoUrl;
      setSettings((current) => ({ ...current, logoUrl }));
      notifyStoreSettingsUpdated();
      form.reset();
      setNotice("Store logo uploaded.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not upload logo.");
    } finally {
      setBusy(false);
    }
  }

  async function removeLogo() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/store-settings/admin/logo`, {
        method: "DELETE",
        headers: adminHeaders(false),
      });
      const data = await response.json() as { logoUrl?: string | null; message?: string | string[] };
      if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not remove logo.");
      setSettings((current) => ({ ...current, logoUrl: "" }));
      notifyStoreSettingsUpdated();
      setNotice("Store logo removed.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not remove logo.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadFavicon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    const file = body.get("file");
    if (!(file instanceof File) || !file.name) {
      setNotice("Choose a favicon image first.");
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setNotice("Favicon must be a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice("Favicon must be 5 MB or smaller.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/store-settings/admin/favicon`, {
        method: "POST",
        headers: adminHeaders(false),
        body,
      });
      const data = await response.json() as { faviconUrl?: string; message?: string | string[] };
      if (!response.ok || !data.faviconUrl) {
        throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not upload favicon.");
      }
      setSettings((current) => ({ ...current, faviconUrl: data.faviconUrl! }));
      notifyStoreSettingsUpdated(data.faviconUrl);
      form.reset();
      setNotice("Favicon uploaded.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not upload favicon.");
    } finally {
      setBusy(false);
    }
  }

  async function removeFavicon() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`${API_V1}/store-settings/admin/favicon`, {
        method: "DELETE",
        headers: adminHeaders(false),
      });
      const data = await response.json() as { message?: string | string[] };
      if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(", ") : data.message ?? "Could not remove favicon.");
      setSettings((current) => ({ ...current, faviconUrl: "" }));
      notifyStoreSettingsUpdated(null);
      setNotice("Favicon removed.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not remove favicon.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-7">
      <div className="border-b border-[#edf0ea] pb-5">
        <h2 className="text-xl font-bold">Store branding</h2>
        <p className="mt-1 text-sm text-[#718071]">Upload a square or horizontal logo. PNG, JPEG, and WebP files up to 5 MB are supported.</p>
      </div>
      {loading ? (
        <p className="py-6 text-sm text-[#718071]">Loading branding…</p>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-5">
            <div className="grid h-28 w-48 place-items-center overflow-hidden rounded-xl border border-dashed border-[#cfd7cb] bg-[#f7f8f4] p-3">
              {settings.logoUrl ? (
                <div
                  role="img"
                  aria-label={`${settings.storeName} logo`}
                  className="h-full w-full bg-contain bg-center bg-no-repeat"
                  style={{ backgroundImage: `url("${mediaUrl(settings.logoUrl)}")` }}
                />
              ) : (
                <span className="text-sm text-[#718071]">No logo uploaded</span>
              )}
            </div>
            <div>
              <p className="font-semibold">{settings.storeName}</p>
              <p className="mt-1 text-sm text-[#718071]">Current store name</p>
              {settings.logoUrl && (
                <button type="button" disabled={busy} onClick={removeLogo} className="mt-3 text-sm font-bold text-[#9a4b43] underline underline-offset-2 disabled:opacity-60">
                  Remove logo
                </button>
              )}
            </div>
          </div>
          <form onSubmit={upload} className="mt-6 border-t border-[#edf0ea] pt-5">
            <label className="block text-sm font-semibold">
              Logo file
              <input
                type="file"
                name="file"
                accept="image/png,image/jpeg,image/webp"
                required
                className="mt-2 block w-full rounded-xl border border-[#dfe4dc] bg-white px-4 py-3 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-[#edf1e9] file:px-3 file:py-2 file:font-bold"
              />
            </label>
            {notice && <p role="status" className="mt-5 rounded-xl bg-[#edf1e9] px-4 py-3 text-sm">{notice}</p>}
            <div className="mt-5 flex justify-end">
              <button type="submit" disabled={busy} className="rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
                {busy ? "Uploading…" : "Upload logo"}
              </button>
            </div>
          </form>

          <div className="mt-8 border-t border-[#edf0ea] pt-6">
            <h3 className="text-lg font-bold">Browser favicon</h3>
            <p className="mt-1 text-sm leading-6 text-[#718071]">Upload a square PNG, JPEG, or WebP image up to 5 MB. It will appear in browser tabs for the storefront and admin.</p>
            <div className="mt-4 flex items-center gap-4">
              <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-xl border border-dashed border-[#cfd7cb] bg-[#f7f8f4] p-2">
                {settings.faviconUrl ? (
                  <div role="img" aria-label="Current browser favicon" className="h-full w-full bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url("${mediaUrl(settings.faviconUrl)}")` }} />
                ) : <span className="text-center text-xs text-[#718071]">Default</span>}
              </div>
              {settings.faviconUrl && <button type="button" disabled={busy} onClick={removeFavicon} className="text-sm font-bold text-[#9a4b43] underline underline-offset-2 disabled:opacity-60">Remove favicon</button>}
            </div>
            <form onSubmit={uploadFavicon} className="mt-4">
              <label className="block text-sm font-semibold">
                Favicon image
                <input type="file" name="file" accept="image/png,image/jpeg,image/webp" required className="mt-2 block w-full rounded-xl border border-[#dfe4dc] bg-white px-4 py-3 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-[#edf1e9] file:px-3 file:py-2 file:font-bold" />
              </label>
              <div className="mt-4 flex justify-end">
                <button type="submit" disabled={busy} className="rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{busy ? "Uploading…" : "Upload favicon"}</button>
              </div>
            </form>
          </div>

          <div className="mt-8 border-t border-[#edf0ea] pt-6">
            <h3 className="text-lg font-bold">Social media links</h3>
            <p className="mt-1 text-sm leading-6 text-[#718071]">
              Add secure profile URLs. Leave a field blank to hide that network from the storefront.
            </p>
            <form onSubmit={saveSocialLinks} className="mt-5">
              <div className="grid gap-4 sm:grid-cols-2">
                {socialNetworks.map(({ key, label, placeholder }) => (
                  <label key={key} className="block text-sm font-semibold">
                    {label}
                    <input
                      type="url"
                      pattern="https://.*"
                      value={settings[key]}
                      onChange={(event) => setSettings((current) => ({ ...current, [key]: event.target.value }))}
                      placeholder={placeholder}
                      className="mt-2 w-full rounded-xl border border-[#dfe4dc] bg-white px-4 py-3 text-sm font-normal outline-none focus:border-[#173f35]"
                    />
                  </label>
                ))}
              </div>
              {socialNotice && (
                <p
                  role={socialError ? "alert" : "status"}
                  className={`mt-5 rounded-xl px-4 py-3 text-sm ${
                    socialError ? "bg-red-50 text-red-700" : "bg-[#edf1e9] text-[#315a43]"
                  }`}
                >
                  {socialNotice}
                </p>
              )}
              <div className="mt-5 flex justify-end">
                <button
                  type="submit"
                  disabled={socialBusy}
                  className="rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
                >
                  {socialBusy ? "Saving links..." : "Save social links"}
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </section>
  );
}
