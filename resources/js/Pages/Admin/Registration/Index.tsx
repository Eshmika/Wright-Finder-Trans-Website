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
    trailers_count?: number;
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

interface VehicleSummary {
    id: number;
    vehicle_uid: string;
    unit_number?: string | null;
    vehicle_type: string;
    year: number;
    make: string;
    model: string;
    ownership_type: string;
    ownership_scope: string;
    status: string;
    company?: { id: number; legal_name: string } | null;
    trailers?: any[];
}

interface DispatcherSummary {
    id: number;
    dispatcher_uid: string;
    full_legal_name: string;
    email: string;
    management_level: string;
    registration_status: string;
    active_assignments_count: number;
}

interface DraftItem {
    id: number;
    draft_uid: string;
    registration_type: string;
    title: string;
    current_step: number;
    updated_at: string;
}

interface Props {
    companies: CompanySummary[];
    drivers: DriverSummary[];
    vehicles: VehicleSummary[];
    dispatchers: DispatcherSummary[];
    drafts: DraftItem[];
    stats: {
        companies: number;
        drivers: number;
        vehicles: number;
        trailers: number;
        dispatchers: number;
        pending_reviews: number;
        pending_documents: number;
    };
    googleDrive: {
        configured: boolean;
        folder_url: string;
    };
    flashSuccess?: string | null;
}

type RegistrationOptionId = "business" | "driver" | "wft" | "dispatcher";

