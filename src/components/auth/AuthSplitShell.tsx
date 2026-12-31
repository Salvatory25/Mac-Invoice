import { Link } from 'react-router-dom';
import { Logo } from '@/components/ui/Logo';

interface AuthSplitShellProps {
  heroTitle: string;
  heroDescription: string;
  children: React.ReactNode;
}

export function AuthSplitShell({
  heroTitle,
  heroDescription,
  children,
}: AuthSplitShellProps) {
  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070a06] p-4 sm:p-8"
      style={{
        backgroundImage: `
          radial-gradient(ellipse 65% 55% at 14% 12%, rgba(163, 217, 41, 0.30), transparent 58%),
          radial-gradient(circle at 88% 85%, rgba(163, 217, 41, 0.22), transparent 50%),
          linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)
        `,
        backgroundSize: '100% 100%, 100% 100%, 42px 42px, 42px 42px',
      }}
    >
      {/* Subtle organic botanical silhouettes tinted in the homepage olive/lime palette */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g fill="#4d6b12">
          <path d="M-40 120 C 120 40, 290 130, 340 280 C 180 260, 40 210, -40 120 Z" />
          <path d="M120 -30 C 260 60, 310 210, 210 340 C 120 220, 70 100, 120 -30 Z" />
          <path d="M1480 760 C 1300 680, 1140 740, 1080 910 C 1240 920, 1390 860, 1480 760 Z" />
          <path d="M1360 40 C 1210 110, 1150 260, 1240 390 C 1340 290, 1410 160, 1360 40 Z" />
          <path d="M40 880 C 160 720, 310 680, 450 760 C 330 850, 190 910, 40 880 Z" />
        </g>
        <g fill="#a3d929" opacity="0.18">
          <path d="M60 220 C 210 160, 350 240, 390 380 C 240 350, 120 300, 60 220 Z" />
          <path d="M1320 620 C 1170 570, 1060 650, 1040 800 C 1180 770, 1280 710, 1320 620 Z" />
        </g>
      </svg>

      {/* Main Split Glass Card */}
      <div className="relative z-10 grid w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.8)] md:grid-cols-12">
        {/* Left Translucent Glass Hero Pane */}
        <div className="flex flex-col justify-between bg-[#0f160a]/65 p-8 text-white backdrop-blur-md sm:p-10 md:col-span-5">
          <div>
            <Link to="/" className="inline-block">
              <Logo variant="lime" />
            </Link>
          </div>

          <div className="my-10 md:my-0">
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {heroTitle}
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-neutral-300">
              {heroDescription}
            </p>
          </div>

          <div className="flex items-center justify-between pt-4 text-xs text-neutral-400">
            <span>MacTech Digital • Tanzania</span>
            <Link to="/" className="font-medium text-[#a3d929] hover:underline">
              Back to Home
            </Link>
          </div>
        </div>

        {/* Right Deep Obsidian Form Pane */}
        <div className="bg-[#070a06]/95 p-8 text-white backdrop-blur-xl sm:p-10 md:col-span-7">
          {children}
        </div>
      </div>
    </div>
  );
}
