/** M3 filled button: the single highest-emphasis action in a region. */
export default function PrimaryButton({
    className = '',
    disabled,
    children,
    ...props
}) {
    return (
        <button
            {...props}
            className={
                `inline-flex items-center justify-center gap-2 min-h-12 rounded-full bg-m3-primary px-6 text-m3-label-l text-m3-on-primary shadow-sm transition duration-m3-short ease-m3-standard hover:shadow-md hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:shadow-none ${
                    disabled && 'opacity-40'
                } ` + className
            }
            disabled={disabled}
        >
            {children}
        </button>
    );
}
