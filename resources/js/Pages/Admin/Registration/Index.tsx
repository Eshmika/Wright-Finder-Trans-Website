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
    subtitle: string;
    description: string;
    badge?: string;
    routeName: string;
}[] = [
    {
        id: "business",
        title: "Register a Trucking Business",
        subtitle: "Own USDOT / MC Authority",
        description:
            "Create one unique company profile with USDOT/MC documents and add vehicles or multiple drivers anytime.",
        routeName: "admin.registration.business.create",
    },
    {
        id: "driver",
        title: "Register as a Driver",
        subtitle: "CDL & Non-CDL Profiles",
        description:
            "Join an existing registered company or save a permanent driver profile to connect to a company later.",
        routeName: "admin.registration.driver.create",
    },
    {
        id: "wft",
        title: "Register with WFT",
        subtitle: "Under WFT Carrier Authority",
        description:
            "For truck owners operating under WFT’s carrier authority or registering a WFT fleet vehicle.",
        badge: "Next Phase",
        routeName: "admin.registration.wft.create",
    },
    {
        id: "dispatcher",
        title: "Register as a Dispatcher",
        subtitle: "Fleet & Load Coordination",
        description:
            "For dispatchers managing assigned vehicles, load scheduling, and daily dispatch operations.",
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

    const selectedOption = REGISTRATION_OPTIONS.find(
        (o) => o.id === selectedType,
    )!;

    const handleContinue = () => {
        router.visit(route(selectedOption.routeName));
    };

    const renderOptionIcon = (id: RegistrationOptionId, active: boolean) => {
        const cls = `w-6 h-6 transition-colors ${active ? "text-white" : "text-dark-blue"}`;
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
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
                            <span>Registration Center</span>
                            <span className="text-[11px] bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full border border-dark-blue/15">
                                WFT Onboarding
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Start a new onboarding workflow or manage registered trucking businesses, drivers, and compliance documents.
                        </p>
                    </div>

                    <a
                        href={googleDrive.folder_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 bg-white border border-slate-200 px-4 py-2 rounded-xl shadow-sm text-xs font-bold text-slate-700 hover:border-vivid-red/40 hover:text-vivid-red transition self-start sm:self-auto"
                    >
                        <span
                            className={`w-2 h-2 rounded-full ${googleDrive.configured ? "bg-emerald-500" : "bg-amber-400"}`}
                        />
                        <span>Google Drive Folder</span>
                        <svg className="w-3.5 h-3.5 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                        </svg>
                    </a>
                </div>
            }
        >
            <Head title="Registration - Wright Finder Trans" />

            <div className="max-w-7xl mx-auto space-y-6">
                {/* KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        {
                            label: "Registered Companies",
                            value: stats.companies,
                            bg: "bg-dark-purple/10",
                            text: "text-dark-purple",
                            icon: "M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18",
                        },
                        {
                            label: "Registered Drivers",
                            value: stats.drivers,
                            bg: "bg-dark-blue/10",
                            text: "text-dark-blue",
                            icon: "M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0",
                        },
                        {
                            label: "Active Vehicles",
                            value: stats.vehicles,
                            bg: "bg-emerald-50",
                            text: "text-emerald-600",
                            icon: "M8.25 18.75a1.5 1.5 0 01-3 0m12 0a1.5 1.5 0 01-3 0M3 13.5h18",
                        },
                        {
                            label: "Pending Documents",
                            value: stats.pending_documents,
                            bg: "bg-rose-50",
                            text: "text-vivid-red",
                            icon: "M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z",
                        },
                    ].map((item) => (
                        <div
                            key={item.label}
                            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm flex items-center justify-between gap-4"
                        >
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    {item.label}
                                </p>
                                <p className={`text-3xl font-black mt-1 ${item.text}`}>
                                    {item.value}
                                </p>
                            </div>
                            <div className={`w-12 h-12 rounded-2xl ${item.bg} ${item.text} flex items-center justify-center shrink-0`}>
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                                </svg>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Choose Registration Type Panel */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    {/* Navy Top Banner */}
                    <div className="bg-dark-blue px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-white leading-tight">
                                    Choose Registration Type
                                </h3>
                                <p className="text-[11px] text-white/75">
                                    Select one option below to launch its dedicated registration workflow.
                                </p>
                            </div>
                        </div>
                        <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-vivid-red text-white text-[11px] font-bold uppercase tracking-wider">
                            Step 1
                        </span>
                    </div>

                    {/* 2x2 Aligned Option Grid */}
                    <div className="p-6 sm:p-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {REGISTRATION_OPTIONS.map((option) => {
                                const active = selectedType === option.id;
                                return (
                                    <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => setSelectedType(option.id)}
                                        className={`group relative h-full flex flex-col justify-between text-left p-5 rounded-2xl border-2 transition-all duration-200 ${
                                            active
                                                ? "border-vivid-red bg-gradient-to-br from-rose-50/60 to-white shadow-md shadow-vivid-red/10"
                                                : "border-slate-200 bg-white hover:border-dark-blue/40 hover:bg-slate-50/50"
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="flex items-center gap-3.5">
                                                <div
                                                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                                                        active
                                                            ? "bg-vivid-red shadow-md shadow-vivid-red/25"
                                                            : "bg-slate-100 group-hover:bg-dark-blue/10"
                                                    }`}
                                                >
                                                    {renderOptionIcon(option.id, active)}
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="text-sm font-extrabold text-slate-900">
                                                            {option.title}
                                                        </span>
                                                        {option.badge && (
                                                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                                                                {option.badge}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-[11px] font-semibold text-dark-blue/80 mt-0.5">
                                                        {option.subtitle}
                                                    </div>
                                                </div>
                                            </div>

                                            <div
                                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-1 transition ${
                                                    active
                                                        ? "border-vivid-red bg-vivid-red"
                                                        : "border-slate-300 bg-white"
                                                }`}
                                            >
                                                {active && (
                                                    <span className="w-2 h-2 rounded-full bg-white" />
                                                )}
                                            </div>
                                        </div>

                                        <p className="text-xs text-slate-500 mt-4 leading-relaxed">
                                            {option.description}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Footer Action Bar */}
                        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="text-xs text-slate-500">
                                Selected workflow:{" "}
                                <span className="font-bold text-slate-900">
                                    {selectedOption.title}
                                </span>
                            </div>

                            <button
                                type="button"
                                onClick={handleContinue}
                                className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-sm font-bold shadow-md transition active:scale-[0.98] border-b-[3px] border-vivid-red"
                            >
                                <span>Continue</span>
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Registered Profiles Directory */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <h3 className="text-base font-extrabold text-slate-900">
                                Registered Profiles &amp; Document Review
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Open any company or driver profile to review documents, send upload links, or assign vehicles.
                            </p>
                        </div>

                        <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start sm:self-auto">
                            <button
                                type="button"
                                onClick={() => setDirectoryTab("companies")}
                                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                    directoryTab === "companies"
                                        ? "bg-white text-dark-blue shadow-sm"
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
                                        ? "bg-white text-dark-blue shadow-sm"
                                        : "text-slate-500 hover:text-slate-800"
                                }`}
                            >
                                Drivers ({drivers.length})
                            </button>
                        </div>
                    </div>

                    <div className="p-6">
                        {directoryTab === "companies" ? (
                            companies.length === 0 ? (
                                <div className="py-10 text-center">
                                    <p className="text-sm font-bold text-slate-600">No trucking companies registered yet</p>
                                    <p className="text-xs text-slate-400 mt-1">
                                        Select “Register a Trucking Business” above and click Continue to create your first company profile.
                                    </p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                                <th className="py-3 pr-4">Company ID</th>
                                                <th className="py-3 pr-4">Company &amp; Owner</th>
                                                <th className="py-3 pr-4">USDOT / MC</th>
                                                <th className="py-3 pr-4">Connected</th>
                                                <th className="py-3 pr-4">Status</th>
                                                <th className="py-3 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {companies.map((c) => (
                                                <tr key={c.id} className="hover:bg-slate-50/70 transition">
                                                    <td className="py-3.5 pr-4 font-extrabold text-dark-purple whitespace-nowrap">
                                                        {c.company_uid}
                                                    </td>
                                                    <td className="py-3.5 pr-4">
                                                        <div className="font-bold text-slate-900">{c.legal_name}</div>
                                                        <div className="text-[11px] text-slate-500">{c.owner_full_name}</div>
                                                    </td>
                                                    <td className="py-3.5 pr-4 whitespace-nowrap text-slate-700">
                                                        <div className="font-semibold">USDOT #{c.usdot_number}</div>
                                                        {c.mc_number && (
                                                            <div className="text-[11px] text-slate-400">MC #{c.mc_number}</div>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 pr-4 whitespace-nowrap text-slate-600">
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
                                                            className="inline-flex items-center px-3.5 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition"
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
                            <div className="py-10 text-center">
                                <p className="text-sm font-bold text-slate-600">No drivers registered yet</p>
                                <p className="text-xs text-slate-400 mt-1">
                                    Select “Register as a Driver” above and click Continue to register a driver profile.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                            <th className="py-3 pr-4">Driver ID</th>
                                            <th className="py-3 pr-4">Driver</th>
                                            <th className="py-3 pr-4">Company</th>
                                            <th className="py-3 pr-4">License</th>
                                            <th className="py-3 pr-4">Vehicle</th>
                                            <th className="py-3 pr-4">Status</th>
                                            <th className="py-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {drivers.map((d) => (
                                            <tr key={d.id} className="hover:bg-slate-50/70 transition">
                                                <td className="py-3.5 pr-4 font-extrabold text-dark-blue whitespace-nowrap">
                                                    {d.driver_uid}
                                                </td>
                                                <td className="py-3.5 pr-4">
                                                    <div className="font-bold text-slate-900">{d.full_legal_name}</div>
                                                    <div className="text-[11px] text-slate-500">{d.email}</div>
                                                </td>
                                                <td className="py-3.5 pr-4 text-slate-700">
                                                    {d.company ? d.company.legal_name : (
                                                        <span className="text-amber-600 font-semibold">Connect Later</span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 pr-4 whitespace-nowrap">
                                                    <span className="font-bold text-slate-800">{d.license_category}</span>
                                                    {d.license_class && <span className="text-slate-500"> ({d.license_class})</span>}
                                                </td>
                                                <td className="py-3.5 pr-4 text-slate-600 whitespace-nowrap">
                                                    {d.current_vehicle
                                                        ? `${d.current_vehicle.unit_number || d.current_vehicle.vehicle_uid} (${d.current_vehicle.vehicle_type})`
                                                        : "Unassigned"}
                                                </td>
                                                <td className="py-3.5 pr-4 whitespace-nowrap">
                                                    <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusBadge(d.registration_status)}`}>
                                                        {d.registration_status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 text-right whitespace-nowrap">
                                                    <Link
                                                        href={route("admin.drivers.show", d.id)}
                                                        className="inline-flex items-center px-3.5 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition"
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
            </div>
        </AuthenticatedLayout>
    );
}
