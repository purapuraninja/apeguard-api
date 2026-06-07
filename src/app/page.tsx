'use client'

import AppHeader from '@/components/AppHeader'
import HeroScanner from '@/components/HeroScanner'
import LiveMarketRadar from '@/components/LiveMarketRadar'
import TradeCandidatesTable from '@/components/TradeCandidatesTable'
import BuyRecommendationsTable from '@/components/BuyRecommendationsTable'
import CandidateDetailPanel from '@/components/CandidateDetailPanel'
import ScanResultPanel, { DesktopScanPanel } from '@/components/ScanResultPanel'
import TradePanel from '@/components/TradePanel'
import TradeHistory from '@/components/TradeHistory'
import PortfolioPanel from '@/components/PortfolioPanel'
import RecentScans from '@/components/RecentScans'
import HowItWorks from '@/components/HowItWorks'
import ScoringModel from '@/components/ScoringModel'
import FAQSection from '@/components/FAQSection'
import Disclaimer from '@/components/Disclaimer'
import Footer from '@/components/Footer'
import { useAppStore } from '@/lib/store'

export default function Home() {
  const { tradePanelToken, tradePanelDirection, closeTradePanel } = useAppStore()

  return (
    <main className="min-h-screen">
      <AppHeader />
      <HeroScanner />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <div className="hidden lg:grid lg:grid-cols-[1fr_400px] gap-6">
          <LiveMarketRadar />
          <div>
            <DesktopScanPanel />
          </div>
        </div>
        <div className="lg:hidden">
          <LiveMarketRadar />
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <TradeCandidatesTable />
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <BuyRecommendationsTable />
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <TradeHistory />
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <PortfolioPanel />
      </section>

      <ScanResultPanel />
      <CandidateDetailPanel />
      {tradePanelToken && (
        <TradePanel token={tradePanelToken} onClose={closeTradePanel} initialDirection={tradePanelDirection} />
      )}
      <RecentScans />
      <HowItWorks />
      <ScoringModel />
      <FAQSection />
      <Disclaimer />
      <Footer />
    </main>
  )
}
