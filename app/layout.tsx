import { FirebaseErrorBoundary } from "@/components/common/FirebaseErrorBoundary";
import { CartProvider } from "@/lib/cart/cart-context";
import { AuthProvider } from "@/lib/auth/auth-context";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";

import "./globals.css";

import LayoutContent from "@/components/layout/LayoutContext";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Pizza Town Sukkur",
  description:
    "Order online from Pizza Town Sukkur. 16 signature pizza flavours, burgers, sides & deals. Free home delivery across Sukkur.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={plusJakarta.variable} suppressHydrationWarning>
      <body
        className="bg-white text-gray-900 font-sans antialiased"
        suppressHydrationWarning
      >
        <FirebaseErrorBoundary>
          <AuthProvider>
            <CartProvider>
              <LayoutContent>{children}</LayoutContent>
            </CartProvider>
          </AuthProvider>
        </FirebaseErrorBoundary>
      </body>
    </html>
  );
}