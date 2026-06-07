'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useWallet } from '@/lib/wallet-provider'
import { shortenAddress } from '@/lib/mock-feed'
import { CopyButton } from './ui'

export default function WalletConnectButton() {
  const { connected, connecting, address, solBalance, walletName, error, connect, disconnect, refreshBalance, switchWallet } = useWallet()
  const [showDropdown, setShowDropdown] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const handleClickOutside = useCallback((e: MouseEvent) => {
    const target = e.target as Node
    if (dropdownRef.current?.contains(target)) return
    if (buttonRef.current?.contains(target)) return
    setShowDropdown(false)
  }, [])

  useEffect(() => {
    if (showDropdown) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showDropdown, handleClickOutside])

  const handleSwitchWallet = useCallback(async () => {
    setShowDropdown(false)
    await switchWallet()
  }, [switchWallet])

  const handleRefresh = useCallback(async () => {
    await refreshBalance()
  }, [refreshBalance])

  const handleDisconnect = useCallback(async () => {
    setShowDropdown(false)
    await disconnect()
  }, [disconnect])

  if (!connected) {
    return (
      <div className="relative">
        <button
          onClick={connect}
          disabled={connecting}
          className="flex items-center gap-2 px-4 py-2 text-sm font-mono bg-accent-cyan/10 border border-accent-cyan/30 text-accent-cyan rounded-lg hover:bg-accent-cyan/20 transition-colors disabled:opacity-50"
        >
          {connecting ? (
            <>
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Connecting...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              Connect Wallet
            </>
          )}
        </button>
        {error && (
          <p className="absolute top-full mt-1 right-0 text-xs text-danger whitespace-nowrap">{error}</p>
        )}
      </div>
    )
  }

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onClick={() => setShowDropdown(!showDropdown)}
        className="flex items-center gap-2 px-4 py-2 text-sm font-mono bg-bg-elevated border border-border rounded-lg hover:border-accent-cyan/30 transition-colors"
      >
        <div className="w-2 h-2 rounded-full bg-safe" />
        <span className="text-text-primary">{shortenAddress(address || '')}</span>
        <span className="text-text-muted">|</span>
        <span className="text-safe font-mono">{solBalance.toFixed(4)} SOL</span>
        <svg className="w-3 h-3 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {showDropdown && (
        <div ref={dropdownRef} className="absolute top-full mt-1 right-0 w-64 bg-bg-surface border border-border rounded-lg shadow-xl z-50">
          <div className="p-3 border-b border-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-text-muted">{walletName}</span>
              <span className="flex items-center gap-1 text-xs text-safe">
                <span className="w-1.5 h-1.5 rounded-full bg-safe" />
                Connected
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-text-primary">{shortenAddress(address || '')}</span>
              <CopyButton text={address || ''} />
            </div>
          </div>

          <div className="p-3 border-b border-border">
            <div className="flex items-center justify-between">
              <span className="text-xs text-text-muted">SOL Balance</span>
              <span className="font-mono text-sm text-safe">{solBalance.toFixed(4)} SOL</span>
            </div>
          </div>

          <div className="p-2">
            <button
              onClick={handleRefresh}
              className="w-full px-3 py-2 text-xs font-mono text-text-secondary hover:bg-bg-elevated rounded transition-colors text-left"
            >
              Refresh Balance
            </button>
            <button
              onClick={handleSwitchWallet}
              className="w-full px-3 py-2 text-xs font-mono text-accent-cyan hover:bg-accent-cyan/10 rounded transition-colors text-left"
            >
              Switch Wallet
            </button>
            <button
              onClick={handleDisconnect}
              className="w-full px-3 py-2 text-xs font-mono text-danger hover:bg-danger/10 rounded transition-colors text-left"
            >
              Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
