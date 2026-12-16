import type { Metadata } from "next"
import { Inter, Literata } from "next/font/google"
import SyncInit from "./components/SyncInit"
import "./globals.css"

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] })
const literata = Literata({ variable: "--font-literata", subsets: ["latin"], display: "swap" })

export const metadata: Metadata = {
  title: "OpositApp — C1 Administración CM",
  description: "Preparación de la oposición Administración C1 Comunidad de Madrid",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} ${literata.variable} h-full antialiased`}>
      <body className="min-h-full">
        <SyncInit />
        {children}
      </body>
    </html>
  )
}
