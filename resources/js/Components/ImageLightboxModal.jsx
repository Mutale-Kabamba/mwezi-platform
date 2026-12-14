import React, { useEffect, useState } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';

export default function ImageLightboxModal({ src, alt = 'Full size preview', caption = '', onClose }) {
    const [zoomed, setZoomed] = useState(false);

    useEffect(() => {
        if (!src) return;
        setZoomed(false);

        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose?.();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [src, onClose]);

    if (!src) return null;

    return (
        <div
            className="fixed inset-0 z-[130] bg-slate-950/92 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6 animate-fadeIn select-none"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label={alt}
        >
            {/* Top Controls */}
            <div
                className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-4 left-4 flex items-center justify-between z-10 pointer-events-none"
            >
                <span className="text-xs font-medium text-white/85 max-w-[70%] leading-snug drop-shadow-sm">
                    {caption}
                </span>
                <div className="flex items-center gap-2 pointer-events-auto">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setZoomed((z) => !z);
                        }}
                        className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center transition active:scale-90"
                        aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                    >
                        {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
                    </button>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onClose?.();
                        }}
                        className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white flex items-center justify-center transition active:scale-90"
                        aria-label="Close full-size image"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Image Container */}
            <div
                className={`max-w-full max-h-[86dvh] overflow-auto flex items-center justify-center ${
                    zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
                }`}
                onClick={(e) => {
                    e.stopPropagation();
                    setZoomed((z) => !z);
                }}
            >
                <img
                    src={src}
                    alt={alt}
                    className={`rounded-2xl shadow-2xl transition-transform duration-200 ${
                        zoomed
                            ? 'scale-150 origin-center max-w-none max-h-none'
                            : 'max-w-[94vw] sm:max-w-[85vw] max-h-[82dvh] object-contain'
                    }`}
                />
            </div>
        </div>
    );
}
