import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router } from "@inertiajs/react";
import { useMemo, useState } from "react";

interface Props {
    drivers: any[];
    companies: { id: number; company_uid: string; legal_name: string }[];
    profileStatuses: string[];
    availabilityStatuses: string[];
    paymentMethods: Record<string, string>;
    stats: {
        total: number;
        active: number;
        available: number;
        on_load: number;
        archived: number;
    };
    flashSuccess?: string | null;
}

function statusPill(status: string) {
    const map: Record<string, string> = {
        Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Available: "bg-emerald-50 text-emerald-700 border-emerald-200",
        "On Load": "bg-blue-50 text-dark-blue border-blue-200",
        "Off Duty": "bg-slate-100 text-slate-600 border-slate-200",
        "On Leave": "bg-amber-50 text-amber-800 border-amber-200",
        Unavailable: "bg-rose-50 text-vivid-red border-rose-200",
        "Pending Review": "bg-amber-50 text-amber-800 border-amber-200",
        "Pending Documents": "bg-rose-50 text-vivid-red border-rose-200",
        Suspended: "bg-red-100 text-red-800 border-red-300",
        Archived: "bg-slate-200 text-slate-700 border-slate-300",
        Inactive: "bg-slate-100 text-slate-500 border-slate-200",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

export default function DriversIndex({
    drivers,
    companies,
    profileStatuses,
    availabilityStatuses,
    stats,
    flashSuccess,
}: Props) {
    const [search, setSearch] = useState("");
    const [companyFilter, setCompanyFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [availabilityFilter, setAvailabilityFilter] = useState("");
    const [showArchived, setShowArchived] = useState(false);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return drivers.filter((d) => {
            const isArchived = Boolean(d.archived_at) || d.status === "Archived";
            if (!showArchived && isArchived) return false;
            if (showArchived && !isArchived) return false;
            if (companyFilter && String(d.company_id) !== companyFilter) return false;
            if (statusFilter && d.status !== statusFilter) return false;
            if (availabilityFilter && d.availability_status !== availabilityFilter) return false;
            if (!q) return true;
            return (
                d.full_legal_name.toLowerCase().includes(q) ||
                d.driver_uid.toLowerCase().includes(q) ||
                d.email.toLowerCase().includes(q) ||
                (d.company?.legal_name || "").toLowerCase().includes(q)
            );
        });
    }, [drivers, search, companyFilter, statusFilter, availabilityFilter, showArchived]);

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
                            <span>Driver Management</span>
                            <span className="text-[11px] bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full">
                                {stats.total} Active Roster
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Search, filter, manage driver profiles, availability, portal logins, documents, vehicle assignments, and settlements.
                        </p>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                        <Link
                            href={route("admin.invoices.index")}
                            className="px-4 py-2 rounded-xl border border-dark-blue/30 bg-white text-dark-blue hover:bg-blue-50 text-xs font-bold transition"
                        >
                            Invoices &amp; Settlements
                        </Link>
                        <Link
                            href={route("admin.registration.driver.create")}
                            className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-sm transition"
                        >
                            + Add Driver
                        </Link>
                    </div>
                </div>
            }
        >
            <Head title="Driver Management - Wright Finder Trans" />

            <div className="max-w-7xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {/* KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    {[
                        { label: "Total Drivers", value: stats.total, color: "text-dark-blue" },
                        { label: "Active", value: stats.active, color: "text-emerald-600" },
                        { label: "Available Now", value: stats.available, color: "text-emerald-700" },
                        { label: "On Load", value: stats.on_load, color: "text-dark-purple" },
                        { label: "Archived", value: stats.archived, color: "text-slate-500" },
                    ].map((k) => (
                        <div key={k.label} className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k.label}</div>
                            <div className={`text-2xl font-black mt-1 ${k.color}`}>{k.value}</div>
                        </div>
                    ))}
                </div>

                {/* Filters + Table */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                        <h3 className="text-sm font-bold text-white">
                            {showArchived ? `Archived Drivers (${stats.archived})` : "All Drivers Directory"}
                        </h3>
                        <button
                            type="button"
                            onClick={() => setShowArchived((v) => !v)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                                showArchived
                                    ? "bg-vivid-red text-white"
                                    : "bg-white/15 hover:bg-white/25 text-white"
                            }`}
                        >
                            {showArchived ? "Back to Active Drivers" : `View Archived (${stats.archived})`}
                        </button>
                    </div>

                    <div className="p-5 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by Name, Driver ID, Email..."
                            className="h-10 rounded-xl border border-slate-300 bg-white px-3.5 text-xs text-slate-800 focus:border-dark-blue focus:outline-none"
                        />
                        <select
                            value={companyFilter}
                            onChange={(e) => setCompanyFilter(e.target.value)}
                            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800"
                        >
                            <option value="">All Companies</option>
                            {companies.map((c) => (
                                <option key={c.id} value={c.id}>{c.legal_name}</option>
                            ))}
                        </select>
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800"
                        >
                            <option value="">All Statuses</option>
                            {profileStatuses.map((s) => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                        </select>
                        <select
                            value={availabilityFilter}
                            onChange={(e) => setAvailabilityFilter(e.target.value)}
                            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800"
                        >
                            <option value="">All Availability</option>
                            {availabilityStatuses.map((a) => (
                                <option key={a} value={a}>{a}</option>
                            ))}
                        </select>
                    </div>

                    <div className="p-5 overflow-x-auto">
                        {filtered.length === 0 ? (
                            <div className="py-12 text-center text-xs text-slate-400">
                                No drivers match your current filter.
                            </div>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
                                        <th className="py-3 pr-4">Driver ID</th>
                                        <th className="py-3 pr-4">Driver Name &amp; Contact</th>
                                        <th className="py-3 pr-4">Company</th>
                                        <th className="py-3 pr-4">Vehicle</th>
                                        <th className="py-3 pr-4">Availability</th>
                                        <th className="py-3 pr-4">Status</th>
                                        <th className="py-3 pr-4">Portal</th>
                                        <th className="py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filtered.map((d) => (
                                        <tr key={d.id} className="hover:bg-slate-50/70 transition">
                                            <td className="py-3.5 pr-4 font-extrabold text-dark-blue whitespace-nowrap">
                                                {d.driver_uid}
                                            </td>
                                            <td className="py-3.5 pr-4">
                                                <div className="font-bold text-slate-900">{d.full_legal_name}</div>
                                                <div className="text-[11px] text-slate-500">{d.email} &bull; {d.phone}</div>
                                            </td>
                                            <td className="py-3.5 pr-4 text-slate-700">
                                                {d.company?.legal_name || <span className="text-amber-600 font-semibold">Unlinked</span>}
                                            </td>
                                            <td className="py-3.5 pr-4 text-slate-600 whitespace-nowrap">
                                                {d.current_vehicle
                                                    ? `${d.current_vehicle.unit_number || d.current_vehicle.vehicle_uid} (${d.current_vehicle.vehicle_type})`
                                                    : "Unassigned"}
                                            </td>
                                            <td className="py-3.5 pr-4 whitespace-nowrap">
                                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusPill(d.availability_status || "Available")}`}>
                                                    {d.availability_status || "Available"}
                                                </span>
                                            </td>
                                            <td className="py-3.5 pr-4 whitespace-nowrap">
                                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusPill(d.status)}`}>
                                                    {d.status}
                                                </span>
                                            </td>
                                            <td className="py-3.5 pr-4 whitespace-nowrap">
                                                {d.portal_account ? (
                                                    <div className="flex items-center gap-1">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${d.portal_account.is_suspended ? "bg-rose-50 text-vivid-red" : "bg-emerald-50 text-emerald-700"}`}>
                                                            {d.portal_account.is_suspended ? "Suspended" : `@${d.portal_account.username}`}
                                                        </span>
                                                        {d.portal_account.must_change_password && !d.portal_account.is_suspended && (
                                                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                                Temp Pwd
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400">No Login</span>
                                                )}
                                            </td>
                                            <td className="py-3.5 text-right whitespace-nowrap space-x-2">
                                                {showArchived && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            router.patch(route("admin.drivers.status", d.id), { action: "restore" })
                                                        }
                                                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                                                    >
                                                        Restore
                                                    </button>
                                                )}
                                                <Link
                                                    href={route("admin.drivers.show", d.id)}
                                                    className="px-3.5 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold"
                                                >
                                                    Full Profile
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
