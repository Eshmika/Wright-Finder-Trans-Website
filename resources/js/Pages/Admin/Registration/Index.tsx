import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router } from "@inertiajs/react";
import { useState } from "react";

interface CompanySummary {
    id: number;
    company_uid: string;
    legal_name: string;
    dba_name?: string | null;
    usdot_number: string;
    mc_number?: string | null;
    owner_full_name: string;
    registration_status: string;
    drivers_count: number;
    vehicles_count: number;
    documents: { id: number; document_type: string; status: string }[];
}

interface DriverSummary {
    id: number;
    driver_uid: string;
    full_legal_name: string;
    email: string;
    license_category: string;
    license_class?: string | null;
    registration_status: string;
    company?: { id: number; company_uid: string; legal_name: string } | null;
    current_vehicle?: {
        id: number;
        vehicle_uid: string;
        unit_number?: string | null;
        vehicle_type: string;
    } | null;
}

interface Props {
    companies: CompanySummary[];
    drivers: DriverSummary[];
    stats: {
        companies: number;
        drivers: number;
        vehicles: number;
        pending_documents: number;
    };
    googleDrive: {
        configured: boolean;
        folder_url: string;
    };
}

type RegistrationOptionId = "business" | "driver" | "wft" | "dispatcher";

const REGISTRATION_OPTIONS: {
    id: RegistrationOptionId;
    title: string;
    description: string;
    badge?: string;
    routeName: string;
}[] = [
    {
        id: "business",
        title: "Register a Trucking Business",
        description:
            "For businesses with their own USDOT/MC information. Creates a unique company profile with documents and optional drivers.",
        routeName: "admin.registration.business.create",
    },
    {
        id: "driver",
        title: "Register as a Driver",
        description:
            "Add a driver to an existing registered company or create a permanent driver profile to connect to a company later.",
        routeName: "admin.registration.driver.create",
    },
    {
        id: "wft",
        title: "Register with WFT",
        description:
            "For truck owners operating under WFT’s carrier authority, or registering a WFT vehicle.",
        badge: "Next Phase",
        routeName: "admin.registration.wft.create",
    },
    {
        id: "dispatcher",
        title: "Register as a Dispatcher",
        description:
            "For dispatchers managing assigned vehicles and dispatch activities for registered companies.",
        badge: "Next Phase",
        routeName: "admin.registration.dispatcher.create",
    },
];

