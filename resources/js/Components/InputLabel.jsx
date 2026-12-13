export default function InputLabel({
    value,
    className = '',
    children,
    ...props
}) {
    return (
        <label
            {...props}
            className={
                `block text-m3-label-l text-m3-on-surface-variant ` +
                className
            }
        >
            {value ? value : children}
        </label>
    );
}
