import { Head, Link } from "@inertiajs/react";

export default function NotFound() {
    return (
        <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-950 px-6 py-12 font-poppins text-white">
            <Head title="404 - Route Not Found | Wright Finder Trans" />

            {/* Ambient Glows */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-28 top-1/4 h-[28rem] w-[28rem] rounded-full bg-vivid-red/15 blur-3xl"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-28 bottom-1/4 h-[30rem] w-[30rem] rounded-full bg-dark-purple/50 blur-3xl"
            />

            {/* Top Brand Badge */}
            <Link
                href="/"
                className="mb-10 flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 backdrop-blur-md transition hover:border-slate-700"
            >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white p-1 shadow-sm">
                    <img
                        src="/storage/images/logo.webp"
                        alt="Wright Finder Trans"
                        className="h-full w-full object-contain"
                    />
                </div>
                <span className="text-xs font-black uppercase tracking-widest text-white">
                    Wright Finder Trans
                </span>
            </Link>

            {/* Giant Creative 404 with Highway Wheel Center */}
            <div className="relative flex items-center justify-center gap-3 sm:gap-5">
                <span className="select-none text-[6.5rem] font-black leading-none tracking-tighter text-white drop-shadow-2xl sm:text-[10rem]">
                    4
                </span>

                {/* Stylized Truck Wheel / Detour Sign as the "0" */}
                <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-[10px] border-vivid-red bg-slate-900 shadow-2xl shadow-vivid-red/30 sm:h-36 sm:w-36 sm:border-[14px]">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-slate-600 sm:h-16 sm:w-16">
                        <svg
                            className="h-7 w-7 text-vivid-red sm:h-9 sm:w-9"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                            />
                        </svg>
                    </div>
                </div>

                <span className="select-none text-[6.5rem] font-black leading-none tracking-tighter text-white drop-shadow-2xl sm:text-[10rem]">
                    4
                </span>
            </div>

            {/* Detour Badge */}
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
                <span>&#9888;</span>
                <span>Wrong Exit &bull; Detour Ahead</span>
            </div>

            {/* Headline & Copy */}
            <h1 className="mt-5 text-center text-2xl font-black tracking-tight text-white sm:text-4xl">
                Route Not Found
            </h1>
            <p className="mt-3 max-w-md text-center text-sm leading-relaxed text-slate-400">
                Looks like this haul took a wrong turn off the interstate. The
                page you&apos;re looking for has been moved, renamed, or
                doesn&apos;t exist.
            </p>

            {/* Actions */}
            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 rounded-xl bg-vivid-red px-6 py-3 text-sm font-bold text-white shadow-lg shadow-vivid-red/25 transition hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-vivid-red/50"
                >
                    <svg
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
                        />
                    </svg>
                    <span>Back to Main Road</span>
                </Link>

                <Link
                    href={route("login")}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-6 py-3 text-sm font-semibold text-slate-200 backdrop-blur-md transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
                >
                    <span>Admin Portal</span>
                </Link>
            </div>
        </div>
    );
}
