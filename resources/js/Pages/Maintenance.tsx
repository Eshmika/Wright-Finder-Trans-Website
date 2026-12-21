import { Head, Link } from "@inertiajs/react";

export default function Maintenance() {
    return (
        <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-slate-950 font-poppins text-white">
            <Head title="Under Maintenance - Wright Finder Trans" />

            {/* Custom CSS Keyframes for Animated Truck & Highway */}
            <style>{`
                @keyframes roadMove {
                    from { background-position: 0 0; }
                    to { background-position: -120px 0; }
                }
                @keyframes truckFloat {
                    0%, 100% { transform: translateY(0px); }
                    50% { transform: translateY(-3px); }
                }
                @keyframes driveAcross {
                    0% { transform: translateX(-180px); }
                    100% { transform: translateX(calc(100vw + 180px)); }
                }
                .animate-road {
                    background-image: repeating-linear-gradient(
                        90deg,
                        rgba(255, 255, 255, 0.35) 0px,
                        rgba(255, 255, 255, 0.35) 48px,
                        transparent 48px,
                        transparent 120px
                    );
                    animation: roadMove 0.75s linear infinite;
                }
                .animate-truck-drive {
                    animation: driveAcross 12s linear infinite;
                }
                .animate-truck-bounce {
                    animation: truckFloat 0.6s ease-in-out infinite;
                }
            `}</style>

            {/* Ambient Background Glows */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-32 -top-32 h-[34rem] w-[34rem] rounded-full bg-vivid-red/15 blur-3xl"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-32 top-1/3 h-[32rem] w-[32rem] rounded-full bg-dark-purple/50 blur-3xl"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-1/3 h-[24rem] w-[24rem] rounded-full bg-blue-600/10 blur-3xl"
            />

            {/* Top Bar */}
            <header className="relative z-20 mx-auto flex w-full container items-center justify-between px-6 py-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white p-1.5 shadow-lg shadow-black/30">
                        <img
                            src="/storage/images/logo.webp"
                            alt="Wright Finder Trans"
                            className="h-full w-full object-contain"
                        />
                    </div>
                    <div className="leading-tight">
                        <div className="text-sm font-black uppercase tracking-wider text-white">
                            Wright Finder
                        </div>
                        <div className="text-[11px] font-semibold uppercase tracking-widest text-vivid-red">
                            Trans &amp; Logistics
                        </div>
                    </div>
                </div>

                <Link
                    href={route("login")}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:border-vivid-red/60 hover:bg-slate-800 hover:text-white"
                >
                    <svg
                        className="h-4 w-4 text-vivid-red"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                        />
                    </svg>
                    <span>Admin Portal</span>
                </Link>
            </header>

            {/* Centerpiece Hero */}
            <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 py-10 text-center">
                {/* Status Pill */}
                <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-vivid-red/30 bg-vivid-red/10 px-4 py-1.5 text-xs font-semibold text-red-200 backdrop-blur-sm">
                    <span className="relative flex h-2.5 w-2.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-vivid-red opacity-75" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-vivid-red" />
                    </span>
                    Scheduled Maintenance
                </div>

                {/* Main Heading */}
                <h1 className="text-4xl font-black leading-tight tracking-tight text-white sm:text-6xl">
                    We&apos;re Tuning{" "}
                    <span className="bg-gradient-to-r from-vivid-red via-red-400 to-amber-300 bg-clip-text text-transparent">
                        the Engines
                    </span>
                </h1>

                <p className="mt-5 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                    Our digital transport platform is currently getting a major
                    upgrade for faster quotes, live dispatch updates, and
                    seamless scheduling. Our trucks are still rolling,
                    we&apos;ll be back on the road shortly.
                </p>

                {/* Status Cards */}
                <div className="mt-10">
                    <Link
                        href={route("login")}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:border-vivid-red/60 hover:bg-slate-800 hover:text-white"
                    >
                        <svg
                            className="h-4 w-4 text-vivid-red"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                            />
                        </svg>
                        <span>Admin Portal</span>
                    </Link>{" "}
                </div>
            </main>

            {/* Animated Highway + Semi-Truck Footer Strip */}
            <div className="relative z-10 mt-8 w-full overflow-hidden">
                {/* Driving Truck */}
                <div className="relative h-20 w-full">
                    <div className="animate-truck-drive absolute bottom-0 left-0">
                        <div className="animate-truck-bounce flex items-end">
                            {/* Semi Truck SVG */}
                            <svg
                                width="150"
                                height="72"
                                viewBox="0 0 150 72"
                                fill="none"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                {/* Trailer */}
                                <rect
                                    x="4"
                                    y="10"
                                    width="88"
                                    height="42"
                                    rx="4"
                                    fill="#1e293b"
                                    stroke="#334155"
                                    strokeWidth="2"
                                />
                                {/* Red Accent Stripe on Trailer */}
                                <rect
                                    x="4"
                                    y="32"
                                    width="88"
                                    height="5"
                                    fill="#fd2a29"
                                />
                                <text
                                    x="16"
                                    y="26"
                                    fill="#f8fafc"
                                    fontSize="9"
                                    fontWeight="800"
                                    letterSpacing="1.2"
                                >
                                    WFT
                                </text>
                                {/* Connector */}
                                <rect
                                    x="92"
                                    y="42"
                                    width="10"
                                    height="6"
                                    fill="#475569"
                                />
                                {/* Cab */}
                                <path
                                    d="M100 22H122L134 36V52H100V22Z"
                                    fill="#fd2a29"
                                />
                                {/* Windshield */}
                                <path
                                    d="M108 26H120L128 36H108V26Z"
                                    fill="#e2e8f0"
                                    fillOpacity="0.9"
                                />
                                {/* Headlight Beam */}
                                <polygon
                                    points="134,42 150,36 150,52 134,48"
                                    fill="#fef08a"
                                    fillOpacity="0.35"
                                />
                                {/* Front Bumper */}
                                <rect
                                    x="132"
                                    y="46"
                                    width="5"
                                    height="6"
                                    rx="1"
                                    fill="#cbd5e1"
                                />
                                {/* Rear Wheels */}
                                <circle
                                    cx="22"
                                    cy="54"
                                    r="9"
                                    fill="#0f172a"
                                    stroke="#94a3b8"
                                    strokeWidth="2.5"
                                />
                                <circle cx="22" cy="54" r="3" fill="#fd2a29" />
                                <circle
                                    cx="42"
                                    cy="54"
                                    r="9"
                                    fill="#0f172a"
                                    stroke="#94a3b8"
                                    strokeWidth="2.5"
                                />
                                <circle cx="42" cy="54" r="3" fill="#fd2a29" />
                                {/* Drive Wheel */}
                                <circle
                                    cx="118"
                                    cy="54"
                                    r="9"
                                    fill="#0f172a"
                                    stroke="#94a3b8"
                                    strokeWidth="2.5"
                                />
                                <circle cx="118" cy="54" r="3" fill="#fd2a29" />
                            </svg>
                        </div>
                    </div>
                </div>

                {/* Road Surface */}
                <div className="relative flex h-12 items-center border-t-2 border-slate-700 bg-slate-900">
                    <div className="animate-road h-1 w-full" />
                </div>

                {/* Copyright */}
                <footer className="border-t border-slate-800/80 bg-slate-950 py-4 text-center text-xs text-slate-500">
                    &copy; {new Date().getFullYear()} Wright Finder Trans. All
                    rights reserved.
                </footer>
            </div>
        </div>
    );
}
