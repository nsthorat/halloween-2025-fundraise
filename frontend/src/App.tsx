import { useState, useEffect } from 'react'
import VenomBeam from '@/components/ui/venom-beam'
import { Progress } from '@/components/ui/progress'
import { AnimatedNumber } from '@/components/ui/animated-number'
import TextModifier from '@/components/ui/text-modifier'
import { TextEffect } from '@/components/motion-primitives/text-effect'
import { Announcement, AnnouncementTag, AnnouncementTitle } from '@/components/ui/announcement'

interface Donor {
  name: string
  username: string
  profilePictureUrl: string
  amount: number
  note: string
  relativeTimestamp: string
  rawTimestamp: string
}

function App() {
  const [balance, setBalance] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [isConnected, setIsConnected] = useState(false)
  const [encouragement, setEncouragement] = useState<string>('')
  const [encouragementLoading, setEncouragementLoading] = useState(false)
  const [recentDonors, setRecentDonors] = useState<Donor[]>([])
  const GOAL = 2000

  useEffect(() => {
    // Fetch balance from backend (token is stored server-side)
    const fetchBalance = async () => {
      try {
        const response = await fetch('http://localhost:3000/api/venmo/balance')
        if (response.ok) {
          const data = await response.json()
          setBalance(data.balance || 0)
          setIsConnected(true)
        } else {
          setIsConnected(false)
        }
      } catch (error) {
        console.error('Failed to fetch balance:', error)
        setIsConnected(false)
      } finally {
        setLoading(false)
      }
    }

    // Fetch recent donors
    const fetchDonors = async () => {
      try {
        const response = await fetch('http://localhost:3000/api/venmo/recent-donors')
        if (response.ok) {
          const data = await response.json()
          setRecentDonors(data.donors || [])
        }
      } catch (error) {
        console.error('Failed to fetch donors:', error)
      }
    }

    fetchBalance()
    fetchDonors()

    // Auto-refresh balance and donors every 10 seconds
    const interval = setInterval(() => {
      fetchBalance()
      fetchDonors()
    }, 10000)

    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    let cancelled = false

    // Fetch encouragement message in a loop
    const fetchLoop = async () => {
      while (!cancelled) {
        try {
          setEncouragementLoading(true)
          const response = await fetch('http://localhost:3000/api/venmo/generate_encouragement')
          if (response.ok && !cancelled) {
            const data = await response.json()
            setEncouragement(data.encouragement)
            // Also update the balance with the latest from the API
            if (data.totalRaised !== undefined) {
              setBalance(data.totalRaised)
            }
          }
        } catch (error) {
          console.error('Failed to fetch encouragement:', error)
        } finally {
          setEncouragementLoading(false)
        }

        // Wait 20 seconds before fetching again
        if (!cancelled) {
          await new Promise(resolve => setTimeout(resolve, 20000))
        }
      }
    }

    fetchLoop()

    return () => {
      cancelled = true
    }
  }, [])

  const currentAmount = balance ?? 0
  const percentage = (currentAmount / GOAL) * 100
  const lastDonor = recentDonors[0]

  return (
    <>
      {/* Venmo QR code in top-left */}
      <div className="fixed top-4 left-4 z-50">
        <img
          src="/venmo_qr.png"
          alt="Venmo QR Code"
          className="w-56 h-56 rounded-lg shadow-lg opacity-60"
        />
      </div>

      {(!isConnected || currentAmount === 0) && !loading && (
        <div className="fixed top-0 left-0 right-0 bg-orange-600 text-white py-3 px-4 text-center z-50">
          <span className="mr-2">Venmo not connected.</span>
          <button
            onClick={() => window.location.href = '/venmo'}
            className="underline font-semibold hover:text-orange-100"
          >
            Connect now
          </button>
        </div>
      )}
      <VenomBeam className="flex items-center justify-start flex-col px-4 pt-32">
        <div className="w-full">
          {!loading && (
            <div className="text-center">
              <h1 className="text-9xl md:text-[12rem] text-white mb-4">
                $<AnimatedNumber
                  value={currentAmount}
                  springOptions={{ bounce: 0, duration: 2000 }}
                />
              </h1>
              {encouragement && (
                <div className="text-2xl md:text-4xl text-orange-200 max-w-[72rem] mx-auto leading-relaxed font-extralight">
                  <TextEffect
                    key={encouragement}
                    preset='fade-in-blur'
                    speedReveal={1.1}
                    speedSegment={0.3}
                  >
                    {encouragement}
                  </TextEffect>
                </div>
              )}
            </div>
          )}
        </div>
      </VenomBeam>

      {/* Last donor's Venmo note - absolutely positioned above progress bar */}
      {!loading && lastDonor?.note && (
        <div className="fixed bottom-20 left-0 right-0 z-40 pointer-events-none overflow-visible">
          <div className="flex flex-col items-center justify-center gap-12 px-8 py-12 overflow-visible">
            <div className="flex items-center overflow-visible">
              <TextModifier
                variant="solid"
                highlightColorClass="bg-yellow-200"
                markerColorClass="bg-yellow-500"
                className=" text-black font-light italic tracking-tight"
              >
                {lastDonor.note}
              </TextModifier>
            </div>
            <Announcement movingBorder className="text-3xl font-light px-10 py-5">
              <AnnouncementTag>
                <img
                  src={lastDonor.profilePictureUrl}
                  alt={lastDonor.name}
                  className="w-14 h-14 rounded-full"
                />
              </AnnouncementTag>
              <AnnouncementTitle className="opacity-70">
                {lastDonor.name.split(' ')[0]} • ${lastDonor.amount.toFixed(2)}
              </AnnouncementTitle>
            </Announcement>
          </div>
        </div>
      )}

      {/* Progress bar - absolutely positioned at bottom full width */}
      {!loading && (
        <div className="fixed bottom-0 left-0 right-0 z-50">
          <Progress
            value={Math.min(percentage, 100)}
            className="h-16 bg-gray-800 rounded-none"
          />
        </div>
      )}
    </>
  )
}

export default App
