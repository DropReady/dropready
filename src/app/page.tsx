'use client'

import { useState } from 'react'
import type { WalletScore, ProtocolScore } from './api/score/route'

function GradeCircle({ grade, score, max }: { grade: string; score: number; max: number }) {
  const pct = score / max
  const color = pct >= 0.85 ? 'text-green-400' : pct >= 0.7 ? 'text-blue-400' : pct >= 0.5 ? 'text-yellow-400' : pct >= 0.3 ? 'text-orange-400' : 'text-red-400'
  const ring = pct >= 0.85 ? 'ring-green-400' : pct >= 0.7 ? 'ring-blue-400' : pct >= 0.5 ? 'ring-yellow-400' : pct >= 0.3 ? 'ring-orange-400' : 'ring-red-400'
  return (
    <div className={`flex flex-col items-center justify-center w-28 h-28 rounded-full ring-4 ${ring}`}>
      <span className={`text-5xl font-black ${color}`}>{grade}</span>
      <span className="text-xs text-gray-400">{score}/{max} pts</span>
    </div>
  )
}

function ProtocolRow({ p }: { p: ProtocolScore }) {
  const statusColor = p.status === 'pass' ? 'bg-green-500' : p.status === 'warn' ? 'bg-yellow-500' : 'bg-red-500'
  const statusIcon = p.status === 'pass' ? '✅' : p.status === 'warn' ? '⚠️' : '❌'
  return (
    <div className="flex items-start gap-4 p-4 rounded-xl bg-gray-900 border border-gray-800">
      <span className="text-2xl">{p.icon}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-white">{p.protocol}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full text-white ${statusColor}`}>{p.label}</span>
        </div>
        <p className="text-sm text-gray-400 mt-0.5">{p.detail}</p>
        {p.action && (
          <p className="text-xs text-blue-400 mt-1">💡 {p.action}</p>
        )}
      </div>
      <span className="text-xl">{statusIcon}</span>
    </div>
  )
}

export default function Home() {
  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<WalletScore | null>(null)
  const [error, setError] = useState('')

  async function handleScore() {
    if (!address.trim()) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const res = await fetch('/api/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: address.trim() })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to score wallet')
      setResult(data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      {/* Hero */}
      <div className="max-w-2xl mx-auto px-4 pt-16 pb-8">
        <div className="text-center mb-10">
          <div className="text-5xl mb-4">🎯</div>
          <h1 className="text-4xl font-black tracking-tight mb-3">
            Are You <span className="text-green-400">DropReady?</span>
          </h1>
          <p className="text-gray-400 text-lg">
            Score your wallet across Base DeFi protocols. Know exactly what to fix before the snapshot.
          </p>
          <div className="flex gap-6 justify-center mt-6 text-sm text-gray-500">
            <span>🔵 Base Network</span>
            <span>⚡ Instant results</span>
            <span>🔒 Read-only</span>
          </div>
        </div>

        {/* Input */}
        <div className="flex gap-2">
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleScore()}
            placeholder="0x... wallet address"
            className="flex-1 bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-500 font-mono text-sm"
          />
          <button
            onClick={handleScore}
            disabled={loading || !address.trim()}
            className="bg-green-500 hover:bg-green-400 disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold px-6 py-3 rounded-xl transition-colors"
          >
            {loading ? '...' : 'Score'}
          </button>
        </div>

        {error && (
          <div className="mt-4 p-4 bg-red-900/50 border border-red-700 rounded-xl text-red-300 text-sm">
            ⚠️ {error}
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="mt-8 space-y-6">
            {/* Summary card */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <div className="flex items-center gap-6">
                <GradeCircle grade={result.grade} score={result.totalScore} max={result.maxScore} />
                <div>
                  <p className="text-gray-400 text-sm font-mono truncate">{result.address}</p>
                  <p className="text-2xl font-bold mt-1">
                    {result.totalScore}/{result.maxScore} points
                  </p>
                  <div className="flex gap-4 mt-2 text-sm text-gray-400">
                    <span>💰 {result.ethBalance} ETH</span>
                    <span>📊 {result.txCount} txns</span>
                  </div>
                </div>
              </div>
              {/* Progress bar */}
              <div className="mt-4 bg-gray-800 rounded-full h-2">
                <div
                  className="bg-green-500 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${(result.totalScore / result.maxScore) * 100}%` }}
                />
              </div>
            </div>

            {/* Protocol breakdown */}
            <div>
              <h2 className="text-lg font-bold mb-3 text-gray-300">Protocol Checklist</h2>
              <div className="space-y-2">
                {result.protocols.map((p) => (
                  <ProtocolRow key={p.protocol} p={p} />
                ))}
              </div>
            </div>

            {/* CTA */}
            <div className="bg-gradient-to-r from-green-900/40 to-blue-900/40 border border-green-800/50 rounded-2xl p-6 text-center">
              <p className="font-bold text-lg mb-1">Want weekly score alerts?</p>
              <p className="text-gray-400 text-sm mb-4">Get notified when your score changes or new protocols are added to the watchlist.</p>
              <button className="bg-green-500 hover:bg-green-400 text-black font-bold px-6 py-2 rounded-xl transition-colors text-sm">
                Get Pro — $9/mo
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-12 text-center text-gray-600 text-xs">
          Read-only · No wallet connection needed · Data from public Base RPC
        </div>
      </div>
    </main>
  )
}
