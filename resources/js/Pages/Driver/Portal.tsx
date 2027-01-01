import { US_STATES } from "@/Components/Registration/VehicleFormCard";
import { Head, Link, router, useForm } from "@inertiajs/react";
import { ReactNode, useState } from "react";

interface Props {
    driver: any;
    account: {
        username: string;
        email: string;
        last_login_at?: string | null;
        must_change_password?: boolean;
    };
    notifications: any[];
    documentTypes: Record<string, string>;
    paymentMethods: Record<string, string>;
    expenseCategories: Record<string, string>;
    flashSuccess?: string | null;
}

type PortalSection =
    | "dashboard"
    | "profile"
    | "documents"
    | "vehicle"
    | "loads"
    | "expenses"
    | "earnings"
    | "payments"
    | "notifications"
    | "inbox";

const INPUT_BASE =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15";

const LABEL_BASE =
    "block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1";

function pill(status: string) {
    const map: Record<string, string> = {
        Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Available: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
        "On Load": "bg-blue-50 text-dark-blue border-blue-200",
        Assigned: "bg-blue-50 text-dark-blue border-blue-200",
        "In Transit": "bg-blue-50 text-dark-blue border-blue-200",
        "Pending Review": "bg-amber-50 text-amber-800 border-amber-200",
        Pending: "bg-amber-50 text-amber-800 border-amber-200",
        Unpaid: "bg-amber-50 text-amber-800 border-amber-200",
        Missing: "bg-rose-50 text-vivid-red border-rose-200",
        Disputed: "bg-rose-50 text-vivid-red border-rose-200",
        Rejected: "bg-red-100 text-red-800 border-red-300",
        Cancelled: "bg-slate-200 text-slate-600 border-slate-300",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

function expiryState(expiresAt?: string | null): "expired" | "expiring" | null {
    if (!expiresAt) return null;
    const diffDays = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return "expired";
    if (diffDays <= 30) return "expiring";
    return null;
}

function formatPhone(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

const QUICK_EXPENSE_CHIPS = [
    { key: "gas_fuel", label: "Gas / Fuel" },
    { key: "credit", label: "Credit" },
    { key: "load_payment", label: "Load Payment" },
    { key: "tolls", label: "Tolls" },
    { key: "repairs", label: "Repairs" },
    { key: "cash_advance", label: "Cash Advance" },
];

const SECTION_META: Record<PortalSection, { title: string; subtitle: string }> = {
    dashboard: {
        title: "Driver Dashboard",
        subtitle: "Overview of your assigned vehicle, active pay rate, loads, documents, and recent activity.",
    },
    profile: {
        title: "My Profile & Security",
        subtitle: "View your permanent Driver ID details and reset your Driver Portal username or password.",
    },
    documents: {
        title: "My Documents",
        subtitle: "Track expiring compliance documents and upload renewals directly to Google Drive.",
    },
    vehicle: {
        title: "My Assigned Vehicle",
        subtitle: "View your currently assigned truck, VIN, plate, registration state, and attached trailers.",
    },
    loads: {
        title: "My Loads",
        subtitle: "Review assigned, in-transit, completed, cancelled, disputed, and unpaid loads.",
    },
    expenses: {
        title: "Log Expenses & GPS",
        subtitle: "Submit gas/fuel, credit, load payment, tolls, and repair receipts with GPS location tracking.",
    },
    earnings: {
        title: "My Earnings & Pay Rate",
        subtitle: "Track gross load income, your active payment agreement, and complete rate history.",
    },
    payments: {
        title: "My Payments & Statements",
        subtitle: "View, print, or download PDF copies of your issued weekly settlement statements.",
    },
    notifications: {
        title: "Notifications",
        subtitle: "Stay up to date on vehicle assignments, pay updates, and messages from WFT.",
    },
    inbox: {
        title: "Inbox & Messages",
        subtitle: "Direct communication thread with Wright Finder Trans Dispatch and Admin.",
    },
};

export default function DriverPortal({
    driver,
    account,
    notifications,
    documentTypes,
    paymentMethods,
    expenseCategories,
    flashSuccess,
}: Props) {
    const [section, setSection] = useState<PortalSection>("dashboard");
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [editingProfile, setEditingProfile] = useState(false);
    const [gpsStatus, setGpsStatus] = useState<string>("");

    const profileForm = useForm({
        date_of_birth: driver.date_of_birth || "",
        phone: driver.phone || "",
        email: driver.email || "",
        address: driver.address || "",
        emergency_contact_name: driver.emergency_contact_name || "",
        emergency_contact_relationship: driver.emergency_contact_relationship || "",
        emergency_contact_phone: driver.emergency_contact_phone || "",
        license_number: driver.license_number || "",
        license_state: driver.license_state || "GA",
        license_category: driver.license_category || "CDL",
        license_class: driver.license_class || "Class A",
        restrictions: driver.restrictions || "",
        license_expires_at: driver.license_expires_at || "",
        medical_card_expires_at: driver.medical_card_expires_at || "",
    });

    const credForm = useForm({
        username: account.username || "",
        password: "",
        password_confirmation: "",
    });

    const docForm = useForm<{ document_type: string; file: File | null; expires_at: string }>({
        document_type: "driver_license",
        file: null,
        expires_at: "",
    });

    const expForm = useForm<{
        category: string;
        expense_date: string;
        amount: string;
        pickup_destination: string;
        dropoff_destination: string;
        location_label: string;
        gps_latitude: string;
        gps_longitude: string;
        who_paid: string;
        notes: string;
        receipt_image: File | null;
    }>({
        category: "gas_fuel",
        expense_date: new Date().toISOString().slice(0, 10),
        amount: "",
        pickup_destination: "",
        dropoff_destination: "",
        location_label: "",
        gps_latitude: "",
        gps_longitude: "",
        who_paid: "Driver",
        notes: "",
        receipt_image: null,
    });

    const msgForm = useForm<{ subject: string; body: string; attachment: File | null }>({
        subject: "",
        body: "",
        attachment: null,
    });

    const captureGps = () => {
        if (!navigator.geolocation) {
            setGpsStatus("GPS is not supported by this browser.");
            return;
        }
        setGpsStatus("Locating via GPS...");
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                expForm.setData({
                    ...expForm.data,
                    gps_latitude: pos.coords.latitude.toFixed(6),
                    gps_longitude: pos.coords.longitude.toFixed(6),
                });
                setGpsStatus(`GPS Captured (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)})`);
            },
            (err) => {
                setGpsStatus(`GPS unavailable: ${err.message}`);
            },
            { enableHighAccuracy: true, timeout: 10000 },
        );
    };

    const unreadCount = notifications.filter((n) => !n.read_at).length;
    const docsByType = Object.fromEntries((driver.documents || []).map((d: any) => [d.document_type, d]));
    const expiringDocCount = Object.values(docsByType).filter((d: any) => expiryState(d?.expires_at) !== null).length;

    const completedLoads = (driver.loads || []).filter((l: any) => l.status === "Completed");
    const totalGrossLoads = completedLoads.reduce((sum: number, l: any) => sum + Number(l.load_price || 0), 0);
    const totalSettledTakeHome = (driver.invoices || []).reduce(
        (sum: number, inv: any) => sum + Number(inv.final_driver_settlement || 0),
        0,
    );

    const selectSection = (next: PortalSection) => {
        setSection(next);
        setMobileSidebarOpen(false);
    };

    const navItems: { id: PortalSection; label: string; badge?: number; icon: ReactNode }[] = [
        {
            id: "dashboard",
            label: "Dashboard",
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
            ),
        },
        {
            id: "loads",
            label: "My Loads",
            badge: driver.loads?.length || undefined,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
            ),
        },
        {
            id: "expenses",
            label: "Expenses & GPS",
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
            ),
        },
        {
            id: "vehicle",
            label: "My Vehicle",
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
                </svg>
            ),
        },
        {
            id: "documents",
            label: "My Documents",
            badge: expiringDocCount || undefined,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
            ),
        },
        {
            id: "earnings",
            label: "My Earnings",
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            ),
        },
        {
            id: "payments",
            label: "My Payments",
            badge: driver.invoices?.length || undefined,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
                </svg>
            ),
        },
        {
            id: "notifications",
            label: "Notifications",
            badge: unreadCount || undefined,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
            ),
        },
        {
            id: "inbox",
            label: "Inbox",
            badge: driver.messages?.length || undefined,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
            ),
        },
        {
            id: "profile",
            label: "Profile & Security",
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
            ),
        },
    ];

    const currentMeta = SECTION_META[section];

    return (
        <div className="h-screen w-screen bg-bggray font-poppins text-slate-900 flex flex-col overflow-hidden antialiased selection:bg-vivid-red selection:text-white print:h-auto print:w-auto print:overflow-visible print:bg-white">
            <Head title={`${currentMeta.title} - Driver Portal`} />

            {/* Top Red Header (Exact Admin AuthenticatedLayout Design) */}
            <header className="shrink-0 z-40 bg-vivid-red text-white shadow-lg border-b border-red-600/40 print:hidden">
                <div className="flex items-center justify-between px-4 sm:px-6 py-3 md:py-3.5">
                    <div className="flex items-center space-x-3 sm:space-x-4">
                        <button
                            type="button"
                            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
                            className="lg:hidden p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition focus:outline-none"
                            aria-label="Toggle Navigation"
                        >
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        <Link href="/" className="flex items-center space-x-3 group">
                            <div className="p-1.5 bg-white rounded-xl shadow-md transition-transform duration-300 group-hover:scale-105">
                                <img
                                    src="/storage/images/logo.webp"
                                    alt="Wright Finder Trans"
                                    className="h-8 sm:h-10 w-auto object-contain"
                                    onError={(e) => {
                                        (e.target as HTMLElement).style.display = "none";
                                    }}
                                />
                            </div>
                            <div className="hidden sm:block leading-tight">
                                <span className="block text-xs font-black tracking-widest uppercase text-white/95">
                                    Wright Finder
                                </span>
                                <span className="block text-[10px] tracking-widest uppercase text-white/80 font-semibold">
                                    Trans Driver
                                </span>
                            </div>
                        </Link>
                    </div>

                    {/* Center Glass Welcome Pill */}
                    <div className="flex-1 max-w-2xl mx-4 sm:mx-8 hidden lg:block">
                        <div className="bg-black/15 backdrop-blur-sm border border-white/15 rounded-2xl px-5 py-2">
                            <div className="flex items-center space-x-2">
                                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                <h1 className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-1.5">
                                    <span>Welcome back,</span>
                                    <span className="font-extrabold underline decoration-white/30 decoration-2 underline-offset-4">
                                        WFT
                                    </span>
                                    <span className="text-white/80 font-normal">|</span>
                                    <span className="text-amber-200 font-semibold">
                                        {driver.full_legal_name}
                                    </span>
                                </h1>
                            </div>
                            <p className="text-[11px] text-white/85 font-medium mt-0.5 tracking-wide">
                                Driver portal &bull; {driver.driver_uid} &bull; Drive Safe. We&apos;re Here to Support You.
                            </p>
                        </div>
                    </div>

                    {/* Right Driver Identity & Exit */}
                    <div className="flex items-center space-x-3">
                        <div className="text-right hidden sm:block">
                            <div className="text-xs font-bold text-white flex items-center justify-end space-x-1.5">
                                <span>{driver.full_legal_name}</span>
                                <span className="text-[10px] font-semibold bg-white/20 text-white uppercase px-1.5 py-0.5 rounded tracking-wider">
                                    Driver
                                </span>
                            </div>
                            <div className="text-[11px] text-white/80 font-medium">
                                @{account.username} &bull; {account.email}
                            </div>
                        </div>

                        <div className="w-9 h-9 rounded-full bg-white text-vivid-red font-bold text-sm flex items-center justify-center shadow-md border-2 border-white/30 uppercase">
                            {driver.full_legal_name ? driver.full_legal_name.charAt(0) : "D"}
                        </div>

                        <Link
                            href={route("driver.logout")}
                            method="post"
                            as="button"
                            className="hidden sm:inline-flex items-center space-x-1.5 bg-black/25 hover:bg-black/40 text-white text-xs font-semibold px-3 py-2 rounded-xl transition border border-white/20 shadow-sm"
                            title="Log Out"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            <span>Exit</span>
                        </Link>
                    </div>
                </div>

                {/* Mobile Welcome Strip */}
                <div className="lg:hidden px-4 py-1.5 bg-black/15 border-t border-white/10 text-center">
                    <p className="text-xs font-bold text-white">
                        Welcome back, WFT |{" "}
                        <span className="text-amber-200">{driver.full_legal_name}</span>
                    </p>
                    <p className="text-[10px] text-white/80">
                        Driver portal &bull; {driver.driver_uid}
                    </p>
                </div>
            </header>

            {/* Body Shell (Exact Admin Sidebar + Scrollable Content Area) */}
            <div className="flex-1 flex overflow-hidden relative">
                {mobileSidebarOpen && (
                    <div
                        onClick={() => setMobileSidebarOpen(false)}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"
                    />
                )}

                {/* Left White Navigation Sidebar */}
                <aside
                    className={`fixed lg:static top-0 bottom-0 left-0 z-40 h-full w-64 shrink-0 bg-white border-r border-slate-800/80 flex flex-col justify-between transition-transform duration-300 print:hidden ${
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
                            {navItems.map((item) => {
                                const isActive = section === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => selectSection(item.id)}
                                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition text-left ${
                                            isActive
                                                ? "bg-vivid-red text-white shadow-lg shadow-vivid-red/30"
                                                : "text-black hover:text-black/60 hover:bg-slate-100"
                                        }`}
                                    >
                                        <span className="flex items-center space-x-3">
                                            {item.icon}
                                            <span>{item.label}</span>
                                        </span>
                                        {item.badge ? (
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                                    isActive
                                                        ? "bg-white text-vivid-red"
                                                        : "bg-vivid-red text-white"
                                                }`}
                                            >
                                                {item.badge}
                                            </span>
                                        ) : null}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="p-3 border-t border-purple/30 space-y-1">
                            <Link
                                href="/"
                                className="flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-semibold text-black hover:text-black/60 transition"
                                title="Public Website"
                            >
                                <svg className="w-4 h-4 shrink-0 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                                <span>Main Website</span>
                            </Link>

                            <Link
                                href={route("driver.logout")}
                                method="post"
                                as="button"
                                className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:text-rose-800 hover:bg-rose-500/20 transition text-left"
                            >
                                <svg className="w-5 h-5 shrink-0 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                                </svg>
                                <span>Log out</span>
                            </Link>
                        </div>
                    </div>
                </aside>

                {/* Right Main Content Column (Exact Admin Page Header + Main Container) */}
                <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto bg-slate-50 print:h-auto print:overflow-visible print:bg-white print:p-0">
                    {/* White Section Header Bar */}
                    <div className="shrink-0 bg-white border-b border-gray-200 px-6 py-4 shadow-sm print:hidden">
                        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                                <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5 flex-wrap">
                                    <span>{currentMeta.title}</span>
                                    <span className="text-[11px] bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full">
                                        {driver.driver_uid}
                                    </span>
                                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${pill(driver.availability_status || "Available")}`}>
                                        {driver.availability_status || "Available"}
                                    </span>
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">{currentMeta.subtitle}</p>
                            </div>
                            <div className="flex items-center gap-2 self-start sm:self-auto">
                                <button
                                    type="button"
                                    onClick={() => selectSection("documents")}
                                    className="px-4 py-2 rounded-xl border border-dark-blue/30 bg-white text-dark-blue hover:bg-blue-50 text-xs font-bold transition"
                                >
                                    Upload Document
                                </button>
                                <button
                                    type="button"
                                    onClick={() => selectSection("expenses")}
                                    className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-sm transition"
                                >
                                    + Log Expense &amp; GPS
                                </button>
                            </div>
                        </div>
                    </div>

                    <main className="flex-1 p-4 sm:p-6 lg:p-8 print:p-0 print:m-0 print:overflow-visible">
                        <div className="max-w-7xl mx-auto space-y-6">
                            {flashSuccess && (
                                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                                    {flashSuccess}
                                </div>
                            )}

                            {/* 0. DRIVER DASHBOARD OVERVIEW */}
                            {section === "dashboard" && (
                                <div className="space-y-6">
                                    {/* KPI Strip (Matching Admin DriversIndex KPI Strip) */}
                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Assigned Vehicle</div>
                                            <div className="text-lg font-black text-dark-blue mt-1 truncate">
                                                {driver.current_vehicle
                                                    ? driver.current_vehicle.unit_number || driver.current_vehicle.vehicle_uid
                                                    : "Unassigned"}
                                            </div>
                                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                                {driver.current_vehicle
                                                    ? `${driver.current_vehicle.year} ${driver.current_vehicle.make} ${driver.current_vehicle.model}`
                                                    : "Awaiting assignment"}
                                            </div>
                                        </div>

                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Pay Rate</div>
                                            <div className="text-2xl font-black text-emerald-600 mt-1">
                                                {driver.active_payment_setup
                                                    ? driver.active_payment_setup.payment_method === "percentage_of_load"
                                                        ? `${driver.active_payment_setup.rate_amount}%`
                                                        : `$${driver.active_payment_setup.rate_amount}`
                                                    : "—"}
                                            </div>
                                            <div className="text-[11px] text-slate-500 mt-0.5">
                                                {driver.active_payment_setup
                                                    ? `${driver.active_payment_setup.payment_frequency} • Gross Income`
                                                    : "Pending setup"}
                                            </div>
                                        </div>

                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Completed Loads</div>
                                            <div className="text-2xl font-black text-dark-purple mt-1">{completedLoads.length}</div>
                                            <div className="text-[11px] text-slate-500 mt-0.5">
                                                Gross: ${totalGrossLoads.toFixed(2)}
                                            </div>
                                        </div>

                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Settled Take-Home</div>
                                            <div className="text-2xl font-black text-vivid-red mt-1">${totalSettledTakeHome.toFixed(2)}</div>
                                            <div className="text-[11px] text-slate-500 mt-0.5">
                                                {driver.invoices?.length || 0} statement(s) issued
                                            </div>
                                        </div>
                                    </div>

                                    {/* Quick Action Cards + Recent Loads */}
                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden text-xs">
                                            <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                                                <h3 className="text-sm font-bold text-white">Recent Loads</h3>
                                                <button
                                                    type="button"
                                                    onClick={() => selectSection("loads")}
                                                    className="px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold"
                                                >
                                                    View All
                                                </button>
                                            </div>
                                            <div className="p-5 overflow-x-auto">
                                                {!driver.loads?.length ? (
                                                    <p className="text-slate-400 text-center py-8">No loads assigned yet.</p>
                                                ) : (
                                                    <table className="w-full text-left">
                                                        <thead>
                                                            <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                                                <th className="py-2 pr-3">Load ID</th>
                                                                <th className="py-2 pr-3">Route</th>
                                                                <th className="py-2 pr-3">Gross Price</th>
                                                                <th className="py-2">Status</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100">
                                                            {driver.loads.slice(0, 5).map((l: any) => (
                                                                <tr key={l.id} className="hover:bg-slate-50/70">
                                                                    <td className="py-2.5 pr-3 font-extrabold text-dark-blue">{l.load_uid}</td>
                                                                    <td className="py-2.5 pr-3">{l.pickup_location} &rarr; {l.dropoff_location}</td>
                                                                    <td className="py-2.5 pr-3 font-bold">${l.load_price}</td>
                                                                    <td className="py-2.5">
                                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(l.status)}`}>
                                                                            {l.status}
                                                                        </span>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                )}
                                            </div>
                                        </div>

                                        <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden text-xs">
                                            <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                                                <h3 className="text-sm font-bold text-white">Recent Notifications</h3>
                                                <button
                                                    type="button"
                                                    onClick={() => selectSection("notifications")}
                                                    className="px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold"
                                                >
                                                    All ({notifications.length})
                                                </button>
                                            </div>
                                            <div className="p-5 space-y-2.5">
                                                {notifications.length === 0 ? (
                                                    <p className="text-slate-400 text-center py-8">No notifications yet.</p>
                                                ) : (
                                                    notifications.slice(0, 4).map((n) => (
                                                        <div key={n.id} className={`p-3 rounded-2xl border ${n.read_at ? "bg-white border-slate-200" : "bg-blue-50/70 border-blue-200"}`}>
                                                            <div className="font-bold text-slate-900">{n.title}</div>
                                                            <p className="text-slate-600 mt-0.5 line-clamp-2">{n.body}</p>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* 1. MY PROFILE & SECURITY */}
                            {section === "profile" && (
                                <div className="space-y-6 text-xs">
                                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                                        <div className="bg-dark-blue px-6 py-4 text-white flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <h3 className="text-sm font-bold">My Driver Profile</h3>
                                                <p className="text-[11px] text-white/75">
                                                    Permanent Driver ID: {driver.driver_uid} &bull; Dedicated Driver Login: @{account.username}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold">
                                                    {driver.status}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingProfile((v) => !v)}
                                                    className="px-4 py-1.5 rounded-xl bg-vivid-red hover:bg-red-600 text-white text-xs font-bold transition"
                                                >
                                                    {editingProfile ? "Cancel Edit" : "Edit My Profile"}
                                                </button>
                                            </div>
                                        </div>

                                        {editingProfile ? (
                                            <form
                                                onSubmit={(e) => {
                                                    e.preventDefault();
                                                    profileForm.patch(route("driver.portal.profile.update"), {
                                                        onSuccess: () => setEditingProfile(false),
                                                    });
                                                }}
                                                className="p-6 space-y-5"
                                            >
                                                {/* Locked Read-Only Identity Fields (Full Name & Company) */}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                                                    <div>
                                                        <label className={LABEL_BASE}>Full Legal Name (Locked — Admin Only)</label>
                                                        <input
                                                            disabled
                                                            value={driver.full_legal_name || ""}
                                                            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-bold text-slate-500 cursor-not-allowed"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className={LABEL_BASE}>Company (Locked — Admin Only)</label>
                                                        <input
                                                            disabled
                                                            value={driver.company?.legal_name || "Wright Finder Trans LLC"}
                                                            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-bold text-slate-500 cursor-not-allowed"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Editable Contact & Personal Info */}
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                                    <div>
                                                        <label className={LABEL_BASE}>Date of Birth</label>
                                                        <input
                                                            type="date"
                                                            value={profileForm.data.date_of_birth}
                                                            onChange={(e) => profileForm.setData("date_of_birth", e.target.value)}
                                                            className={INPUT_BASE}
                                                        />
                                                        {profileForm.errors.date_of_birth && <p className="text-vivid-red font-bold mt-1">{profileForm.errors.date_of_birth}</p>}
                                                    </div>
                                                    <div>
                                                        <label className={LABEL_BASE}>Phone (10 digits) *</label>
                                                        <input
                                                            required
                                                            value={profileForm.data.phone}
                                                            onChange={(e) => profileForm.setData("phone", formatPhone(e.target.value))}
                                                            placeholder="(555) 123-4567"
                                                            className={INPUT_BASE}
                                                        />
                                                        {profileForm.errors.phone && <p className="text-vivid-red font-bold mt-1">{profileForm.errors.phone}</p>}
                                                    </div>
                                                    <div>
                                                        <label className={LABEL_BASE}>Email *</label>
                                                        <input
                                                            required
                                                            type="email"
                                                            value={profileForm.data.email}
                                                            onChange={(e) => profileForm.setData("email", e.target.value)}
                                                            className={INPUT_BASE}
                                                        />
                                                        {profileForm.errors.email && <p className="text-vivid-red font-bold mt-1">{profileForm.errors.email}</p>}
                                                    </div>
                                                    <div className="sm:col-span-3">
                                                        <label className={LABEL_BASE}>Home Address *</label>
                                                        <input
                                                            required
                                                            value={profileForm.data.address}
                                                            onChange={(e) => profileForm.setData("address", e.target.value)}
                                                            className={INPUT_BASE}
                                                        />
                                                        {profileForm.errors.address && <p className="text-vivid-red font-bold mt-1">{profileForm.errors.address}</p>}
                                                    </div>
                                                </div>

                                                {/* Editable License Details */}
                                                <div className="pt-4 border-t border-slate-100">
                                                    <div className="text-[11px] font-extrabold uppercase text-dark-blue mb-3">
                                                        License &amp; Medical Details
                                                    </div>
                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                                        <div>
                                                            <label className={LABEL_BASE}>License Category *</label>
                                                            <div className="h-10 flex items-center gap-4 px-3 rounded-xl border border-slate-300 bg-slate-50/70">
                                                                {(["CDL", "Driver License"] as const).map((cat) => (
                                                                    <label key={cat} className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                                                                        <input
                                                                            type="radio"
                                                                            name="driver_license_category"
                                                                            checked={profileForm.data.license_category === cat}
                                                                            onChange={() => {
                                                                                profileForm.setData({
                                                                                    ...profileForm.data,
                                                                                    license_category: cat,
                                                                                    license_class: cat === "CDL" ? "Class A" : "Regular",
                                                                                });
                                                                            }}
                                                                            className="text-vivid-red focus:ring-vivid-red"
                                                                        />
                                                                        <span>{cat}</span>
                                                                    </label>
                                                                ))}
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className={LABEL_BASE}>License Class</label>
                                                            <select
                                                                value={profileForm.data.license_class}
                                                                disabled={profileForm.data.license_category !== "CDL"}
                                                                onChange={(e) => profileForm.setData("license_class", e.target.value)}
                                                                className={`${INPUT_BASE} disabled:bg-slate-100`}
                                                            >
                                                                {profileForm.data.license_category === "CDL" ? (
                                                                    <>
                                                                        <option value="Class A">Class A (Semi-Truck)</option>
                                                                        <option value="Class B">Class B (Box / Straight)</option>
                                                                        <option value="Class C">Class C</option>
                                                                    </>
                                                                ) : (
                                                                    <option value="Regular">Regular U.S. Driver License</option>
                                                                )}
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <label className={LABEL_BASE}>License State *</label>
                                                            <select
                                                                value={profileForm.data.license_state}
                                                                onChange={(e) => profileForm.setData("license_state", e.target.value)}
                                                                className={INPUT_BASE}
                                                            >
                                                                {US_STATES.map((st) => (
                                                                    <option key={st} value={st}>
                                                                        {st}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <label className={LABEL_BASE}>License Number *</label>
                                                            <input
                                                                required
                                                                value={profileForm.data.license_number}
                                                                onChange={(e) => profileForm.setData("license_number", e.target.value)}
                                                                className={INPUT_BASE}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className={LABEL_BASE}>License Expiration *</label>
                                                            <input
                                                                required
                                                                type="date"
                                                                value={profileForm.data.license_expires_at}
                                                                onChange={(e) => profileForm.setData("license_expires_at", e.target.value)}
                                                                className={INPUT_BASE}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className={LABEL_BASE}>Medical Card Expiration</label>
                                                            <input
                                                                type="date"
                                                                value={profileForm.data.medical_card_expires_at}
                                                                onChange={(e) => profileForm.setData("medical_card_expires_at", e.target.value)}
                                                                className={INPUT_BASE}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Editable Emergency Contact */}
                                                <div className="pt-4 border-t border-slate-100">
                                                    <div className="text-[11px] font-extrabold uppercase text-dark-blue mb-3">
                                                        Emergency Contact
                                                    </div>
                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                                        <div>
                                                            <label className={LABEL_BASE}>Emergency Contact Name</label>
                                                            <input
                                                                value={profileForm.data.emergency_contact_name}
                                                                onChange={(e) => profileForm.setData("emergency_contact_name", e.target.value)}
                                                                placeholder="e.g. Jane Doe"
                                                                className={INPUT_BASE}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className={LABEL_BASE}>Relationship</label>
                                                            <input
                                                                value={profileForm.data.emergency_contact_relationship}
                                                                onChange={(e) => profileForm.setData("emergency_contact_relationship", e.target.value)}
                                                                placeholder="e.g. Spouse, Sibling"
                                                                className={INPUT_BASE}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className={LABEL_BASE}>Emergency Phone (10 digits)</label>
                                                            <input
                                                                value={profileForm.data.emergency_contact_phone}
                                                                onChange={(e) => profileForm.setData("emergency_contact_phone", formatPhone(e.target.value))}
                                                                placeholder="(555) 987-6543"
                                                                className={INPUT_BASE}
                                                            />
                                                            {profileForm.errors.emergency_contact_phone && <p className="text-vivid-red font-bold mt-1">{profileForm.errors.emergency_contact_phone}</p>}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex justify-end gap-2 pt-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingProfile(false)}
                                                        className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600"
                                                    >
                                                        Cancel
                                                    </button>
                                                    <button
                                                        type="submit"
                                                        disabled={profileForm.processing}
                                                        className="px-6 py-2 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold border-b-2 border-vivid-red disabled:opacity-60"
                                                    >
                                                        {profileForm.processing ? "Saving..." : "Save Profile Changes"}
                                                    </button>
                                                </div>
                                            </form>
                                        ) : (
                                            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5 text-slate-700">
                                                <div className="space-y-2">
                                                    <div><span className="text-slate-400">Full Name:</span> <strong>{driver.full_legal_name}</strong></div>
                                                    <div><span className="text-slate-400">Company:</span> <strong>{driver.company?.legal_name || "Wright Finder Trans LLC"}</strong></div>
                                                    <div><span className="text-slate-400">Date of Birth:</span> {driver.date_of_birth || "—"}</div>
                                                    <div><span className="text-slate-400">Email:</span> {driver.email}</div>
                                                    <div><span className="text-slate-400">Phone:</span> {driver.phone}</div>
                                                    <div><span className="text-slate-400">Address:</span> {driver.address}</div>
                                                </div>
                                                <div className="space-y-2">
                                                    <div><span className="text-slate-400">License:</span> <strong>{driver.license_category} ({driver.license_class}) #{driver.license_number} ({driver.license_state})</strong></div>
                                                    <div><span className="text-slate-400">License Expiration:</span> {driver.license_expires_at}</div>
                                                    <div><span className="text-slate-400">Medical Card Expiration:</span> {driver.medical_card_expires_at || "—"}</div>
                                                    <div><span className="text-slate-400">Emergency Contact:</span> {driver.emergency_contact_name || "—"} {driver.emergency_contact_relationship ? `(${driver.emergency_contact_relationship})` : ""} &bull; {driver.emergency_contact_phone || "—"}</div>
                                                    <div><span className="text-slate-400">Last Login:</span> {account.last_login_at ? new Date(account.last_login_at).toLocaleString() : "Just now"}</div>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            credForm.post(route("driver.portal.credentials"), {
                                                onSuccess: () => credForm.reset("password", "password_confirmation"),
                                            });
                                        }}
                                        className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden"
                                    >
                                        <div className="bg-dark-blue px-6 py-4 text-white">
                                            <h3 className="text-sm font-bold">Reset My Username or Password</h3>
                                            <p className="text-[11px] text-white/75">Update your dedicated Driver Portal username or set a new password anytime.</p>
                                        </div>
                                        <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                                            <div>
                                                <label className={LABEL_BASE}>Driver Username</label>
                                                <input value={credForm.data.username} onChange={(e) => credForm.setData("username", e.target.value)} className={INPUT_BASE} />
                                                {credForm.errors.username && <p className="text-vivid-red font-bold mt-1">{credForm.errors.username}</p>}
                                            </div>
                                            <div>
                                                <label className={LABEL_BASE}>New Password (min 8 chars)</label>
                                                <input type="password" value={credForm.data.password} onChange={(e) => credForm.setData("password", e.target.value)} className={INPUT_BASE} />
                                                {credForm.errors.password && <p className="text-vivid-red font-bold mt-1">{credForm.errors.password}</p>}
                                            </div>
                                            <div>
                                                <label className={LABEL_BASE}>Confirm New Password</label>
                                                <input type="password" value={credForm.data.password_confirmation} onChange={(e) => credForm.setData("password_confirmation", e.target.value)} className={INPUT_BASE} />
                                            </div>
                                            <div className="sm:col-span-3 flex justify-end">
                                                <button type="submit" disabled={credForm.processing} className="px-6 py-2.5 rounded-xl bg-vivid-red hover:bg-red-700 text-white font-bold">
                                                    {credForm.processing ? "Saving..." : "Update Login Credentials"}
                                                </button>
                                            </div>
                                        </div>
                                    </form>
                                </div>
                            )}

                            {/* 2. MY DOCUMENTS */}
                            {section === "documents" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden text-xs">
                                    <div className="bg-dark-blue px-6 py-4 text-white">
                                        <h3 className="text-sm font-bold">My Compliance &amp; Expiring Documents (Google Drive Upload)</h3>
                                        <p className="text-[11px] text-white/75">Upload renewed CDL, Medical Certificate, MVR, or other documents directly to WFT Google Drive.</p>
                                    </div>
                                    <div className="p-6 space-y-5">
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                docForm.post(route("driver.portal.documents.upload"), {
                                                    forceFormData: true,
                                                    onSuccess: () => docForm.reset("file", "expires_at"),
                                                });
                                            }}
                                            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                                        >
                                            <div>
                                                <label className={LABEL_BASE}>Document Type *</label>
                                                <select value={docForm.data.document_type} onChange={(e) => docForm.setData("document_type", e.target.value)} className={INPUT_BASE}>
                                                    {Object.entries(documentTypes).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                                                </select>
                                            </div>
                                            <div><label className={LABEL_BASE}>New Expiration Date</label><input type="date" value={docForm.data.expires_at} onChange={(e) => docForm.setData("expires_at", e.target.value)} className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Document File *</label><input type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => docForm.setData("file", e.target.files?.[0] || null)} className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px]" /></div>
                                            <button type="submit" disabled={docForm.processing} className="h-10 rounded-xl bg-vivid-red hover:bg-red-700 text-white font-bold">
                                                {docForm.processing ? "Uploading..." : "Upload to Drive"}
                                            </button>
                                        </form>

                                        <div className="divide-y divide-slate-100">
                                            {Object.entries(documentTypes).map(([k, lbl]) => {
                                                const doc = docsByType[k];
                                                const exp = expiryState(doc?.expires_at);
                                                return (
                                                    <div key={k} className="py-3 flex flex-wrap items-center justify-between gap-2">
                                                        <div>
                                                            <div className="font-bold text-slate-900 flex items-center gap-2">
                                                                <span>{lbl}</span>
                                                                {exp === "expired" && (
                                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-300">
                                                                        Expired — Re-upload Required
                                                                    </span>
                                                                )}
                                                                {exp === "expiring" && (
                                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                                                        Expiring Soon
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="text-[11px] text-slate-500">Expires: {doc?.expires_at || "—"}</div>
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            {doc?.google_drive_url && <a href={doc.google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue font-bold underline">View File</a>}
                                                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${pill(doc?.status || "Missing")}`}>{doc?.status || "Missing"}</span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* 3. MY VEHICLE */}
                            {section === "vehicle" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden text-xs">
                                    <div className="bg-dark-blue px-6 py-4 text-white"><h3 className="text-sm font-bold">My Assigned Vehicle &amp; Trailer</h3></div>
                                    <div className="p-6">
                                        {!driver.current_vehicle ? (
                                            <p className="text-slate-400 text-center py-6">No vehicle currently assigned.</p>
                                        ) : (
                                            <div className="space-y-4 text-slate-700">
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                                    <div><span className="text-slate-400 block">Vehicle ID</span><strong className="text-dark-blue text-sm">{driver.current_vehicle.vehicle_uid}</strong></div>
                                                    <div><span className="text-slate-400 block">Type &amp; Model</span><strong>{driver.current_vehicle.year} {driver.current_vehicle.make} {driver.current_vehicle.model} ({driver.current_vehicle.vehicle_type})</strong></div>
                                                    <div><span className="text-slate-400 block">VIN / Plate</span><strong>{driver.current_vehicle.vin} &bull; {driver.current_vehicle.license_plate} ({driver.current_vehicle.registration_state})</strong></div>
                                                </div>
                                                {driver.current_vehicle.trailers?.length > 0 && (
                                                    <div className="pt-4 border-t border-slate-100">
                                                        <div className="font-bold text-dark-blue mb-2">Attached Trailer(s)</div>
                                                        {driver.current_vehicle.trailers.map((t: any) => (
                                                            <div key={t.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                                                                <strong>{t.trailer_uid}</strong> — {t.year} {t.make} {t.model} ({t.ownership_type}{t.provider_name ? ` - ${t.provider_name}` : ""})
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* 4. MY LOADS */}
                            {section === "loads" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden text-xs">
                                    <div className="bg-dark-blue px-6 py-4 text-white"><h3 className="text-sm font-bold">My Loads &amp; Trip History</h3></div>
                                    <div className="p-6 overflow-x-auto">
                                        {driver.loads?.length === 0 ? <p className="text-slate-400 text-center py-6">No loads assigned yet.</p> : (
                                            <table className="w-full text-left">
                                                <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Load ID</th><th className="py-2 pr-3">Pickup &rarr; Drop-off</th><th className="py-2 pr-3">Truck</th><th className="py-2 pr-3">Miles</th><th className="py-2 pr-3">Gross Price</th><th className="py-2">Status</th></tr></thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {driver.loads.map((l: any) => (
                                                        <tr key={l.id} className="hover:bg-slate-50/70">
                                                            <td className="py-2.5 pr-3 font-extrabold text-dark-blue">{l.load_uid}</td>
                                                            <td className="py-2.5 pr-3">{l.pickup_location} &rarr; {l.dropoff_location}</td>
                                                            <td className="py-2.5 pr-3">{l.vehicle?.vehicle_uid || "—"}</td>
                                                            <td className="py-2.5 pr-3">{l.net_miles || "—"}</td>
                                                            <td className="py-2.5 pr-3 font-bold">${l.load_price}</td>
                                                            <td className="py-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(l.status)}`}>{l.status}</span></td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* 5. LOG EXPENSES + RECEIPT IMAGE (GOOGLE DRIVE) + GPS TRACKING */}
                            {section === "expenses" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden text-xs">
                                    <div className="bg-dark-blue px-6 py-4 text-white">
                                        <h3 className="text-sm font-bold">Log Trip Expenses, Credits &amp; Load Payments (GPS + Google Drive)</h3>
                                        <p className="text-[11px] text-white/75">Choose Gas/Fuel, Credit, Load Payment, Repairs, Tolls — enter pickup &amp; drop-off destination, date, amount, upload receipt image, and track with GPS.</p>
                                    </div>
                                    <div className="p-6 space-y-6">
                                        <div>
                                            <div className={LABEL_BASE}>Quick Select Expense / Entry Type</div>
                                            <div className="flex flex-wrap gap-2">
                                                {QUICK_EXPENSE_CHIPS.map((chip) => (
                                                    <button
                                                        key={chip.key}
                                                        type="button"
                                                        onClick={() => expForm.setData("category", chip.key)}
                                                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                                                            expForm.data.category === chip.key
                                                                ? "bg-vivid-red text-white border-vivid-red shadow-sm"
                                                                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                                                        }`}
                                                    >
                                                        {chip.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                expForm.post(route("driver.portal.expenses.store"), {
                                                    forceFormData: true,
                                                    onSuccess: () => {
                                                        expForm.reset("amount", "pickup_destination", "dropoff_destination", "location_label", "notes", "receipt_image");
                                                        setGpsStatus("");
                                                    },
                                                });
                                            }}
                                            className="p-5 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
                                        >
                                            <div>
                                                <label className={LABEL_BASE}>Expense Category *</label>
                                                <select value={expForm.data.category} onChange={(e) => expForm.setData("category", e.target.value)} className={INPUT_BASE}>
                                                    {Object.entries(expenseCategories).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                                                </select>
                                            </div>
                                            <div><label className={LABEL_BASE}>Date *</label><input required type="date" value={expForm.data.expense_date} onChange={(e) => expForm.setData("expense_date", e.target.value)} className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Amount ($) *</label><input required type="number" step="0.01" placeholder="120.00" value={expForm.data.amount} onChange={(e) => expForm.setData("amount", e.target.value)} className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Pickup Destination</label><input placeholder="e.g. Chicago, IL" value={expForm.data.pickup_destination} onChange={(e) => expForm.setData("pickup_destination", e.target.value)} className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Drop-off Destination</label><input placeholder="e.g. Detroit, MI" value={expForm.data.dropoff_destination} onChange={(e) => expForm.setData("dropoff_destination", e.target.value)} className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Fuel / Stop Location</label><input placeholder="e.g. Pilot Travel Center" value={expForm.data.location_label} onChange={(e) => expForm.setData("location_label", e.target.value)} className={INPUT_BASE} /></div>

                                            <div>
                                                <label className={LABEL_BASE}>Receipt Image (Google Drive)</label>
                                                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => expForm.setData("receipt_image", e.target.files?.[0] || null)} className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px]" />
                                            </div>
                                            <div>
                                                <label className={LABEL_BASE}>GPS Location Tracking</label>
                                                <button type="button" onClick={captureGps} className="h-10 w-full rounded-xl bg-dark-purple hover:bg-purple text-white font-bold">
                                                    Track with GPS
                                                </button>
                                                {gpsStatus && <div className="text-[10px] font-bold text-emerald-700 mt-1">{gpsStatus}</div>}
                                            </div>
                                            <button type="submit" disabled={expForm.processing} className="h-10 rounded-xl bg-vivid-red hover:bg-red-700 text-white font-bold">
                                                {expForm.processing ? "Uploading..." : "Submit Expense"}
                                            </button>
                                        </form>

                                        {driver.expenses?.length > 0 && (
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-left">
                                                    <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Category</th><th className="py-2 pr-3">Pickup &rarr; Drop-off / Stop</th><th className="py-2 pr-3">Amount</th><th className="py-2 pr-3">GPS</th><th className="py-2">Receipt</th></tr></thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {driver.expenses.map((ex: any) => (
                                                            <tr key={ex.id} className="hover:bg-slate-50/70">
                                                                <td className="py-2.5 pr-3">{ex.expense_date}</td>
                                                                <td className="py-2.5 pr-3 font-bold">{expenseCategories[ex.category] || ex.category}</td>
                                                                <td className="py-2.5 pr-3">{ex.pickup_destination && ex.dropoff_destination ? `${ex.pickup_destination} → ${ex.dropoff_destination}` : ex.location_label || "—"}</td>
                                                                <td className="py-2.5 pr-3 font-bold">${ex.amount}</td>
                                                                <td className="py-2.5 pr-3">
                                                                    {ex.gps_latitude && ex.gps_longitude ? (
                                                                        <a href={`https://www.google.com/maps?q=${ex.gps_latitude},${ex.gps_longitude}`} target="_blank" rel="noreferrer" className="text-emerald-700 underline font-bold">
                                                                            {ex.gps_latitude}, {ex.gps_longitude}
                                                                        </a>
                                                                    ) : "—"}
                                                                </td>
                                                                <td className="py-2.5">
                                                                    {ex.receipt_google_drive_url ? <a href={ex.receipt_google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue underline font-bold">View Receipt</a> : "—"}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* 6. MY EARNINGS & PAY RATE */}
                            {section === "earnings" && (
                                <div className="space-y-6 text-xs">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase text-slate-400">Active Pay Rate</div>
                                            <div className="text-lg font-black text-dark-blue mt-1">
                                                {driver.active_payment_setup
                                                    ? `${driver.active_payment_setup.payment_method === "percentage_of_load" ? `${driver.active_payment_setup.rate_amount}%` : `$${driver.active_payment_setup.rate_amount}`} (${driver.active_payment_setup.payment_frequency})`
                                                    : "Not Set Yet"}
                                            </div>
                                            <div className="text-[11px] text-slate-500 mt-0.5">
                                                {driver.active_payment_setup ? paymentMethods[driver.active_payment_setup.payment_method] : "Calculated on Gross Load Income"}
                                            </div>
                                        </div>
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase text-slate-400">Completed Gross Load Income</div>
                                            <div className="text-2xl font-black text-emerald-700 mt-1">${totalGrossLoads.toFixed(2)}</div>
                                        </div>
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase text-slate-400">Total Settled Take-Home</div>
                                            <div className="text-2xl font-black text-dark-purple mt-1">${totalSettledTakeHome.toFixed(2)}</div>
                                        </div>
                                    </div>

                                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                                        <div className="bg-dark-blue px-6 py-4 text-white">
                                            <h3 className="text-sm font-bold">My Payment Agreement &amp; Rate History</h3>
                                            <p className="text-[11px] text-white/75">Driver pay is always calculated from Gross Load Income before fuel or expenses are deducted.</p>
                                        </div>
                                        <div className="p-6 overflow-x-auto">
                                            {!driver.payment_setups?.length ? (
                                                <p className="text-slate-400 text-center py-6">No payment agreements recorded yet.</p>
                                            ) : (
                                                <table className="w-full text-left">
                                                    <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Payment Type</th><th className="py-2 pr-3">Rate / Amount</th><th className="py-2 pr-3">Frequency</th><th className="py-2 pr-3">Effective Date</th><th className="py-2 pr-3">Status</th><th className="py-2">Agreement</th></tr></thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {driver.payment_setups.map((p: any) => (
                                                            <tr key={p.id}>
                                                                <td className="py-2.5 pr-3 font-bold text-slate-900">{paymentMethods[p.payment_method] || p.payment_method}</td>
                                                                <td className="py-2.5 pr-3 font-extrabold text-dark-blue">{p.payment_method === "percentage_of_load" ? `${p.rate_amount}%` : `$${p.rate_amount}`}</td>
                                                                <td className="py-2.5 pr-3">{p.payment_frequency}</td>
                                                                <td className="py-2.5 pr-3">{p.effective_date || "First Load"}</td>
                                                                <td className="py-2.5 pr-3">
                                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.is_active ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200"}`}>
                                                                        {p.is_active ? "Active" : "Historical"}
                                                                    </span>
                                                                </td>
                                                                <td className="py-2.5">
                                                                    {p.agreement_google_drive_url ? <a href={p.agreement_google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue underline font-bold">Download</a> : "—"}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* 7. MY PAYMENTS / STATEMENTS */}
                            {section === "payments" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden text-xs">
                                    <div className="bg-dark-blue px-6 py-4 text-white">
                                        <h3 className="text-sm font-bold">My Payment Statements &amp; Invoices</h3>
                                        <p className="text-[11px] text-white/75">View, print, or download PDF copies of your own weekly settlements.</p>
                                    </div>
                                    <div className="p-6 overflow-x-auto">
                                        {driver.invoices?.length === 0 ? <p className="text-slate-400 text-center py-6">No payment statements issued yet.</p> : (
                                            <table className="w-full text-left">
                                                <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Invoice #</th><th className="py-2 pr-3">Pay Period</th><th className="py-2 pr-3">Gross Income</th><th className="py-2 pr-3">Driver Earnings</th><th className="py-2 pr-3">Take-Home Pay</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">PDF</th></tr></thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {driver.invoices.map((inv: any) => (
                                                        <tr key={inv.id} className="hover:bg-slate-50/70">
                                                            <td className="py-3 pr-3 font-extrabold text-dark-blue">{inv.invoice_number}</td>
                                                            <td className="py-3 pr-3">{inv.period_start_date} – {inv.period_end_date}</td>
                                                            <td className="py-3 pr-3">${inv.gross_income}</td>
                                                            <td className="py-3 pr-3 font-bold text-emerald-700">${inv.driver_earnings}</td>
                                                            <td className="py-3 pr-3 font-black">${inv.final_driver_settlement}</td>
                                                            <td className="py-3 pr-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(inv.payment_status)}`}>{inv.payment_status}</span></td>
                                                            <td className="py-3 text-right">
                                                                <Link href={route("driver.portal.invoices.show", inv.id)} className="px-3 py-1 rounded-lg bg-dark-blue text-white font-bold">View / PDF</Link>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* 8. NOTIFICATIONS */}
                            {section === "notifications" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden text-xs">
                                    <div className="bg-dark-blue px-6 py-4 text-white flex justify-between items-center">
                                        <h3 className="text-sm font-bold">Notifications</h3>
                                        {unreadCount > 0 && (
                                            <button type="button" onClick={() => router.post(route("driver.portal.notifications.read"))} className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold">
                                                Mark All Read
                                            </button>
                                        )}
                                    </div>
                                    <div className="p-6 space-y-2.5">
                                        {notifications.length === 0 ? <p className="text-slate-400 text-center py-6">No notifications yet.</p> : notifications.map((n) => (
                                            <div key={n.id} className={`p-3.5 rounded-2xl border ${n.read_at ? "bg-white border-slate-200" : "bg-blue-50/70 border-blue-200"}`}>
                                                <div className="flex justify-between font-bold text-slate-900">
                                                    <span>{n.title}</span>
                                                    <span className="text-[10px] text-slate-400">{new Date(n.created_at).toLocaleString()}</span>
                                                </div>
                                                <p className="text-slate-600 mt-1">{n.body}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* 9. INBOX / MESSAGES */}
                            {section === "inbox" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden text-xs">
                                    <div className="bg-dark-blue px-6 py-4 text-white">
                                        <h3 className="text-sm font-bold">Inbox — Message WFT Dispatch &amp; Admin</h3>
                                        <p className="text-[11px] text-white/75">Send messages and attach files (BOLs, receipts, PDFs, photos — saved to Google Drive).</p>
                                    </div>
                                    <div className="p-6 space-y-4">
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                msgForm.post(route("driver.portal.messages.store"), {
                                                    forceFormData: true,
                                                    onSuccess: () => msgForm.reset(),
                                                });
                                            }}
                                            className="space-y-2.5"
                                        >
                                            <div className="flex flex-col sm:flex-row gap-2">
                                                <input placeholder="Subject (optional)" value={msgForm.data.subject} onChange={(e) => msgForm.setData("subject", e.target.value)} className="h-10 sm:w-48 rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                                                <input required={!msgForm.data.attachment} placeholder="Write a message to WFT..." value={msgForm.data.body} onChange={(e) => msgForm.setData("body", e.target.value)} className="h-10 flex-1 rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                                                <label className="cursor-pointer h-10 px-3.5 rounded-xl border border-dark-blue/40 bg-slate-50 hover:bg-blue-50 text-dark-blue font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
                                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                                                    </svg>
                                                    <span>Attach File</span>
                                                    <input
                                                        type="file"
                                                        accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt"
                                                        className="hidden"
                                                        onChange={(e) => msgForm.setData("attachment", e.target.files?.[0] || null)}
                                                    />
                                                </label>
                                                <button type="submit" disabled={msgForm.processing} className="h-10 px-5 rounded-xl bg-vivid-red hover:bg-red-700 text-white font-bold whitespace-nowrap">
                                                    {msgForm.processing ? "Sending..." : "Send"}
                                                </button>
                                            </div>
                                            {msgForm.data.attachment && (
                                                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-dark-blue text-[11px] font-bold">
                                                    <span>Selected file: {msgForm.data.attachment.name}</span>
                                                    <button type="button" onClick={() => msgForm.setData("attachment", null)} className="text-vivid-red hover:underline ml-1">Remove</button>
                                                </div>
                                            )}
                                            {msgForm.errors.attachment && <p className="text-vivid-red font-bold">{msgForm.errors.attachment}</p>}
                                        </form>

                                        <div className="space-y-2.5">
                                            {driver.messages?.length === 0 ? <p className="text-slate-400 text-center py-6">No messages yet.</p> : driver.messages.map((m: any) => (
                                                <div key={m.id} className={`p-3.5 rounded-2xl border ${m.sender_role === "driver" ? "bg-blue-50/70 border-blue-200" : "bg-slate-50 border-slate-200"}`}>
                                                    <div className="flex justify-between font-bold text-slate-800">
                                                        <span>{m.sender_driver?.full_legal_name || m.sender?.name || m.sender_role} ({m.sender_role}){m.subject ? ` — ${m.subject}` : ""}</span>
                                                        <span className="text-[10px] text-slate-400">{new Date(m.created_at).toLocaleString()}</span>
                                                    </div>
                                                    <p className="text-slate-700 mt-1">{m.body}</p>
                                                    {m.attachment_google_drive_url && (
                                                        <div className="mt-2">
                                                            <a
                                                                href={m.attachment_google_drive_url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-dark-blue/30 text-dark-blue hover:bg-dark-blue hover:text-white text-[11px] font-bold transition"
                                                            >
                                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                                                                </svg>
                                                                <span>{m.attachment_file_name || "View Attachment"}</span>
                                                            </a>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </main>
                </div>
            </div>
        </div>
    );
}
