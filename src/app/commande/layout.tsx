import { NOINDEX } from "@/lib/seo";

export const metadata = { title: "Ma commande", ...NOINDEX };

export default function CommandeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
