import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export default forwardRef(function TextInput(
    { type = 'text', className = '', isFocused = false, ...props },
    ref,
) {
    const localRef = useRef(null);

    useImperativeHandle(ref, () => ({
        focus: () => localRef.current?.focus(),
    }));

    useEffect(() => {
        if (isFocused) {
            localRef.current?.focus();
        }
    }, [isFocused]);

    return (
        <input
            {...props}
            type={type}
            className={
                'min-h-12 rounded-m3-md border-m3-outline bg-m3-surface-container-lowest px-4 text-m3-body-l text-m3-on-surface placeholder:text-m3-on-surface-variant/70 focus:border-m3-primary focus:ring-1 focus:ring-m3-primary ' +
                className
            }
            ref={localRef}
        />
    );
});
