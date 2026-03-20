import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'DropReady — Airdrop Eligibility Scorer',
  description: 'Know exactly how ready your wallet is for the biggest upcoming airdrops. Score your wallet across 10+ protocols in seconds.',
  openGraph: {
    title: 'DropReady — Airdrop Eligibility Scorer',
    description: 'Score your wallet across Base, Aerodrome, Aave, Zora and more. Know what to fix before the snapshot.',
    type: 'website',
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-950 text-white antialiased">
        {children}
      </body>
    </html>
  )
}
