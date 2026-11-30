export function RobotArm() {
  return (
    <div className="relative rounded-2xl border border-edge bg-night p-4 shadow-[12px_12px_0_var(--color-accent)] sm:p-5">
      <div className="flex justify-between px-1 pb-3 font-mono text-xs text-soft">
        <span>SIM://soccer-bot/step-05</span>
        <span className="text-[#7ce0a3]">● LIVE</span>
      </div>
      <svg role="img" aria-label="Illustration of a robot arm with labelled joints" viewBox="0 0 520 360" className="block w-full">
        <defs>
          <pattern id="arm-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" fill="none" stroke="#232731" />
          </pattern>
        </defs>
        <rect width="520" height="360" fill="url(#arm-grid)" rx="8" />
        <path d="M120 310 A140 140 0 0 1 260 170" fill="none" stroke="#FF5B1F" strokeDasharray="4 6" />
        <rect x="170" y="310" width="180" height="26" rx="4" fill="#2C313B" />
        <path d="M200 310 Q260 260 320 310Z" fill="#3A404C" />
        <line x1="260" y1="295" x2="205" y2="155" stroke="#E9E7E0" strokeWidth="34" strokeLinecap="round" />
        <line x1="205" y1="155" x2="370" y2="100" stroke="#E9E7E0" strokeWidth="26" strokeLinecap="round" />
        <line x1="370" y1="100" x2="420" y2="145" stroke="#C9C6BC" strokeWidth="16" strokeLinecap="round" />
        <path d="M420 145 l26 -6 M420 145 l18 22" stroke="#FF5B1F" strokeWidth="7" strokeLinecap="round" />
        {[
          [260, 295, 20, 7],
          [205, 155, 18, 6],
          [370, 100, 13, 4],
        ].map(([x, y, r, r2]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r={r} fill="#FF5B1F" />
            <circle cx={x} cy={y} r={r2} fill="#14161B" />
          </g>
        ))}
        <g fontFamily="JetBrains Mono, monospace" fontSize="12" fill="#A3A9B6">
          <line x1="282" y1="295" x2="330" y2="250" stroke="#5A6170" />
          <text x="334" y="246">J1 base · 18.0°</text>
          <line x1="185" y1="148" x2="80" y2="100" stroke="#5A6170" />
          <text x="30" y="92">J2 shoulder · 64.5°</text>
          <line x1="380" y1="88" x2="420" y2="40" stroke="#5A6170" />
          <text x="400" y="32">J3 elbow</text>
        </g>
      </svg>
    </div>
  );
}
