/** MonDay işareti: takvim yaprağı + zincir halkası (yuvarlak köşe kare içinde). */
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#073B32" />
        <rect x="8" y="9" width="16" height="15" rx="3.5" fill="none" stroke="#5FFFC0" strokeWidth="2" />
        <path d="M8 13.5h16" stroke="#5FFFC0" strokeWidth="2" />
        <path d="M12 7v4M20 7v4" stroke="#5FFFC0" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="18.5" r="2.4" fill="#5FFFC0" />
      </svg>
      <span className="text-lg font-semibold tracking-tight text-brand">
        Mon<span className="text-accent">Day</span>
      </span>
    </span>
  );
}
