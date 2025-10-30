import { useState, useEffect } from "react";
import { Iphone } from "@/components/ui/iphone";
import { Heart, Sparkles, DollarSign } from "lucide-react";

interface Donor {
  name: string;
  username: string;
  profilePictureUrl: string;
  amount: number;
  note: string;
  relativeTimestamp: string;
}

interface DonorCelebrationProps {
  donor: Donor;
}

export function DonorCelebration({ donor }: DonorCelebrationProps) {
  const [showCelebration, setShowCelebration] = useState(false);
  const [hearts, setHearts] = useState<{ id: number; x: number; delay: number }[]>([]);

  useEffect(() => {
    // Show celebration briefly when donor changes
    setShowCelebration(true);
    const timer = setTimeout(() => setShowCelebration(false), 3000);

    // Generate floating hearts
    const newHearts = Array.from({ length: 8 }, (_, i) => ({
      id: i,
      x: Math.random() * 80 + 10,
      delay: Math.random() * 2
    }));
    setHearts(newHearts);

    return () => clearTimeout(timer);
  }, [donor.username]);

  return (
    <Iphone showHeader>
      <div className="absolute inset-0 bg-black">
        {/* Background Image */}
        <div className="absolute inset-0">
          <img
            src="https://images.gofundme.com/O9OgStB5IDeTVR-FCfxlU6jjc7w=/720x405/https://d2g8igdw686xgo.cloudfront.net/96027515_1761613895784063_r.png"
            alt="Background"
            className="w-full h-full object-cover"
          />
        </div>

        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/90 z-10" />

        {/* Floating Hearts Animation */}
        {showCelebration && hearts.map(heart => (
          <div
            key={heart.id}
            className="absolute bottom-0 z-20 animate-float-up opacity-0"
            style={{
              left: `${heart.x}%`,
              animationDelay: `${heart.delay}s`,
              animationDuration: '3s'
            }}
          >
            <Heart className="h-6 w-6 fill-orange-400 text-orange-400" />
          </div>
        ))}

        {/* Celebration Badge */}
        {showCelebration && (
          <div className="absolute top-24 left-1/2 -translate-x-1/2 z-50 animate-in zoom-in duration-500">
            <div className="bg-gradient-to-r from-orange-500 to-pink-500 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-2 border-2 border-white/30">
              <Sparkles className="h-5 w-5 animate-pulse" />
              <span className="font-bold text-lg">NEW DONATION!</span>
              <Sparkles className="h-5 w-5 animate-pulse" />
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6">
          {/* Profile Picture */}
          <div className="relative mb-6">
            <div className="absolute inset-0 bg-gradient-to-r from-orange-500 to-pink-500 rounded-full blur-xl opacity-50 animate-pulse" />
            <img
              src={donor.profilePictureUrl}
              alt={donor.name}
              className="relative h-40 w-40 rounded-full object-cover border-4 border-white shadow-2xl"
            />
            <div className="absolute -bottom-2 -right-2 bg-gradient-to-r from-orange-500 to-pink-500 rounded-full p-3 border-4 border-white shadow-xl">
              <Heart className="h-6 w-6 fill-white text-white" />
            </div>
          </div>

          {/* Donor Info */}
          <h2 className="text-4xl font-bold text-white mb-6 text-center drop-shadow-lg">
            {donor.name}
          </h2>

          {/* Amount Card */}
          <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 mb-4 border border-white/20 shadow-2xl">
            <div className="flex items-center justify-center gap-3 mb-2">
              <DollarSign className="h-8 w-8 text-green-400" />
              <span className="text-6xl text-white">
                {donor.amount}
              </span>
            </div>
            <p className="text-white/60 text-center text-sm">
              donated {donor.relativeTimestamp}
            </p>
          </div>

          {/* Note */}
          {donor.note && (
            <div className="bg-gradient-to-r from-purple-500/20 to-pink-500/20 backdrop-blur-md rounded-2xl p-4 border border-white/10 max-w-xs">
              <p className="text-white text-center italic">
                "{donor.note}"
              </p>
            </div>
          )}

          {/* Bottom Decoration */}
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className="h-2 w-2 rounded-full bg-white/30"
                style={{ animationDelay: `${i * 0.2}s` }}
              />
            ))}
          </div>
        </div>

        {/* Spooky Corner Accent */}
        <div className="absolute top-20 right-4 z-20 text-6xl animate-float opacity-50">
          🎃
        </div>
        <div className="absolute bottom-32 left-4 z-20 text-5xl animate-float opacity-50" style={{ animationDelay: '1s' }}>
          👻
        </div>
      </div>
    </Iphone>
  );
}
