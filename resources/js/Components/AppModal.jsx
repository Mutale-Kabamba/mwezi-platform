import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export default function AppModal({ open, onClose, title, children }) {
    if (!open || typeof document === 'undefined') return null;

    return createPortal(
        <div className="fixed inset-0 z-[95] bg-[#2D2638]/50 backdrop-blur-xs flex items-center justify-center p-4 safe-top safe-bottom">
            <div className="fixed inset-0 bg-transparent" onClick={onClose} />
            <div className="relative z-10 w-full max-w-md bg-white rounded-[28px] p-5 shadow-2xl border border-white space-y-3.5 max-h-[85dvh] overflow-y-auto">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#2D2638]">{title}</h3>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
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
