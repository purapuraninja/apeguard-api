import type { Metadata } from 'next'
import './globals.css'
import { WalletProvider } from '@/lib/wallet-provider'
import Providers from './providers'

export const metadata: Metadata = {
  title: 'ApeGuard | Live Solana Memecoin Risk Scanner',
  description: 'Track live Solana memecoins and scan hidden token risks before entering a trade. ApeGuard checks contract safety, bundle risk, holder concentration, liquidity, volume quality, and candle momentum.',
  keywords: [
    'Solana memecoin scanner',
    'Solana token risk scanner',
    'live Solana token feed',
    'Pump.fun token scanner',
    'Raydium token scanner',
    'bundle checker Solana',
    'holder concentration checker',
    'memecoin risk intelligence',
    'crypto risk scanner',
    'rug risk scanner',
  ],
  openGraph: {
    title: 'ApeGuard | Live Solana Memecoin Risk Scanner',
    description: 'Track live Solana memecoins and scan hidden token risks before entering a trade.',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-bg text-text-primary antialiased">
        <Providers>
          <WalletProvider>
            {children}
          </WalletProvider>
        </Providers>
      </body>
    </html>
  )
}