const REGISTRATION_OPTIONS: {
    id: RegistrationOptionId;
    title: string;
    subtitle: string;
    description: string;
    routeName: string;
}[] = [
    {
        id: "business",
        title: "Register a Trucking Business",
        subtitle: "Own USDOT / MC Authority",
        description:
            "Full 6-step onboarding: Business Info, Documents, Vehicle & Trailer Registration, Initial Drivers, Payment Options, and Review.",
        routeName: "admin.registration.business.create",
    },
    {
        id: "driver",
        title: "Register as a Driver",
        subtitle: "CDL & Non-CDL Profiles",
        description:
            "Join an existing registered company or save a permanent driver profile with CDL checks, documents, and payment setup.",
        routeName: "admin.registration.driver.create",
    },
    {
        id: "wft",
        title: "Register with WFT",
        subtitle: "Under WFT Carrier Authority / Fleet",
        description:
            "Operate your own truck under WFT's carrier authority, or register a WFT-owned vehicle (with or without a driver).",
        routeName: "admin.registration.wft.create",
    },
    {
        id: "dispatcher",
        title: "Register as a Dispatcher",
        subtitle: "Fleet & Load Coordination",
        description:
            "Create a unique dispatcher profile with separate payment agreement, vehicle/driver assignments, and Admin-controlled permissions.",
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

function draftResumeHref(d: DraftItem): string {
    const map: Record<string, string> = {
        trucking_business: route("admin.registration.business.create"),
        driver: route("admin.registration.driver.create"),
        wft: route("admin.registration.wft.create"),
        dispatcher: route("admin.registration.dispatcher.create"),
    };
    return `${map[d.registration_type] || route("admin.registration.index")}?draft=${d.id}`;
}

export default function RegistrationIndex({
    companies,
    drivers,
    vehicles,
    dispatchers,
    drafts,
    stats,
    googleDrive,
    flashSuccess,
}: Props) {
    const [selectedType, setSelectedType] =
        useState<RegistrationOptionId>("business");
    const [directoryTab, setDirectoryTab] = useState<
        "companies" | "drivers" | "vehicles" | "dispatchers"
    >("companies");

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
                            Start a new onboarding workflow, resume saved drafts, or review pending submissions.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        <Link
                            href={route("admin.registration.reviews.index")}
                            className="inline-flex items-center gap-2 bg-dark-blue hover:bg-dark-purple text-white px-4 py-2 rounded-xl shadow-sm text-xs font-bold transition"
                        >
                            <span>Admin Review Queue</span>
                            {stats.pending_reviews > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-vivid-red text-white text-[10px] font-black">
                                    {stats.pending_reviews}
                                </span>
                            )}
                        </Link>
                        <a
                            href={googleDrive.folder_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 bg-white border border-slate-200 px-4 py-2 rounded-xl shadow-sm text-xs font-bold text-slate-700 hover:border-vivid-red/40 hover:text-vivid-red transition"
                        >
                            <span
                                className={`w-2 h-2 rounded-full ${googleDrive.configured ? "bg-emerald-500" : "bg-amber-400"}`}
                            />
                            <span>Google Drive</span>
                        </a>
                    </div>
                </div>
            }
        >
            <Head title="Registration - Wright Finder Trans" />

            <div className="max-w-7xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    {[
                        { label: "Companies", value: stats.companies, text: "text-dark-purple" },
                        { label: "Drivers", value: stats.drivers, text: "text-dark-blue" },
                        { label: "Vehicles / Trailers", value: `${stats.vehicles} / ${stats.trailers}`, text: "text-emerald-600" },
                        { label: "Dispatchers", value: stats.dispatchers, text: "text-purple" },
                        { label: "Pending Review", value: stats.pending_reviews, text: "text-vivid-red" },
                    ].map((item) => (
                        <div
                            key={item.label}
                            className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm"
                        >
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {item.label}
                            </p>
                            <p className={`text-2xl font-black mt-1 ${item.text}`}>
                                {item.value}
                            </p>
                        </div>
                    ))}
                </div>

                {/* Saved Drafts (Save for Later) */}
                {drafts.length > 0 && (
                    <div className="bg-white border border-amber-200 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-amber-50 px-6 py-3.5 border-b border-amber-200 flex items-center justify-between">
                            <div>
                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                                    Saved Drafts — Continue Where You Left Off ({drafts.length})
                                </h3>
                            </div>
                        </div>
                        <div className="p-4 divide-y divide-slate-100">
                            {drafts.map((d) => (
                                <div key={d.id} className="py-2.5 px-2 flex flex-wrap items-center justify-between gap-3 text-xs">
                                    <div>
                                        <span className="font-extrabold text-dark-purple mr-2">{d.draft_uid}</span>
                                        <strong className="text-slate-900">{d.title}</strong>
                                        <span className="text-slate-500 ml-2">
                                            ({d.registration_type.replace(/_/g, " ")} &bull; Step {d.current_step})
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Link
                                            href={draftResumeHref(d)}
                                            className="px-3.5 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white font-bold"
                                        >
                                            Resume Draft &rarr;
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => router.delete(route("admin.registration.drafts.delete", d.id))}
                                            className="px-3 py-1.5 rounded-lg border border-rose-200 text-vivid-red hover:bg-rose-50 font-bold"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Choose Registration Type Panel */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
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
                                                    <span className="text-sm font-extrabold text-slate-900">
                                                        {option.title}
                                                    </span>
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
                                                {active && <span className="w-2 h-2 rounded-full bg-white" />}
                                            </div>
                                        </div>

                                        <p className="text-xs text-slate-500 mt-4 leading-relaxed">
                                            {option.description}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>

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
                    <div className="px-6 py-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div>
                            <h3 className="text-base font-extrabold text-slate-900">
                                Registered Profiles Directory
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Open any company, driver, vehicle, or dispatcher profile without restarting registration.
                            </p>
                        </div>

                        <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 self-start">
                            {[
                                { id: "companies" as const, label: `Companies (${companies.length})` },
                                { id: "drivers" as const, label: `Drivers (${drivers.length})` },
                                { id: "vehicles" as const, label: `Vehicles (${vehicles.length})` },
                                { id: "dispatchers" as const, label: `Dispatchers (${dispatchers.length})` },
                            ].map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setDirectoryTab(t.id)}
                                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                                        directoryTab === t.id
                                            ? "bg-white text-dark-blue shadow-sm"
                                            : "text-slate-500 hover:text-slate-800"
                                    }`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="p-6 overflow-x-auto">
                        {directoryTab === "companies" && (
                            companies.length === 0 ? (
                                <p className="py-10 text-center text-xs text-slate-400">No trucking companies registered yet.</p>
                            ) : (
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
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
                                            <tr key={c.id} className="hover:bg-slate-50/70">
                                                <td className="py-3.5 pr-4 font-extrabold text-dark-purple whitespace-nowrap">{c.company_uid}</td>
                                                <td className="py-3.5 pr-4">
                                                    <div className="font-bold text-slate-900">{c.legal_name}</div>
                                                    <div className="text-[11px] text-slate-500">{c.owner_full_name}</div>
                                                </td>
                                                <td className="py-3.5 pr-4 text-slate-700 whitespace-nowrap">
                                                    <div className="font-semibold">USDOT #{c.usdot_number}</div>
                                                    {c.mc_number && <div className="text-[11px] text-slate-400">MC #{c.mc_number}</div>}
                                                </td>
                                                <td className="py-3.5 pr-4 text-slate-600 whitespace-nowrap">
                                                    {c.drivers_count} Drivers &bull; {c.vehicles_count} Vehicles{c.trailers_count ? ` • ${c.trailers_count} Trailers` : ""}
                                                </td>
                                                <td className="py-3.5 pr-4 whitespace-nowrap">
                                                    <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusBadge(c.registration_status)}`}>
                                                        {c.registration_status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 text-right whitespace-nowrap">
                                                    <Link href={route("admin.companies.show", c.id)} className="px-3.5 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold">
                                                        Manage
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )
                        )}

                        {directoryTab === "drivers" && (
                            drivers.length === 0 ? (
                                <p className="py-10 text-center text-xs text-slate-400">No drivers registered yet.</p>
                            ) : (
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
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
                                            <tr key={d.id} className="hover:bg-slate-50/70">
                                                <td className="py-3.5 pr-4 font-extrabold text-dark-blue whitespace-nowrap">{d.driver_uid}</td>
                                                <td className="py-3.5 pr-4">
                                                    <div className="font-bold text-slate-900">{d.full_legal_name}</div>
                                                    <div className="text-[11px] text-slate-500">{d.email}</div>
                                                </td>
                                                <td className="py-3.5 pr-4 text-slate-700">{d.company?.legal_name || <span className="text-amber-600 font-semibold">Connect Later</span>}</td>
                                                <td className="py-3.5 pr-4 whitespace-nowrap font-bold text-slate-800">{d.license_category} ({d.license_class})</td>
                                                <td className="py-3.5 pr-4 text-slate-600 whitespace-nowrap">{d.current_vehicle ? `${d.current_vehicle.vehicle_uid} (${d.current_vehicle.vehicle_type})` : "Unassigned"}</td>
                                                <td className="py-3.5 pr-4 whitespace-nowrap">
                                                    <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusBadge(d.registration_status)}`}>
                                                        {d.registration_status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 text-right whitespace-nowrap">
                                                    <Link href={route("admin.drivers.show", d.id)} className="px-3.5 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold">
                                                        Manage
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )
                        )}

                        {directoryTab === "vehicles" && (
                            vehicles.length === 0 ? (
                                <p className="py-10 text-center text-xs text-slate-400">No vehicles registered yet.</p>
                            ) : (
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
                                            <th className="py-3 pr-4">Vehicle ID</th>
                                            <th className="py-3 pr-4">Vehicle</th>
                                            <th className="py-3 pr-4">Company</th>
                                            <th className="py-3 pr-4">Ownership</th>
                                            <th className="py-3 pr-4">Status</th>
                                            <th className="py-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {vehicles.map((v) => (
                                            <tr key={v.id} className="hover:bg-slate-50/70">
                                                <td className="py-3.5 pr-4 font-extrabold text-dark-blue whitespace-nowrap">{v.vehicle_uid}</td>
                                                <td className="py-3.5 pr-4 font-bold text-slate-900">{v.year} {v.make} {v.model} ({v.vehicle_type})</td>
                                                <td className="py-3.5 pr-4 text-slate-700">{v.company?.legal_name || "—"}</td>
                                                <td className="py-3.5 pr-4 text-slate-600">{v.ownership_type} ({v.ownership_scope === "wft_owned" ? "WFT" : "Customer"})</td>
                                                <td className="py-3.5 pr-4"><span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(v.status)}`}>{v.status}</span></td>
                                                <td className="py-3.5 text-right whitespace-nowrap">
                                                    <Link href={route("admin.vehicles.show", v.id)} className="px-3.5 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold">
                                                        Manage
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )
                        )}

                        {directoryTab === "dispatchers" && (
                            dispatchers.length === 0 ? (
                                <p className="py-10 text-center text-xs text-slate-400">No dispatchers registered yet.</p>
                            ) : (
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
                                            <th className="py-3 pr-4">Dispatcher ID</th>
                                            <th className="py-3 pr-4">Name &amp; Email</th>
                                            <th className="py-3 pr-4">Level</th>
                                            <th className="py-3 pr-4">Active Assignments</th>
                                            <th className="py-3 pr-4">Status</th>
                                            <th className="py-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {dispatchers.map((d) => (
                                            <tr key={d.id} className="hover:bg-slate-50/70">
                                                <td className="py-3.5 pr-4 font-extrabold text-dark-purple whitespace-nowrap">{d.dispatcher_uid}</td>
                                                <td className="py-3.5 pr-4">
                                                    <div className="font-bold text-slate-900">{d.full_legal_name}</div>
                                                    <div className="text-[11px] text-slate-500">{d.email}</div>
                                                </td>
                                                <td className="py-3.5 pr-4 text-slate-700 capitalize">{d.management_level.replace(/_/g, " ")}</td>
                                                <td className="py-3.5 pr-4 text-slate-600">{d.active_assignments_count} active</td>
                                                <td className="py-3.5 pr-4"><span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(d.registration_status)}`}>{d.registration_status}</span></td>
                                                <td className="py-3.5 text-right whitespace-nowrap">
                                                    <Link href={route("admin.dispatchers.show", d.id)} className="px-3.5 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold">
                                                        Manage
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )
                        )}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
