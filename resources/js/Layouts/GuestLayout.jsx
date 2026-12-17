import { Link } from '@inertiajs/react';
import { Moon } from 'lucide-react';
import { LunaFloralBackdrop } from '@/Components/LunaSideDrawer';

export default function GuestLayout({ children }) {
    return (
        <div className="relative min-h-app-screen w-full overflow-hidden bg-m3-surface flex flex-col items-center justify-center p-0 md:p-6 font-sans selection:bg-purple-200/60 selection:text-[#2D2638]">
            {/* Edge-to-edge on phones; focused centered card from tablet width up (auth is a single, sequential task) */}
            <div className="relative z-10 w-full md:max-w-md min-h-app-screen md:min-h-0 rounded-none md:rounded-m3-xl-inc bg-m3-surface-container-lowest border-0 md:border md:border-m3-outline-variant/70 shadow-none md:shadow-sm px-6 sm:px-8 safe-top safe-bottom md:py-8 text-m3-on-surface overflow-hidden flex flex-col justify-center">
                <LunaFloralBackdrop />
                <div className="relative z-10 mb-5 text-center">
                    <Link href="/" className="inline-flex items-center space-x-2 text-[#2D2638]">
                        <div className="w-8 h-8 rounded-full bg-white/75 border border-white flex items-center justify-center shadow-xs">
                            <Moon className="w-4 h-4 text-[#3D334D]" strokeWidth={2.2} />
                        </div>
                        <span className="text-xl font-bold tracking-tight">Mwezi</span>
                    </Link>
                </div>
                <div className="relative z-10">{children}</div>
            </div>
        </div>
    );
}
