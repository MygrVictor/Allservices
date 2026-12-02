import { NOINDEX } from "@/lib/seo";

export const metadata = { title: "Confirmation de commande", ...NOINDEX };

export default function ReservationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
