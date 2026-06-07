'use client'

import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react'
import { Connection, PublicKey, Transaction, VersionedTransaction, LAMPORTS_PER_SOL } from '@solana/web3.js'
import { WalletState } from '@/types'

interface WalletContextType extends WalletState {
  connect: () => Promise<void>
  disconnect: () => void
  signAndSendTransaction: (transaction: Transaction | VersionedTransaction) => Promise<string>
  refreshBalance: () => Promise<void>
  switchWallet: () => Promise<void>
}

const WalletContext = createContext<WalletContextType | null>(null)

const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC || 'https://api.mainnet-beta.solana.com'

interface PhantomProvider {
  isPhantom?: boolean
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: PublicKey }>
  disconnect: () => Promise<void>
  signTransaction: <T extends Transaction | VersionedTransaction>(transaction: T) => Promise<T>
  signAndSendTransaction: <T extends Transaction | VersionedTransaction>(transaction: T) => Promise<{ signature: string }>
  publicKey: PublicKey | null
  isConnected: boolean
  on: (event: string, handler: (...args: any[]) => void) => void
  removeListener: (event: string, handler: (...args: any[]) => void) => void
}

function getPhantomProvider(): PhantomProvider | null {
  if (typeof window === 'undefined') return null
  const win = window as any
  if (win.solana?.isPhantom) return win.solana
  if (win.phantom?.solana?.isPhantom) return win.phantom.solana
  return null
}

function getConnection(): Connection {
  return new Connection(RPC_URL, 'confirmed')
}

