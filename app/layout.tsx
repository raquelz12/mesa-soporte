import type { Metadata } from "next";
import { Onest } from "next/font/google";
import "./globals.css";

// next/font la sirve desde la propia web, sin llamadas a Google.
const onest = Onest({
  subsets: ["latin"],
  variable: "--font-onest",
});

export const metadata: Metadata = {
  title: "Mesa de soporte Nomadia",
  description: "Clasificación y seguimiento de los correos de soporte",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={onest.variable}>
      <body>
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:font-semibold"
        >
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  );
}
