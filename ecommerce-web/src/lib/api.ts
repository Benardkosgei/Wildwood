const configuredApiUrl =
  typeof window === "undefined"
    ? process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL
    : process.env.NEXT_PUBLIC_API_URL;

export const API_URL = configuredApiUrl?.replace(/\/$/, "") ?? "http://localhost:4000";

export const API_V1 = `${API_URL}/api/v1`;

export function mediaUrl(path: string) {
  if (/^(https?:|blob:)/i.test(path)) return path;
  if (path.startsWith("/uploads/")) return `${API_URL}${path}`;
  return path;
}