async function fetchBalance(pubKeyStr: string): Promise<number> {
  try {
    const conn = getConnection()
    const pubKey = new PublicKey(pubKeyStr)
    const balance = await conn.getBalance(pubKey)
    const solBalance = balance / LAMPORTS_PER_SOL
    return solBalance
  } catch (err) {
    console.error('Balance fetch failed')
    return 0
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WalletState>({
    connected: false,
    connecting: false,
    publicKey: null,
    address: null,
    solBalance: 0,
    tokenBalances: new Map(),
    walletName: null,
    error: null,
  })

  const publicKeyRef = useRef<string | null>(null)
  const balanceIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const clearBalanceInterval = useCallback(() => {
    if (balanceIntervalRef.current) {
      clearInterval(balanceIntervalRef.current)
      balanceIntervalRef.current = null
    }
  }, [])

  const updateBalance = useCallback(async () => {
    if (!publicKeyRef.current) return
    const balance = await fetchBalance(publicKeyRef.current)
    setState(prev => ({ ...prev, solBalance: balance }))
  }, [])

  const startBalancePolling = useCallback(() => {
    clearBalanceInterval()
    updateBalance()
    balanceIntervalRef.current = setInterval(updateBalance, 30000)
  }, [clearBalanceInterval, updateBalance])

  const refreshBalance = useCallback(async () => {
    await updateBalance()
  }, [updateBalance])

  const connect = useCallback(async () => {
    const provider = getPhantomProvider()
    if (!provider) {
      setState(prev => ({
        ...prev,
        error: 'Phantom wallet not found. Please install Phantom wallet.',
      }))
      window.open('https://phantom.app/', '_blank')
      return
    }

    setState(prev => ({ ...prev, connecting: true, error: null }))

    try {
      if (provider.isConnected) {
        try {
          await provider.disconnect()
        } catch {}
        await new Promise(resolve => setTimeout(resolve, 300))
      }

      const { publicKey } = await provider.connect({ onlyIfTrusted: false })
      const address = publicKey.toBase58()
      publicKeyRef.current = address

      setState(prev => ({
        ...prev,
        connected: true,
        connecting: false,
        publicKey: address,
        address,
        walletName: 'Phantom',
        error: null,
      }))

      const balance = await fetchBalance(address)
      setState(prev => ({ ...prev, solBalance: balance }))
      startBalancePolling()
    } catch (err: any) {
      console.error('Connect error')
      const message = err?.message?.includes('User rejected')
        ? 'Wallet connection rejected.'
        : 'Failed to connect wallet.'

      setState(prev => ({
        ...prev,
        connecting: false,
        error: message,
      }))
    }
  }, [startBalancePolling])

  const disconnect = useCallback(async () => {
    const provider = getPhantomProvider()
    if (provider) {
      try {
        await provider.disconnect()
      } catch {}
    }

    clearBalanceInterval()
    publicKeyRef.current = null
    setState({
      connected: false,
      connecting: false,
      publicKey: null,
      address: null,
      solBalance: 0,
      tokenBalances: new Map(),
      walletName: null,
      error: null,
    })
  }, [clearBalanceInterval])

  const switchWallet = useCallback(async () => {
    const provider = getPhantomProvider()
    if (!provider) return

    try {
      await provider.disconnect()
    } catch {}

    clearBalanceInterval()
    publicKeyRef.current = null
    setState({
      connected: false,
      connecting: false,
      publicKey: null,
      address: null,
      solBalance: 0,
      tokenBalances: new Map(),
      walletName: null,
      error: null,
    })

    await new Promise(resolve => setTimeout(resolve, 500))

    setState(prev => ({ ...prev, connecting: true, error: null }))

    try {
      const { publicKey } = await provider.connect({ onlyIfTrusted: false })
      const address = publicKey.toBase58()
      publicKeyRef.current = address

      setState(prev => ({
        ...prev,
        connected: true,
        connecting: false,
        publicKey: address,
        address,
        walletName: 'Phantom',
        error: null,
      }))

      const balance = await fetchBalance(address)
      setState(prev => ({ ...prev, solBalance: balance }))
      startBalancePolling()
    } catch (err: any) {
      console.error('Switch wallet error')
      setState(prev => ({
        ...prev,
        connecting: false,
        error: 'Failed to switch wallet.',
      }))
    }
  }, [clearBalanceInterval, startBalancePolling])

  const signAndSendTransaction = useCallback(async (
    transaction: Transaction | VersionedTransaction
  ): Promise<string> => {
    const provider = getPhantomProvider()
    if (!provider || !provider.publicKey) {
      throw new Error('Wallet not connected')
    }

    try {
      const { signature } = await provider.signAndSendTransaction(transaction as any)
      return signature
    } catch (err: any) {
      if (err?.message?.includes('User rejected') || err?.message?.includes('rejected')) {
        throw new Error('Wallet signature rejected.')
      }
      throw new Error(err?.message || 'Transaction failed.')
    }
  }, [])

  useEffect(() => {
    const provider = getPhantomProvider()
    if (!provider) return

    const handleConnect = (publicKey: PublicKey) => {
      const address = publicKey.toBase58()
      publicKeyRef.current = address
      setState(prev => ({
        ...prev,
        connected: true,
        connecting: false,
        publicKey: address,
        address,
        walletName: 'Phantom',
        error: null,
      }))
      fetchBalance(address).then(balance => {
        setState(prev => ({ ...prev, solBalance: balance }))
      })
    }

    const handleDisconnect = () => {
      publicKeyRef.current = null
      clearBalanceInterval()
      setState({
        connected: false,
        connecting: false,
        publicKey: null,
        address: null,
        solBalance: 0,
        tokenBalances: new Map(),
        walletName: null,
        error: null,
      })
    }

    provider.on('connect', handleConnect)
    provider.on('disconnect', handleDisconnect)

    if (provider.isConnected && provider.publicKey) {
      handleConnect(provider.publicKey)
      const address = provider.publicKey.toBase58()
      fetchBalance(address).then(balance => {
        setState(prev => ({ ...prev, solBalance: balance }))
      })
      startBalancePolling()
    }

    return () => {
      provider.removeListener('connect', handleConnect)
      provider.removeListener('disconnect', handleDisconnect)
      clearBalanceInterval()
    }
  }, [clearBalanceInterval])

  return (
    <WalletContext.Provider value={{ ...state, connect, disconnect, signAndSendTransaction, refreshBalance, switchWallet }}>
      {children}
    </WalletContext.Provider>
  )
}

export function useWallet() {
  const context = useContext(WalletContext)
  if (!context) throw new Error('useWallet must be used within WalletProvider')
  return context
}

export function useWalletOptional() {
  return useContext(WalletContext)
}
