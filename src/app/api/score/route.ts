import { NextRequest, NextResponse } from 'next/server'
import { ethers } from 'ethers'

// Base RPC (public)
const BASE_RPC = 'https://mainnet.base.org'

// Known protocol contract addresses on Base
const CONTRACTS = {
  aerodrome_router: '0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43',
  aave_pool: '0xA238Dd80C259a72e81d7e4664a9801593F98d1c5',
  uniswap_v3_router: '0x2626664c2603336E57B271c5C0b26F421741e481',
  zora_factory: '0x777777C338d93e2C7adf08D102d45CA7CC4Ed021',
}

export interface ProtocolScore {
  protocol: string
  icon: string
  status: 'pass' | 'fail' | 'warn'
  label: string
  detail: string
  action?: string
}

export interface WalletScore {
  address: string
  totalScore: number
  maxScore: number
  grade: string
  ethBalance: string
  txCount: number
  protocols: ProtocolScore[]
  lastUpdated: string
}

async function getBaseProvider() {
  return new ethers.JsonRpcProvider(BASE_RPC)
}

function gradeScore(score: number, max: number): string {
  const pct = score / max
  if (pct >= 0.85) return 'A'
  if (pct >= 0.7) return 'B'
  if (pct >= 0.5) return 'C'
  if (pct >= 0.3) return 'D'
  return 'F'
}

export async function POST(req: NextRequest) {
  try {
    const { address } = await req.json()
    
    if (!address || !ethers.isAddress(address)) {
      return NextResponse.json({ error: 'Invalid Ethereum address' }, { status: 400 })
    }

    const provider = await getBaseProvider()
    
    // Fetch basic wallet info
    const [balanceBig, txCount] = await Promise.all([
      provider.getBalance(address),
      provider.getTransactionCount(address),
    ])

    const ethBalance = parseFloat(ethers.formatEther(balanceBig))
    const protocols: ProtocolScore[] = []

    // --- 1. Base Transaction Volume ---
    const txScore: ProtocolScore = {
      protocol: 'Base Activity',
      icon: '🔵',
      status: txCount >= 50 ? 'pass' : txCount >= 10 ? 'warn' : 'fail',
      label: txCount >= 50 ? 'Strong activity' : txCount >= 10 ? 'Moderate activity' : 'Low activity',
      detail: `${txCount} total transactions on Base`,
      action: txCount < 50 ? 'Do more on-chain interactions: swaps, mints, bridges' : undefined
    }
    protocols.push(txScore)

    // --- 2. ETH Balance (gas buffer) ---
    const ethScore: ProtocolScore = {
      protocol: 'ETH Buffer',
      icon: '⛽',
      status: ethBalance >= 0.01 ? 'pass' : ethBalance >= 0.002 ? 'warn' : 'fail',
      label: ethBalance >= 0.01 ? 'Good gas buffer' : ethBalance >= 0.002 ? 'Minimal gas buffer' : 'No ETH for gas',
      detail: `${ethBalance.toFixed(5)} ETH on Base`,
      action: ethBalance < 0.005 ? 'Bridge more ETH to Base for gas fees' : undefined
    }
    protocols.push(ethScore)

    // --- 3. Aerodrome DEX usage (check for past interactions via logs) ---
    // Simple heuristic: check if wallet has interacted with Aerodrome router
    let aeroInteracted = false
    try {
      const logs = await provider.getLogs({
        fromBlock: 'earliest',
        toBlock: 'latest',
        address: CONTRACTS.aerodrome_router,
        topics: [
          null, // any event
          ethers.zeroPadValue(address, 32) // wallet as indexed param
        ]
      })
      aeroInteracted = logs.length > 0
    } catch {
      // If getLogs fails (too large range), assume unknown
      aeroInteracted = false
    }
    protocols.push({
      protocol: 'Aerodrome',
      icon: '✈️',
      status: aeroInteracted ? 'pass' : 'fail',
      label: aeroInteracted ? 'Swapped on Aerodrome' : 'Never used Aerodrome',
      detail: aeroInteracted ? 'On-chain interaction detected' : 'No Aerodrome activity found',
      action: !aeroInteracted ? 'Swap any token pair on aerodrome.finance' : undefined
    })

    // --- 4. Aave lending ---
    let aaveInteracted = false
    try {
      const logs = await provider.getLogs({
        fromBlock: 'earliest',
        toBlock: 'latest',
        address: CONTRACTS.aave_pool,
        topics: [null, ethers.zeroPadValue(address, 32)]
      })
      aaveInteracted = logs.length > 0
    } catch { /* skip */ }
    protocols.push({
      protocol: 'Aave v3',
      icon: '👻',
      status: aaveInteracted ? 'pass' : 'fail',
      label: aaveInteracted ? 'Used Aave lending' : 'Never used Aave',
      detail: aaveInteracted ? 'Supply/borrow activity detected' : 'No Aave activity found',
      action: !aaveInteracted ? 'Supply USDC or ETH on app.aave.com (Base)' : undefined
    })

    // --- 5. Uniswap v3 usage ---
    let uniInteracted = false
    try {
      const logs = await provider.getLogs({
        fromBlock: 'earliest',
        toBlock: 'latest',
        address: CONTRACTS.uniswap_v3_router,
        topics: [null, ethers.zeroPadValue(address, 32)]
      })
      uniInteracted = logs.length > 0
    } catch { /* skip */ }
    protocols.push({
      protocol: 'Uniswap v3',
      icon: '🦄',
      status: uniInteracted ? 'pass' : 'fail',
      label: uniInteracted ? 'Swapped on Uniswap' : 'Never used Uniswap',
      detail: uniInteracted ? 'Swap activity detected' : 'No Uniswap activity found',
      action: !uniInteracted ? 'Do a swap on Uniswap v3 on Base' : undefined
    })

    // --- 6. Multi-week activity (rough heuristic based on txCount spread) ---
    const multiWeek = txCount >= 20
    protocols.push({
      protocol: 'Consistency',
      icon: '📅',
      status: multiWeek ? 'pass' : 'warn',
      label: multiWeek ? 'Multi-week activity' : 'Activity may be concentrated',
      detail: multiWeek ? 'Wallet shows sustained on-chain history' : 'Try spreading interactions over weeks/months',
      action: !multiWeek ? 'Spread interactions across different weeks to avoid Sybil filters' : undefined
    })

    // --- Compute score ---
    let totalScore = 0
    const maxScore = protocols.length * 10
    for (const p of protocols) {
      if (p.status === 'pass') totalScore += 10
      else if (p.status === 'warn') totalScore += 5
    }

    const result: WalletScore = {
      address,
      totalScore,
      maxScore,
      grade: gradeScore(totalScore, maxScore),
      ethBalance: ethBalance.toFixed(5),
      txCount,
      protocols,
      lastUpdated: new Date().toISOString()
    }

    return NextResponse.json(result)
  } catch (err: unknown) {
    console.error(err)
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
