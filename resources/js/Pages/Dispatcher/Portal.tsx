import { Head, Link, router, useForm } from "@inertiajs/react";
import { ReactNode, useState } from "react";

interface Props {
    dispatcher: any;
    account: {
        username: string;
        email: string;
        last_login_at?: string | null;
    };
    assignedVehicles: any[];
    assignedDrivers: any[];
    loads: any[];
    loadStatuses: string[];
    permissionLabels: Record<string, string>;
    managementLevels: Record<string, { label: string; description: string }>;
    paymentMethods: Record<string, string>;
    flashSuccess?: string | null;
}

type DispatcherSection =
    | "dashboard"
    | "vehicles"
    | "drivers"
    | "loads"
    | "earnings"
    | "permissions"
    | "profile";

const INPUT_BASE =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15";

const LABEL_BASE =
    "block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1";

function formatPhone(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function pill(status: string) {
    const map: Record<string, string> = {
        Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Available: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Assigned: "bg-blue-50 text-dark-blue border-blue-200",
        "In Transit": "bg-blue-50 text-dark-blue border-blue-200",
        "On Load": "bg-blue-50 text-dark-blue border-blue-200",
        Disputed: "bg-rose-50 text-vivid-red border-rose-200",
        Cancelled: "bg-slate-200 text-slate-600 border-slate-300",
        Unpaid: "bg-amber-50 text-amber-800 border-amber-200",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

export default function DispatcherPortal({
    dispatcher,
    account,
    assignedVehicles,
    assignedDrivers,
    loads,
    loadStatuses,
    permissionLabels,
    managementLevels,
    paymentMethods,
    flashSuccess,
}: Props) {
    const [section, setSection] = useState<DispatcherSection>("dashboard");
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [editingProfile, setEditingProfile] = useState(false);

    const perms: string[] = dispatcher.permissions || [];
    const canDispatchLoads = perms.includes("manage_dispatch_operations");

    const profileForm = useForm({
        phone: dispatcher.phone || "",
        email: dispatcher.email || "",
        address: dispatcher.address || "",
        emergency_contact_name: dispatcher.emergency_contact_name || "",
        emergency_contact_relationship: dispatcher.emergency_contact_relationship || "",
        emergency_contact_phone: dispatcher.emergency_contact_phone || "",
    });

    const credForm = useForm({
        username: account.username || "",
        password: "",
        password_confirmation: "",
    });

    const loadForm = useForm({
        driver_id: assignedDrivers[0]?.id ? String(assignedDrivers[0].id) : "",
        vehicle_id: "",
        pickup_at: "",
        pickup_location: "",
        dropoff_at: "",
        dropoff_location: "",
        net_miles: "",
        load_price: "",
        status: "Assigned",
        notes: "",
    });

    const selectSection = (next: DispatcherSection) => {
        setSection(next);
        setMobileSidebarOpen(false);
    };

    const navItems: { id: DispatcherSection; label: string; badge?: number; icon: ReactNode }[] = [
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
            label: "Loads & Dispatch",
            badge: loads.length || undefined,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
            ),
        },
        {
            id: "vehicles",
            label: "Assigned Vehicles",
            badge: assignedVehicles.length || undefined,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1" />
                </svg>
            ),
        },
        {
            id: "drivers",
            label: "Assigned Drivers",
            badge: assignedDrivers.length || undefined,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
            ),
        },
        {
            id: "earnings",
            label: "My Pay & Agreements",
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            ),
        },
        {
            id: "permissions",
            label: "Access & Permissions",
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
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

    const completedGross = loads
        .filter((l) => l.status === "Completed")
        .reduce((s, l) => s + Number(l.load_price || 0), 0);

    return (
        <div className="h-screen w-screen bg-bggray font-poppins text-slate-900 flex flex-col overflow-hidden antialiased selection:bg-vivid-red selection:text-white">
            <Head title={`Dispatcher Portal - ${dispatcher.full_legal_name}`} />

            {/* Top Vivid-Red Header (Exact Admin & Driver Portal Layout) */}
            <header className="shrink-0 z-40 bg-vivid-red text-white shadow-lg border-b border-red-600/40">
                <div className="flex items-center justify-between px-4 sm:px-6 py-3 md:py-3.5">
                    <div className="flex items-center space-x-3 sm:space-x-4">
                        <button
                            type="button"
                            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
                            className="lg:hidden p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
                            aria-label="Toggle Navigation"
                        >
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        <Link href="/" className="flex items-center space-x-3 group">
                            <div className="p-1.5 bg-white rounded-xl shadow-md transition-transform duration-300 group-hover:scale-105">
                                <img src="/storage/images/logo.webp" alt="Wright Finder Trans" className="h-8 sm:h-10 w-auto object-contain" />
                            </div>
                            <div className="hidden sm:block leading-tight">
                                <span className="block text-xs font-black tracking-widest uppercase text-white/95">Wright Finder</span>
                                <span className="block text-[10px] tracking-widest uppercase text-white/80 font-semibold">Trans Dispatcher</span>
                            </div>
                        </Link>
                    </div>

                    <div className="flex-1 max-w-2xl mx-4 sm:mx-8 hidden lg:block">
                        <div className="bg-black/15 backdrop-blur-sm border border-white/15 rounded-2xl px-5 py-2">
                            <div className="flex items-center space-x-2">
                                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                <h1 className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-1.5">
                                    <span>Welcome back,</span>
                                    <span className="font-extrabold underline decoration-white/30 decoration-2 underline-offset-4">WFT</span>
                                    <span className="text-white/80 font-normal">|</span>
                                    <span className="text-amber-200 font-semibold">{dispatcher.full_legal_name}</span>
                                </h1>
                            </div>
                            <p className="text-[11px] text-white/85 font-medium mt-0.5 tracking-wide">
                                Dispatcher portal &bull; {dispatcher.dispatcher_uid} &bull; {managementLevels[dispatcher.management_level]?.label || dispatcher.management_level}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center space-x-3">
                        <div className="text-right hidden sm:block">
                            <div className="text-xs font-bold text-white flex items-center justify-end space-x-1.5">
                                <span>{dispatcher.full_legal_name}</span>
                                <span className="text-[10px] font-semibold bg-white/20 text-white uppercase px-1.5 py-0.5 rounded tracking-wider">Dispatcher</span>
                            </div>
                            <div className="text-[11px] text-white/80 font-medium">@{account.username} &bull; {account.email}</div>
                        </div>

                        <div className="w-9 h-9 rounded-full bg-white text-vivid-red font-bold text-sm flex items-center justify-center shadow-md border-2 border-white/30 uppercase">
                            {dispatcher.full_legal_name ? dispatcher.full_legal_name.charAt(0) : "D"}
                        </div>

                        <Link
                            href={route("dispatcher.logout")}
                            method="post"
                            as="button"
                            className="hidden sm:inline-flex items-center space-x-1.5 bg-black/25 hover:bg-black/40 text-white text-xs font-semibold px-3 py-2 rounded-xl transition border border-white/20 shadow-sm"
                        >
                            <span>Exit</span>
                        </Link>
                    </div>
                </div>
            </header>

            <div className="flex-1 flex overflow-hidden relative">
                {mobileSidebarOpen && (
                    <div onClick={() => setMobileSidebarOpen(false)} className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden" />
                )}

                {/* Left White Navigation Sidebar */}
                <aside className={`fixed lg:static top-0 bottom-0 left-0 z-40 h-full w-64 shrink-0 bg-white border-r border-slate-800/80 flex flex-col justify-between transition-transform duration-300 ${mobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
                    <div className="flex flex-col h-full overflow-hidden">
                        <div className="px-5 py-4 border-b border-purple/30">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-black">Main Navigation</span>
                        </div>

                        <div className="flex-1 p-3 space-y-1.5 overflow-y-auto">
                            {navItems.map((item) => {
                                const isActive = section === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => selectSection(item.id)}
                                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition text-left ${isActive ? "bg-vivid-red text-white shadow-lg shadow-vivid-red/30" : "text-black hover:text-black/60 hover:bg-slate-100"}`}
                                    >
                                        <span className="flex items-center space-x-3">
                                            {item.icon}
                                            <span>{item.label}</span>
                                        </span>
                                        {item.badge ? (
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${isActive ? "bg-white text-vivid-red" : "bg-vivid-red text-white"}`}>
                                                {item.badge}
                                            </span>
                                        ) : null}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="p-3 border-t border-purple/30 space-y-1">
                            <Link href="/" className="flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-semibold text-black hover:text-black/60 transition">
                                <span>Main Website</span>
                            </Link>
                            <Link href={route("dispatcher.logout")} method="post" as="button" className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:text-rose-800 hover:bg-rose-500/20 transition text-left">
                                <span>Log out</span>
                            </Link>
                        </div>
                    </div>
                </aside>

                {/* Main Content Area */}
                <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto bg-slate-50">
                    <div className="shrink-0 bg-white border-b border-gray-200 px-6 py-4 shadow-sm">
                        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                                <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5 flex-wrap">
                                    <span>Dispatcher Portal — {dispatcher.full_legal_name}</span>
                                    <span className="text-[11px] bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full">{dispatcher.dispatcher_uid}</span>
                                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${pill(dispatcher.status)}`}>{dispatcher.status}</span>
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Access Level: {managementLevels[dispatcher.management_level]?.label || dispatcher.management_level} &bull; {perms.length} Authorized Permission(s)
                                </p>
                            </div>
                            {canDispatchLoads && (
                                <button type="button" onClick={() => selectSection("loads")} className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-sm transition self-start sm:self-auto">
                                    + Dispatch New Load
                                </button>
                            )}
                        </div>
                    </div>

                    <main className="flex-1 p-4 sm:p-6 lg:p-8">
                        <div className="max-w-7xl mx-auto space-y-6 text-xs">
                            {flashSuccess && (
                                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 font-semibold text-emerald-800">{flashSuccess}</div>
                            )}

                            {/* DASHBOARD */}
                            {section === "dashboard" && (
                                <div className="space-y-6">
                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase text-slate-400">Assigned Vehicles</div>
                                            <div className="text-2xl font-black text-dark-blue mt-1">{assignedVehicles.length}</div>
                                        </div>
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase text-slate-400">Assigned Drivers</div>
                                            <div className="text-2xl font-black text-emerald-600 mt-1">{assignedDrivers.length}</div>
                                        </div>
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase text-slate-400">Total Loads</div>
                                            <div className="text-2xl font-black text-dark-purple mt-1">{loads.length}</div>
                                            <div className="text-[11px] text-slate-500 mt-0.5">Completed Gross: ${completedGross.toFixed(2)}</div>
                                        </div>
                                        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                                            <div className="text-[10px] font-bold uppercase text-slate-400">My Active Pay Rate</div>
                                            <div className="text-lg font-black text-vivid-red mt-1">
                                                {dispatcher.active_payment_agreement
                                                    ? `${dispatcher.active_payment_agreement.payment_method === "percentage_of_load" ? `${dispatcher.active_payment_agreement.rate_amount}%` : `$${dispatcher.active_payment_agreement.rate_amount}`}`
                                                    : "Pending"}
                                            </div>
                                            <div className="text-[11px] text-slate-500 mt-0.5">Calculated on Gross Income</div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* ASSIGNED VEHICLES */}
                            {section === "vehicles" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                                    <div className="bg-dark-blue px-6 py-4 text-white"><h3 className="text-sm font-bold">Assigned Vehicles ({assignedVehicles.length})</h3></div>
                                    <div className="p-6 overflow-x-auto">
                                        {assignedVehicles.length === 0 ? <p className="text-slate-400 text-center py-6">No vehicles currently assigned to you.</p> : (
                                            <table className="w-full text-left">
                                                <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Vehicle ID</th><th className="py-2 pr-3">Truck</th><th className="py-2 pr-3">Company</th><th className="py-2 pr-3">Active Driver</th><th className="py-2">Status</th></tr></thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {assignedVehicles.map((v) => (
                                                        <tr key={v.id}>
                                                            <td className="py-2.5 pr-3 font-extrabold text-dark-blue">{v.vehicle_uid}</td>
                                                            <td className="py-2.5 pr-3 font-bold">{v.year} {v.make} {v.model} ({v.vehicle_type})</td>
                                                            <td className="py-2.5 pr-3">{v.company?.legal_name || "—"}</td>
                                                            <td className="py-2.5 pr-3">{v.active_driver ? `${v.active_driver.full_legal_name} (${v.active_driver.driver_uid})` : "Unassigned"}</td>
                                                            <td className="py-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(v.status)}`}>{v.status}</span></td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* ASSIGNED DRIVERS */}
                            {section === "drivers" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                                    <div className="bg-dark-blue px-6 py-4 text-white"><h3 className="text-sm font-bold">Assigned Drivers ({assignedDrivers.length})</h3></div>
                                    <div className="p-6 overflow-x-auto">
                                        {assignedDrivers.length === 0 ? <p className="text-slate-400 text-center py-6">No drivers currently assigned to you.</p> : (
                                            <table className="w-full text-left">
                                                <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Driver ID</th><th className="py-2 pr-3">Name &amp; Phone</th><th className="py-2 pr-3">Vehicle</th><th className="py-2">Availability</th></tr></thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {assignedDrivers.map((d) => (
                                                        <tr key={d.id}>
                                                            <td className="py-2.5 pr-3 font-extrabold text-dark-blue">{d.driver_uid}</td>
                                                            <td className="py-2.5 pr-3 font-bold">{d.full_legal_name} <span className="font-normal text-slate-500">({d.phone})</span></td>
                                                            <td className="py-2.5 pr-3">{d.current_vehicle ? `${d.current_vehicle.vehicle_uid} (${d.current_vehicle.vehicle_type})` : "Unassigned"}</td>
                                                            <td className="py-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(d.availability_status || "Available")}`}>{d.availability_status || "Available"}</span></td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* LOADS & DISPATCH */}
                            {section === "loads" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                                    <div className="bg-dark-blue px-6 py-4 text-white"><h3 className="text-sm font-bold">Loads &amp; Dispatch Operations</h3></div>
                                    <div className="p-6 space-y-5">
                                        {canDispatchLoads && assignedDrivers.length > 0 && (
                                            <form
                                                onSubmit={(e) => {
                                                    e.preventDefault();
                                                    loadForm.post(route("dispatcher.portal.loads.store"), {
                                                        onSuccess: () => loadForm.reset("pickup_location", "dropoff_location", "load_price", "net_miles", "notes"),
                                                    });
                                                }}
                                                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                                            >
                                                <div>
                                                    <label className={LABEL_BASE}>Driver *</label>
                                                    <select required value={loadForm.data.driver_id} onChange={(e) => loadForm.setData("driver_id", e.target.value)} className={INPUT_BASE}>
                                                        {assignedDrivers.map((d) => <option key={d.id} value={d.id}>{d.full_legal_name} ({d.driver_uid})</option>)}
                                                    </select>
                                                </div>
                                                <div><label className={LABEL_BASE}>Pickup Date/Time *</label><input required type="datetime-local" value={loadForm.data.pickup_at} onChange={(e) => loadForm.setData("pickup_at", e.target.value)} className={INPUT_BASE} /></div>
                                                <div><label className={LABEL_BASE}>Pickup Location *</label><input required placeholder="Chicago, IL" value={loadForm.data.pickup_location} onChange={(e) => loadForm.setData("pickup_location", e.target.value)} className={INPUT_BASE} /></div>
                                                <div><label className={LABEL_BASE}>Drop-off Date/Time *</label><input required type="datetime-local" value={loadForm.data.dropoff_at} onChange={(e) => loadForm.setData("dropoff_at", e.target.value)} className={INPUT_BASE} /></div>
                                                <div><label className={LABEL_BASE}>Drop-off Location *</label><input required placeholder="Detroit, MI" value={loadForm.data.dropoff_location} onChange={(e) => loadForm.setData("dropoff_location", e.target.value)} className={INPUT_BASE} /></div>
                                                <div><label className={LABEL_BASE}>Gross Price ($) *</label><input required type="number" step="0.01" value={loadForm.data.load_price} onChange={(e) => loadForm.setData("load_price", e.target.value)} className={INPUT_BASE} /></div>
                                                <div><label className={LABEL_BASE}>Net Miles</label><input type="number" step="0.01" value={loadForm.data.net_miles} onChange={(e) => loadForm.setData("net_miles", e.target.value)} className={INPUT_BASE} /></div>
                                                <button type="submit" disabled={loadForm.processing} className="h-10 rounded-xl bg-vivid-red text-white font-bold">+ Dispatch Load</button>
                                                {loadForm.errors.pickup_at && <div className="sm:col-span-4 text-vivid-red font-bold">{loadForm.errors.pickup_at}</div>}
                                            </form>
                                        )}

                                        {loads.length === 0 ? <p className="text-slate-400 text-center py-6">No loads dispatched yet.</p> : (
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-left">
                                                    <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Load ID</th><th className="py-2 pr-3">Driver</th><th className="py-2 pr-3">Route</th><th className="py-2 pr-3">Gross Price</th><th className="py-2">Status</th></tr></thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {loads.map((l) => (
                                                            <tr key={l.id}>
                                                                <td className="py-2.5 pr-3 font-extrabold text-dark-blue">{l.load_uid}</td>
                                                                <td className="py-2.5 pr-3">{l.driver?.full_legal_name || "—"}</td>
                                                                <td className="py-2.5 pr-3">{l.pickup_location} &rarr; {l.dropoff_location}</td>
                                                                <td className="py-2.5 pr-3 font-bold">${l.load_price}</td>
                                                                <td className="py-2.5">
                                                                    {canDispatchLoads ? (
                                                                        <select value={l.status} onChange={(e) => router.patch(route("dispatcher.portal.loads.status", l.id), { status: e.target.value })} className="h-8 rounded-lg border border-slate-300 text-[11px] px-2">
                                                                            {loadStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                                                                        </select>
                                                                    ) : (
                                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(l.status)}`}>{l.status}</span>
                                                                    )}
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

                            {/* EARNINGS & PAYMENT AGREEMENTS */}
                            {section === "earnings" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                                    <div className="bg-dark-blue px-6 py-4 text-white"><h3 className="text-sm font-bold">My Dispatcher Pay Agreements (Gross Income Basis)</h3></div>
                                    <div className="p-6 overflow-x-auto">
                                        {!dispatcher.payment_agreements?.length ? <p className="text-slate-400 text-center py-6">No payment agreements recorded yet.</p> : (
                                            <table className="w-full text-left">
                                                <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Method</th><th className="py-2 pr-3">Rate / Amount</th><th className="py-2 pr-3">Frequency</th><th className="py-2 pr-3">Effective Date</th><th className="py-2">Status</th></tr></thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {dispatcher.payment_agreements.map((p: any) => (
                                                        <tr key={p.id}>
                                                            <td className="py-2.5 pr-3 font-bold">{paymentMethods[p.payment_method] || p.payment_method}</td>
                                                            <td className="py-2.5 pr-3 font-extrabold text-dark-blue">{p.payment_method === "percentage_of_load" ? `${p.rate_amount}%` : `$${p.rate_amount}`}</td>
                                                            <td className="py-2.5 pr-3">{p.payment_frequency}</td>
                                                            <td className="py-2.5 pr-3">{p.effective_date || "—"}</td>
                                                            <td className="py-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.is_active ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200"}`}>{p.is_active ? "Active" : "Historical"}</span></td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* ACCESS & PERMISSIONS */}
                            {section === "permissions" && (
                                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                                    <div className="bg-dark-blue px-6 py-4 text-white"><h3 className="text-sm font-bold">My Authorized Access &amp; Permissions (Managed by Admin)</h3></div>
                                    <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {Object.entries(permissionLabels).map(([key, label]) => {
                                            const granted = perms.includes(key);
                                            return (
                                                <div key={key} className={`p-3.5 rounded-2xl border flex items-center justify-between ${granted ? "bg-emerald-50/70 border-emerald-200 text-emerald-900" : "bg-slate-50 border-slate-200 text-slate-400"}`}>
                                                    <span className="font-bold">{label}</span>
                                                    <span className="text-[10px] font-black uppercase">{granted ? "✓ Allowed" : "Restricted"}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* PROFILE & SECURITY */}
                            {section === "profile" && (
                                <div className="space-y-6">
                                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                                        <div className="bg-dark-blue px-6 py-4 text-white flex items-center justify-between">
                                            <div>
                                                <h3 className="text-sm font-bold">My Dispatcher Profile</h3>
                                                <p className="text-[11px] text-white/75">Dispatcher ID: {dispatcher.dispatcher_uid} &bull; Login: @{account.username}</p>
                                            </div>
                                            <button type="button" onClick={() => setEditingProfile((v) => !v)} className="px-4 py-1.5 rounded-xl bg-vivid-red hover:bg-red-600 text-white text-xs font-bold">
                                                {editingProfile ? "Cancel Edit" : "Edit My Profile"}
                                            </button>
                                        </div>

                                        {editingProfile ? (
                                            <form
                                                onSubmit={(e) => {
                                                    e.preventDefault();
                                                    profileForm.patch(route("dispatcher.portal.profile.update"), { onSuccess: () => setEditingProfile(false) });
                                                }}
                                                className="p-6 space-y-4"
                                            >
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                                                    <div><label className={LABEL_BASE}>Full Name (Locked — Admin Only)</label><input disabled value={dispatcher.full_legal_name} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-bold text-slate-500" /></div>
                                                    <div><label className={LABEL_BASE}>Company (Locked — Admin Only)</label><input disabled value={dispatcher.company?.legal_name || "Wright Finder Trans LLC"} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-xs font-bold text-slate-500" /></div>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                                    <div><label className={LABEL_BASE}>Phone (10 digits) *</label><input required value={profileForm.data.phone} onChange={(e) => profileForm.setData("phone", formatPhone(e.target.value))} className={INPUT_BASE} /></div>
                                                    <div><label className={LABEL_BASE}>Email *</label><input required type="email" value={profileForm.data.email} onChange={(e) => profileForm.setData("email", e.target.value)} className={INPUT_BASE} /></div>
                                                    <div><label className={LABEL_BASE}>Address</label><input value={profileForm.data.address} onChange={(e) => profileForm.setData("address", e.target.value)} className={INPUT_BASE} /></div>
                                                    <div><label className={LABEL_BASE}>Emergency Contact Name</label><input value={profileForm.data.emergency_contact_name} onChange={(e) => profileForm.setData("emergency_contact_name", e.target.value)} className={INPUT_BASE} /></div>
                                                    <div><label className={LABEL_BASE}>Relationship</label><input value={profileForm.data.emergency_contact_relationship} onChange={(e) => profileForm.setData("emergency_contact_relationship", e.target.value)} className={INPUT_BASE} /></div>
                                                    <div><label className={LABEL_BASE}>Emergency Phone</label><input value={profileForm.data.emergency_contact_phone} onChange={(e) => profileForm.setData("emergency_contact_phone", formatPhone(e.target.value))} className={INPUT_BASE} /></div>
                                                </div>
                                                <div className="flex justify-end gap-2">
                                                    <button type="button" onClick={() => setEditingProfile(false)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Cancel</button>
                                                    <button type="submit" disabled={profileForm.processing} className="px-6 py-2 rounded-xl bg-dark-blue text-white font-bold border-b-2 border-vivid-red">Save Profile</button>
                                                </div>
                                            </form>
                                        ) : (
                                            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-slate-700">
                                                <div className="space-y-1.5">
                                                    <div><span className="text-slate-400">Full Name:</span> <strong>{dispatcher.full_legal_name}</strong></div>
                                                    <div><span className="text-slate-400">Company:</span> <strong>{dispatcher.company?.legal_name || "Wright Finder Trans LLC"}</strong></div>
                                                    <div><span className="text-slate-400">Email:</span> {dispatcher.email}</div>
                                                    <div><span className="text-slate-400">Phone:</span> {dispatcher.phone}</div>
                                                </div>
                                                <div className="space-y-1.5">
                                                    <div><span className="text-slate-400">Address:</span> {dispatcher.address || "—"}</div>
                                                    <div><span className="text-slate-400">Emergency Contact:</span> {dispatcher.emergency_contact_name || "—"} ({dispatcher.emergency_contact_phone || "—"})</div>
                                                    <div><span className="text-slate-400">Last Login:</span> {account.last_login_at ? new Date(account.last_login_at).toLocaleString() : "Just now"}</div>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            credForm.post(route("dispatcher.portal.credentials"), { onSuccess: () => credForm.reset("password", "password_confirmation") });
                                        }}
                                        className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden"
                                    >
                                        <div className="bg-dark-blue px-6 py-4 text-white"><h3 className="text-sm font-bold">Reset My Username or Password</h3></div>
                                        <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                                            <div><label className={LABEL_BASE}>Username</label><input value={credForm.data.username} onChange={(e) => credForm.setData("username", e.target.value)} className={INPUT_BASE} />{credForm.errors.username && <p className="text-vivid-red font-bold mt-1">{credForm.errors.username}</p>}</div>
                                            <div><label className={LABEL_BASE}>New Password (min 8 chars)</label><input type="password" value={credForm.data.password} onChange={(e) => credForm.setData("password", e.target.value)} className={INPUT_BASE} />{credForm.errors.password && <p className="text-vivid-red font-bold mt-1">{credForm.errors.password}</p>}</div>
                                            <div><label className={LABEL_BASE}>Confirm New Password</label><input type="password" value={credForm.data.password_confirmation} onChange={(e) => credForm.setData("password_confirmation", e.target.value)} className={INPUT_BASE} /></div>
                                            <div className="sm:col-span-3 flex justify-end">
                                                <button type="submit" disabled={credForm.processing} className="px-6 py-2.5 rounded-xl bg-vivid-red text-white font-bold">Update Login Credentials</button>
                                            </div>
                                        </div>
                                    </form>
                                </div>
                            )}
                        </div>
                    </main>
                </div>
            </div>
        </div>
    );
}
