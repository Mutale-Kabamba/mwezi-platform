/** M3 filled button using the error role, reserved for destructive confirmation. */
export default function DangerButton({
    className = '',
    disabled,
    children,
    ...props
}) {
    return (
        <button
            {...props}
            className={
                `inline-flex items-center justify-center gap-2 min-h-12 rounded-full bg-m3-error px-6 text-m3-label-l text-m3-on-error transition duration-m3-short ease-m3-standard hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed ${
                    disabled && 'opacity-40'
                } ` + className
            }
            disabled={disabled}
        >
            {children}
        </button>
    );
}
