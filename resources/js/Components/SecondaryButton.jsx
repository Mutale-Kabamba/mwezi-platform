/** M3 outlined button: medium-emphasis alternative next to a filled action. */
export default function SecondaryButton({
    type = 'button',
    className = '',
    disabled,
    children,
    ...props
}) {
    return (
        <button
            {...props}
            type={type}
            className={
                `inline-flex items-center justify-center gap-2 min-h-12 rounded-full border border-m3-outline bg-transparent px-6 text-m3-label-l text-m3-primary transition duration-m3-short ease-m3-standard hover:bg-m3-primary/[0.08] active:scale-[0.98] disabled:cursor-not-allowed ${
                    disabled && 'opacity-40'
                } ` + className
            }
            disabled={disabled}
        >
            {children}
        </button>
    );
}
