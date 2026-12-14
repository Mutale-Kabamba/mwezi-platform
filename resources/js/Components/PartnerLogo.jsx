/**
 * A verified partner shown as a bare logo (or monogram) with its name beneath.
 * Deliberately unboxed: no border, background card or shadow.
 */
export default function PartnerLogo({ partner, onSelect, showLocation = false, className = '', ...props }) {
    const initials = (partner.name || '?')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0])
        .join('')
        .toUpperCase();

    return (
        <button
            {...props}
            type="button"
            onClick={() => onSelect(partner)}
            className={`group flex flex-col items-center gap-1.5 text-center rounded-m3-md p-1 focus-visible:outline-2 ${className}`}
        >
            <span className="h-12 w-full flex items-center justify-center">
                {partner.logo_url ? (
                    <img
                        src={partner.logo_url}
                        alt=""
                        loading="lazy"
                        className="max-h-12 max-w-[96px] object-contain transition-transform duration-m3-short group-hover:scale-105"
                    />
                ) : (
                    <span
                        aria-hidden="true"
                        className="w-12 h-12 rounded-full bg-m3-primary-container text-m3-on-primary-container font-bold text-sm flex items-center justify-center transition-transform duration-m3-short group-hover:scale-105"
                    >
                        {initials}
                    </span>
                )}
            </span>
            <span className="text-m3-label-m text-m3-on-surface w-full leading-tight break-words">{partner.name}</span>
            {showLocation && partner.location && (
                <span className="text-m3-label-s text-m3-on-surface-variant w-full leading-tight break-words">{partner.location}</span>
            )}
        </button>
    );
}
