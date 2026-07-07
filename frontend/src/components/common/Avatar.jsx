import { shortenAddress } from '../../utils/formatters';

const Avatar = ({ src, address, size = 'md', verified = false }) => {
  const sizes = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12',
    lg: 'w-16 h-16',
    xl: 'w-24 h-24',
  };

  const initials = address ? address.slice(2, 4).toUpperCase() : '??';

  return (
    <div className="relative inline-block">
      {src ? (
        <div className={`${sizes[size]} rounded-full overflow-hidden`}>
          <img src={src} alt="Avatar" className="w-full h-full object-cover" />
        </div>
      ) : (
        <div className={`${sizes[size]} rounded-full bg-primary-600 flex items-center justify-center`}>
          <span className="text-white font-bold">{initials}</span>
        </div>
      )}
      
      {verified && (
        <div className="absolute -bottom-1 -right-1 bg-blue-600 rounded-full p-1">
          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
        </div>
      )}
    </div>
  );
};

export default Avatar;