function statusBadge(status: string) {
    const map: Record<string, string> = {
        Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
        "Pending Review": "bg-amber-50 text-amber-700 border-amber-200",
        "Pending Documents": "bg-rose-50 text-vivid-red border-rose-200",
        Rejected: "bg-red-100 text-red-800 border-red-300",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

export default function RegistrationIndex({
    companies,
    drivers,
    stats,
    googleDrive,
}: Props) {
    const [selectedType, setSelectedType] =
        useState<RegistrationOptionId>("business");
    const [directoryTab, setDirectoryTab] = useState<"companies" | "drivers">(
        "companies",
    );

    const handleContinue = () => {
        const option = REGISTRATION_OPTIONS.find((o) => o.id === selectedType);
        if (option) {
            router.visit(route(option.routeName));
        }
    };

    const renderOptionIcon = (id: RegistrationOptionId, active: boolean) => {
        const cls = `w-7 h-7 ${active ? "text-vivid-red" : "text-dark-blue"}`;
        if (id === "business") {
            return (
                <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
                </svg>
            );
        }
        if (id === "driver") {
            return (
                <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                </svg>
            );
        }
        if (id === "wft") {
            return (
                <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" />
                </svg>
            );
        }
        return (
            <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
            </svg>
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
                            <span>Registration Center</span>
                            <span className="text-xs bg-vivid-red/10 text-vivid-red font-semibold px-2.5 py-0.5 rounded-full border border-vivid-red/20">
                                WFT Onboarding
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Choose a registration workflow or manage existing trucking companies, drivers, and compliance documents.
                        </p>
                    </div>

                    <a
                        href={googleDrive.folder_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 bg-white border border-gray-200 px-3.5 py-2 rounded-2xl shadow-sm text-xs font-semibold text-slate-700 hover:border-vivid-red/40 hover:text-vivid-red transition self-start sm:self-auto"
                    >
                        <span
                            className={`w-2 h-2 rounded-full ${googleDrive.configured ? "bg-emerald-500" : "bg-amber-400"}`}
                        />
                        <span>Google Drive Media Folder</span>
                    </a>
                </div>
            }
        >
            <Head title="Registration - Wright Finder Trans" />

            <div className="space-y-6">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { label: "Registered Companies", value: stats.companies, accent: "text-dark-purple" },
                        { label: "Registered Drivers", value: stats.drivers, accent: "text-dark-blue" },
                        { label: "Active Vehicles", value: stats.vehicles, accent: "text-emerald-600" },
                        { label: "Pending Documents", value: stats.pending_documents, accent: "text-vivid-red" },
                    ].map((s) => (
                        <div key={s.label} className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                {s.label}
                            </p>
                            <p className={`text-2xl font-black mt-1 ${s.accent}`}>{s.value}</p>
                        </div>
                    ))}
                </div>

                {/* Choose Registration Type Card */}
                <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-5 mb-6 border-b border-gray-100">
                        <div>
                            <h3 className="text-lg font-extrabold text-slate-900">
                                Choose Registration Type
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Each selection opens its own dedicated workflow with only the fields relevant to that registration type.
                            </p>
                        </div>
                        <span className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-dark-blue text-white self-start sm:self-auto">
                            Step 1
                        </span>
                    </div>

                    <div className="space-y-3.5">
                        {REGISTRATION_OPTIONS.map((option) => {
                            const active = selectedType === option.id;
                            return (
                                <button
                                    key={option.id}
                                    type="button"
                                    onClick={() => setSelectedType(option.id)}
                                    className={`w-full text-left flex items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl border-2 transition-all ${
                                        active
                                            ? "border-vivid-red bg-red-50/40 shadow-md shadow-vivid-red/10"
                                            : "border-gray-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                                    }`}
                                >
                                    <div className="flex items-center gap-4 min-w-0">
                                        <div
                                            className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
                                                active
                                                    ? "bg-vivid-red/10 border-vivid-red/25"
                                                    : "bg-slate-100 border-slate-200"
                                            }`}
                                        >
                                            {renderOptionIcon(option.id, active)}
                                        </div>
                                        <div className="border-l border-gray-200 pl-4 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="text-base font-bold text-slate-900">
                                                    {option.title}
                                                </span>
                                                {option.badge && (
                                                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                                                        {option.badge}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                                {option.description}
                                            </p>
                                        </div>
                                    </div>

                                    <div
                                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                                            active
                                                ? "border-vivid-red bg-vivid-red"
                                                : "border-slate-300 bg-white"
                                        }`}
                                    >
                                        {active && (
                                            <span className="w-2.5 h-2.5 rounded-full bg-white" />
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <div className="mt-6 pt-5 border-t border-gray-100 flex justify-end">
                        <button
                            type="button"
                            onClick={handleContinue}
                            className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-sm font-bold shadow-md transition active:scale-95 border-b-2 border-vivid-red"
                        >
                            <span>Continue</span>
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Registered Directory (Companies & Drivers) */}
                <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 mb-5 border-b border-gray-100">
                        <div>
                            <h3 className="text-base font-bold text-slate-900">
                                Registered Profiles &amp; Document Review
                            </h3>
                            <p className="text-xs text-slate-500">
                                Click any company or driver to review documents, send upload links, add drivers, or manage vehicle assignments.
                            </p>
                        </div>

                        <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start sm:self-auto">
                            <button
                                type="button"
                                onClick={() => setDirectoryTab("companies")}
                                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                    directoryTab === "companies"
                                        ? "bg-white text-slate-900 shadow-sm"
                                        : "text-slate-500 hover:text-slate-800"
                                }`}
                            >
                                Companies ({companies.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setDirectoryTab("drivers")}
                                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                    directoryTab === "drivers"
                                        ? "bg-white text-slate-900 shadow-sm"
                                        : "text-slate-500 hover:text-slate-800"
                                }`}
                            >
                                Drivers ({drivers.length})
                            </button>
                        </div>
                    </div>

                    {directoryTab === "companies" ? (
                        companies.length === 0 ? (
                            <p className="text-center py-8 text-xs text-slate-400">
                                No trucking companies registered yet. Select “Register a Trucking Business” above to create one.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                            <th className="py-3 pr-4">Company ID</th>
                                            <th className="py-3 pr-4">Legal Name / Owner</th>
                                            <th className="py-3 pr-4">USDOT / MC</th>
                                            <th className="py-3 pr-4">Fleet</th>
                                            <th className="py-3 pr-4">Status</th>
                                            <th className="py-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {companies.map((c) => (
                                            <tr key={c.id} className="hover:bg-slate-50/70">
                                                <td className="py-3.5 pr-4 font-bold text-dark-purple whitespace-nowrap">
                                                    {c.company_uid}
                                                </td>
                                                <td className="py-3.5 pr-4">
                                                    <div className="font-bold text-slate-900">{c.legal_name}</div>
                                                    <div className="text-[11px] text-slate-500">{c.owner_full_name}</div>
                                                </td>
                                                <td className="py-3.5 pr-4 text-slate-700 whitespace-nowrap">
                                                    <div>USDOT: <span className="font-semibold">{c.usdot_number}</span></div>
                                                    {c.mc_number && <div className="text-[11px] text-slate-500">MC: {c.mc_number}</div>}
                                                </td>
                                                <td className="py-3.5 pr-4 text-slate-600 whitespace-nowrap">
                                                    {c.drivers_count} Drivers &bull; {c.vehicles_count} Vehicles
                                                </td>
                                                <td className="py-3.5 pr-4 whitespace-nowrap">
                                                    <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusBadge(c.registration_status)}`}>
                                                        {c.registration_status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 text-right whitespace-nowrap">
                                                    <Link
                                                        href={route("admin.companies.show", c.id)}
                                                        className="inline-flex items-center px-3 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-semibold transition"
                                                    >
                                                        Manage
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )
                    ) : drivers.length === 0 ? (
                        <p className="text-center py-8 text-xs text-slate-400">
                            No drivers registered yet. Select “Register as a Driver” above to add one.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                        <th className="py-3 pr-4">Driver ID</th>
                                        <th className="py-3 pr-4">Driver</th>
                                        <th className="py-3 pr-4">Company</th>
                                        <th className="py-3 pr-4">License</th>
                                        <th className="py-3 pr-4">Assigned Vehicle</th>
                                        <th className="py-3 pr-4">Status</th>
                                        <th className="py-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {drivers.map((d) => (
                                        <tr key={d.id} className="hover:bg-slate-50/70">
                                            <td className="py-3.5 pr-4 font-bold text-dark-blue whitespace-nowrap">
                                                {d.driver_uid}
                                            </td>
                                            <td className="py-3.5 pr-4">
                                                <div className="font-bold text-slate-900">{d.full_legal_name}</div>
                                                <div className="text-[11px] text-slate-500">{d.email}</div>
                                            </td>
                                            <td className="py-3.5 pr-4 text-slate-700">
                                                {d.company ? d.company.legal_name : (
                                                    <span className="text-amber-600 font-semibold">Unassigned (Connect Later)</span>
                                                )}
                                            </td>
                                            <td className="py-3.5 pr-4 whitespace-nowrap">
                                                <span className="font-semibold text-slate-800">{d.license_category}</span>
                                                {d.license_class && <span className="text-slate-500"> ({d.license_class})</span>}
                                            </td>
                                            <td className="py-3.5 pr-4 text-slate-600 whitespace-nowrap">
                                                {d.current_vehicle
                                                    ? `${d.current_vehicle.unit_number || d.current_vehicle.vehicle_uid} (${d.current_vehicle.vehicle_type})`
                                                    : "Not Assigned"}
                                            </td>
                                            <td className="py-3.5 pr-4 whitespace-nowrap">
                                                <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusBadge(d.registration_status)}`}>
                                                    {d.registration_status}
                                                </span>
                                            </td>
                                            <td className="py-3.5 text-right whitespace-nowrap">
                                                <Link
                                                    href={route("admin.drivers.show", d.id)}
                                                    className="inline-flex items-center px-3 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-semibold transition"
                                                >
                                                    Manage
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
