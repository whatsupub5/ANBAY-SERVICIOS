import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ANBAY Servicios — Marketplace de Servicios y Empleo",
  description:
    "Plataforma de conexión entre clientes, freelancers y empresas. Licitación geoespacial inteligente en anbay.app",
  keywords: [
    "ANBAY",
    "Servicios",
    "Marketplace",
    "Empleo",
    "Freelance",
    "Colombia",
    "Venezuela",
  ],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* reCAPTCHA Enterprise — loaded asynchronously, renders badge bottomright */}
        <script
          src={`https://www.google.com/recaptcha/enterprise.js?render=${process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "6LfV6_0sAAAAAHPKVYnVNDkjy_66fvTBo_ytecWF"}&hl=es`}
          async
          defer
        />
      </head>
      <body
        className={`${inter.variable} ${geistMono.variable} font-sans antialiased bg-background text-foreground`}
      >
        {children}
      </body>
    </html>
  );
}
