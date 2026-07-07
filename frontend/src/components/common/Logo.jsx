// TribeChat brand mark — teal chat bubble with tribe dots
export const LogoMark = ({ size = 36, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className={className}
    aria-label="TribeChat"
  >
    <rect width="64" height="64" rx="16" fill="#0d9488" />
    <rect x="12" y="13" width="40" height="29" rx="9" fill="#ffffff" />
    <path d="M21 40 v10 l11 -10 z" fill="#ffffff" />
    <circle cx="24" cy="27.5" r="3.4" fill="#0d9488" />
    <circle cx="32" cy="27.5" r="3.4" fill="#0d9488" />
    <circle cx="40" cy="27.5" r="3.4" fill="#0d9488" />
  </svg>
);

const Logo = ({ size = 36, withText = false, textClassName = '' }) => (
  <span className="inline-flex items-center gap-2">
    <LogoMark size={size} className="flex-shrink-0 rounded-xl" />
    {withText && (
      <span className={`font-extrabold tracking-tight ${textClassName}`}>
        Tribe<span className="text-primary-600">Chat</span>
      </span>
    )}
  </span>
);

export default Logo;
