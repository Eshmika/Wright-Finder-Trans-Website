import { Link, usePage } from "@inertiajs/react";
import { PropsWithChildren, ReactNode, useState } from "react";

export default function AuthenticatedLayout({
    header,
    children,
}: PropsWithChildren<{ header?: ReactNode }>) {
    const user = usePage().props.auth.user as any;
    const { url } = usePage();

    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

    // Active route checks
    const isDashboard = url === "/dashboard" || route().current("dashboard");
    const isReviews = url.startsWith("/admin/registration/reviews");
    const isDrivers = url.startsWith("/admin/drivers");
    const isInvoices = url.startsWith("/admin/invoices");
    const isRegistration =
        !isReviews &&
        (url.startsWith("/admin/registration") ||
            url.startsWith("/admin/companies"));
    const isVehicles = url.startsWith("/admin/vehicles");
    const isDispatchers = url.startsWith("/admin/dispatchers");
    const isProfile =
        url.startsWith("/profile") || route().current("profile.edit");

    const roleLabel = user?.role === "dispatcher" ? "Dispatcher" : "Admin";

    return (
        <div className="h-screen w-screen bg-bggray font-poppins text-slate-100 flex flex-col overflow-hidden antialiased selection:bg-vivid-red selection:text-white print:h-auto print:w-auto print:overflow-visible print:bg-white">
            {/* Top Red Header */}
            <header className="shrink-0 z-40 bg-vivid-red text-white shadow-lg border-b border-red-600/40 print:hidden">
                <div className="flex items-center justify-between px-4 sm:px-6 py-3 md:py-3.5">
                    <div className="flex items-center space-x-3 sm:space-x-4">
                        <button
                            type="button"
                            onClick={() =>
                                setMobileSidebarOpen(!mobileSidebarOpen)
                            }
                            className="lg:hidden p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition focus:outline-none"
                            aria-label="Toggle Navigation"
                        >
                            <svg
                                className="w-5 h-5"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M4 6h16M4 12h16M4 18h16"
                                />
                            </svg>
                        </button>

                        <Link
                            href="/"
                            className="flex items-center space-x-3 group"
                        >
                            <div className="p-1.5 bg-white rounded-xl shadow-md transition-transform duration-300 group-hover:scale-105">
                                <img
                                    src="/storage/images/logo.webp"
                                    alt="Wright Finder Trans"
                                    className="h-8 sm:h-10 w-auto object-contain"
                                    onError={(e) => {
                                        (
                                            e.target as HTMLElement
                                        ).style.display = "none";
                                    }}
                                />
                            </div>
                            <div className="hidden sm:block leading-tight">
                                <span className="block text-xs font-black tracking-widest uppercase text-white/95">
                                    Wright Finder
                                </span>
                                <span className="block text-[10px] tracking-widest uppercase text-white/80 font-semibold">
                                    Trans {roleLabel}
                                </span>
                            </div>
                        </Link>
                    </div>

                    <div className="flex-1 max-w-2xl mx-4 sm:mx-8 hidden lg:block">
                        <div className="bg-black/15 backdrop-blur-sm border border-white/15 rounded-2xl px-5 py-2">
                            <div className="flex items-center space-x-2">
                                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                <h1 className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-1.5">
                                    <span>Welcome back,</span>
                                    <span className="font-extrabold underline decoration-white/30 decoration-2 underline-offset-4">
                                        WFT
                                    </span>
                                    <span className="text-white/80 font-normal">
                                        |
                                    </span>
                                    <span className="text-amber-200 font-semibold">
                                        {user.name}
                                    </span>
                                </h1>
                            </div>
                            <p className="text-[11px] text-white/85 font-medium mt-0.5 tracking-wide">
                                Transportation company management portal
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center space-x-3">
                        <div className="text-right hidden sm:block">
                            <div className="text-xs font-bold text-white flex items-center justify-end space-x-1.5">
                                <span>{user.name}</span>
                                <span className="text-[10px] font-semibold bg-white/20 text-white uppercase px-1.5 py-0.5 rounded tracking-wider">
                                    {roleLabel}
                                </span>
                            </div>
                            <div className="text-[11px] text-white/80 font-medium">
                                {user.email}
                            </div>
                        </div>

                        <div className="w-9 h-9 rounded-full bg-white text-vivid-red font-bold text-sm flex items-center justify-center shadow-md border-2 border-white/30 uppercase">
                            {user.name ? user.name.charAt(0) : "U"}
                        </div>

                        <Link
                            href={route("logout")}
                            method="post"
                            as="button"
                            className="hidden sm:inline-flex items-center space-x-1.5 bg-black/25 hover:bg-black/40 text-white text-xs font-semibold px-3 py-2 rounded-xl transition border border-white/20 shadow-sm"
                            title="Log Out"
                        >
                            <svg
                                className="w-4 h-4"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                                />
                            </svg>
                            <span>Exit</span>
                        </Link>
                    </div>
                </div>

                <div className="lg:hidden px-4 py-1.5 bg-black/15 border-t border-white/10 text-center">
                    <p className="text-xs font-bold text-white">
                        Welcome back, WFT |{" "}
                        <span className="text-amber-200">{user.name}</span>
                    </p>
                    <p className="text-[10px] text-white/80">
                        Transportation company management portal
                    </p>
                </div>
            </header>

            <div className="flex-1 flex overflow-hidden relative">
                {mobileSidebarOpen && (
                    <div
                        onClick={() => setMobileSidebarOpen(false)}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"
                    />
                )}

                <aside
                    className={`fixed lg:static top-0 bottom-0 left-0 z-40 h-full w-64 shrink-0 bg-white border-r border-slate-800/80 flex flex-col justify-between transition-transform duration-300 ${
                        mobileSidebarOpen
                            ? "translate-x-0"
                            : "-translate-x-full lg:translate-x-0"
                    }`}
                >
                    <div className="flex flex-col h-full overflow-hidden">
                        <div className="px-5 py-4 border-b border-purple/30">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-black">
                                Main Navigation
                            </span>
                        </div>

                        <div className="flex-1 p-3 space-y-1.5 overflow-y-auto">
                            <Link
                                href={route("dashboard")}
                                onClick={() => setMobileSidebarOpen(false)}
                                className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                                    isDashboard
                                        ? "bg-vivid-red text-white shadow-lg shadow-vivid-red/30"
                                        : "text-black hover:text-black/60 hover:bg-slate-100"
                                }`}
                            >
                                <svg
                                    className="w-5 h-5 shrink-0"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
                                    />
                                </svg>
                                <span>Dashboard</span>
                            </Link>

                            <Link
                                href={route("admin.registration.index")}
                                onClick={() => setMobileSidebarOpen(false)}
                                className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                                    isRegistration
                                        ? "bg-vivid-red text-white shadow-lg shadow-vivid-red/30"
                                        : "text-black hover:text-black/60 hover:bg-slate-100"
                                }`}
                            >
                                <svg
                                    className="w-5 h-5 shrink-0"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                                    />
                                </svg>
                                <span>Registration</span>
                            </Link>

                            <Link
                                href={route("admin.registration.reviews.index")}
                                onClick={() => setMobileSidebarOpen(false)}
                                className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                                    isReviews
                                        ? "bg-vivid-red text-white shadow-lg shadow-vivid-red/30"
                                        : "text-black hover:text-black/60 hover:bg-slate-100"
                                }`}
                            >
                                <svg
                                    className="w-5 h-5 shrink-0"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                                    />
                                </svg>
                                <span>Admin Review</span>
                            </Link>

                            <Link
                                href={route("admin.drivers.index")}
                                onClick={() => setMobileSidebarOpen(false)}
                                className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                                    isDrivers
                                        ? "bg-vivid-red text-white shadow-lg shadow-vivid-red/30"
                                        : "text-black hover:text-black/60 hover:bg-slate-100"
                                }`}
                            >
                                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span>Drivers</span>
                            </Link>

                            <Link
                                href={route("admin.invoices.index")}
                                onClick={() => setMobileSidebarOpen(false)}
                                className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                                    isInvoices
                                        ? "bg-vivid-red text-white shadow-lg shadow-vivid-red/30"
                                        : "text-black hover:text-black/60 hover:bg-slate-100"
                                }`}
                            >
                                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
                                </svg>
                                <span>Invoices</span>
                            </Link>

                            <div className="pt-2">
                                <Link
                                    href={route("profile.edit")}
                                    onClick={() => setMobileSidebarOpen(false)}
                                    className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                                        isProfile
                                            ? "bg-vivid-red text-white shadow-lg shadow-vivid-red/30"
                                            : "text-black hover:text-black/60 hover:bg-slate-100"
                                    }`}
                                >
                                    <svg
                                        className="w-5 h-5 shrink-0"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                                        />
                                    </svg>
                                    <span>Profile</span>
                                </Link>
                            </div>
                        </div>

                        <div className="p-3 border-t border-purple/30 space-y-1">
                            <Link
                                href="/"
                                className="flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-semibold text-black hover:text-black/60 transition"
                                title="Public Website"
                            >
                                <svg
                                    className="w-4 h-4 shrink-0 text-black"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                                    />
                                </svg>
                                <span>Main Website</span>
                            </Link>

                            <Link
                                href={route("logout")}
                                method="post"
                                as="button"
                                className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:text-rose-800 hover:bg-rose-500/20 transition text-left"
                            >
                                <svg
                                    className="w-5 h-5 shrink-0 text-rose-600"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                                    />
                                </svg>
                                <span>Log out</span>
                            </Link>
                        </div>
                    </div>
                </aside>

                <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto bg-slate-50 print:h-auto print:overflow-visible print:bg-white print:p-0">
                    {header && (
                        <div className="shrink-0 bg-white border-b border-gray-200 px-6 py-4 shadow-sm print:hidden">
                            <div className="mx-auto flex items-center justify-between">
                                {header}
                            </div>
                        </div>
                    )}

                    <main className="flex-1 p-4 sm:p-6 lg:p-8 print:p-0 print:m-0 print:overflow-visible">
                        <div className="mx-auto print:m-0 print:p-0 print:w-full">
                            {children}
                        </div>
                    </main>
                </div>
            </div>
        </div>
    );
}
