import Link from "next/link";

type WhatsAppLinkProps = {
  phoneNumber: string | null;
  productName: string;
  productUrl?: string;
  className?: string;
};

export function WhatsAppLink({
  phoneNumber,
  productName,
  productUrl,
  className = "",
}: WhatsAppLinkProps) {
  if (!phoneNumber) return null;

  const message = productUrl
    ? `Hi, I would like to inquire about ${productName}: ${productUrl}`
    : `Hi, I would like to inquire about ${productName}.`;
  const href = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;

  return (
    <Link
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Ask about ${productName} on WhatsApp`}
      className={className}
    >
      <svg viewBox="0 0 32 32" aria-hidden="true" className="h-4 w-4 shrink-0 fill-current xl:h-5 xl:w-5">
        <path d="M16.04 3C8.86 3 3.02 8.82 3.02 15.98c0 2.3.61 4.55 1.77 6.54L3 29l6.67-1.75a13.1 13.1 0 0 0 6.36 1.62h.01c7.17 0 13.01-5.82 13.01-12.98 0-3.47-1.36-6.73-3.82-9.18A12.94 12.94 0 0 0 16.04 3Zm0 23.66c-1.93 0-3.82-.52-5.47-1.52l-.39-.23-3.96 1.04 1.06-3.85-.25-.4a10.75 10.75 0 0 1-1.66-5.72c0-5.91 4.82-10.72 10.74-10.72 2.87 0 5.57 1.12 7.6 3.14a10.64 10.64 0 0 1 3.15 7.58c0 5.91-4.82 10.72-10.82 10.72Zm5.9-8.03c-.32-.16-1.9-.94-2.2-1.05-.3-.1-.51-.16-.73.16-.21.32-.84 1.05-1.03 1.26-.19.22-.38.24-.7.08-.32-.16-1.36-.5-2.6-1.6-.96-.85-1.61-1.9-1.8-2.22-.18-.32-.02-.49.14-.65.14-.14.32-.38.48-.57.16-.19.21-.32.32-.53.1-.22.05-.4-.03-.57-.08-.16-.73-1.75-1-2.4-.26-.63-.53-.54-.73-.55h-.62c-.21 0-.56.08-.86.4-.3.32-1.12 1.1-1.12 2.68s1.15 3.1 1.3 3.31c.16.22 2.27 3.46 5.5 4.85.77.33 1.37.53 1.84.68.77.24 1.47.21 2.02.13.62-.09 1.91-.78 2.18-1.54.27-.75.27-1.4.19-1.53-.08-.13-.29-.21-.61-.37Z" />
      </svg>
      <span>WhatsApp</span>
    </Link>
  );
}
