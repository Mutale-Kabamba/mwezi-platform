import React, { useId } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * M3 dialog. Compact windows get a bottom-anchored sheet (thumb reach);
 * medium+ windows get a centered basic dialog with the extra-large (28px) shape.
 */
export default function AppModal({ open, onClose, title, children }) {
    const titleId = useId();

    if (!open || typeof document === 'undefined') return null;

    return createPortal(
        <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top">
            <div className="fixed inset-0 bg-m3-scrim/40 animate-fadeIn" onClick={onClose} aria-hidden="true" />
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="relative z-10 w-full sm:max-w-md bg-m3-surface-container-high text-m3-on-surface rounded-t-m3-xl sm:rounded-m3-xl px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 shadow-2xl space-y-3.5 max-h-[85dvh] overflow-y-auto animate-fadeIn"
            >
                <div className="flex items-center justify-between gap-3">
                    <h3 id={titleId} className="text-m3-title-m text-m3-on-surface">{title}</h3>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08] transition"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
                {children}
            </div>
        </div>,
        document.body
    );
}
