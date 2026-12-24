import VehicleFormCard, {
    emptyVehicle,
    VehicleDraft,
} from "@/Components/Registration/VehicleFormCard";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, useForm } from "@inertiajs/react";
import { useState } from "react";

interface Props {
    vehicles: any[];
    trailers: any[];
    companies: { id: number; company_uid: string; legal_name: string; is_wft_company: boolean }[];
    vehicleTypes: string[];
    truckOwnershipTypes: string[];
    trailerOwnershipTypes: string[];
    vehicleStatuses: string[];
    flashSuccess?: string | null;
}

function statusPill(status: string) {
    if (status === "Active") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (status === "Under Repair") return "bg-amber-50 text-amber-800 border-amber-200";
    return "bg-slate-100 text-slate-600 border-slate-200";
}

export default function VehiclesIndex({
    vehicles,
    trailers,
    companies,
    vehicleTypes,
    truckOwnershipTypes,
    trailerOwnershipTypes,
    vehicleStatuses,
    flashSuccess,
}: Props) {
    const [tab, setTab] = useState<"vehicles" | "trailers">("vehicles");
    const [showAddForm, setShowAddForm] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm<
        VehicleDraft & { company_id: string; ownership_scope: "customer_owned" | "wft_owned" }
    >({
        ...emptyVehicle(),
        company_id: "",
        ownership_scope: "customer_owned",
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route("admin.vehicles.store"), {
            onSuccess: () => {
                reset();
                setShowAddForm(false);
            },
        });
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
                            <span>Vehicles &amp; Trailers Fleet</span>
                            <span className="text-[11px] bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full">
                                {vehicles.length} Trucks &bull; {trailers.length} Trailers
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Manage WFT-owned and customer-owned vehicles, separate trailer records, and independent financial histories.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowAddForm((s) => !s)}
                        className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-sm transition self-start sm:self-auto"
                    >
                        {showAddForm ? "Close Form" : "+ Add Vehicle / Trailer"}
                    </button>
                </div>
            }
        >
            <Head title="Vehicles & Trailers - Wright Finder Trans" />

            <div className="max-w-7xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {showAddForm && (
                    <form onSubmit={submit} className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                                    Fleet Ownership Scope *
                                </label>
                                <select
                                    value={data.ownership_scope}
                                    onChange={(e) => setData("ownership_scope", e.target.value as any)}
                                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800"
                                >
                                    <option value="customer_owned">Customer-Owned Vehicle</option>
                                    <option value="wft_owned">WFT-Owned Vehicle (Full Expense &amp; Pay Tracking)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                                    Assigned Company (Optional for WFT-Owned)
                                </label>
                                <select
                                    value={data.company_id}
                                    onChange={(e) => setData("company_id", e.target.value)}
                                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800"
                                >
                                    <option value="">Auto-link WFT / Select Company...</option>
                                    {companies.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.legal_name} ({c.company_uid})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {Object.keys(errors).length > 0 && (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                                {Object.values(errors).join(" • ")}
                            </div>
                        )}

                        <VehicleFormCard
                            index={0}
                            vehicle={data}
                            vehicleTypes={vehicleTypes}
                            truckOwnershipTypes={truckOwnershipTypes}
                            trailerOwnershipTypes={trailerOwnershipTypes}
                            vehicleStatuses={vehicleStatuses}
                            canRemove={false}
                            onChange={(patch) => setData((prev) => ({ ...prev, ...patch }))}
                        />

                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setShowAddForm(false)}
                                className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={processing}
                                className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold border-b-[3px] border-vivid-red"
                            >
                                {processing ? "Saving..." : "Save Vehicle Record"}
                            </button>
                        </div>
                    </form>
                )}

                {/* Directory Tabs */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                        <div className="inline-flex rounded-xl bg-slate-100 p-1">
                            <button
                                type="button"
                                onClick={() => setTab("vehicles")}
                                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                    tab === "vehicles" ? "bg-white text-dark-blue shadow-sm" : "text-slate-500"
                                }`}
                            >
                                Trucks &amp; Vans ({vehicles.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab("trailers")}
                                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                                    tab === "trailers" ? "bg-white text-dark-blue shadow-sm" : "text-slate-500"
                                }`}
                            >
                                Separate Trailers ({trailers.length})
                            </button>
                        </div>
                    </div>

                    <div className="p-6 overflow-x-auto">
                        {tab === "vehicles" ? (
                            vehicles.length === 0 ? (
                                <p className="py-10 text-center text-xs text-slate-400">No vehicles registered yet.</p>
                            ) : (
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
                                            <th className="py-3 pr-4">Vehicle ID</th>
                                            <th className="py-3 pr-4">Vehicle Details</th>
                                            <th className="py-3 pr-4">Company &amp; Scope</th>
                                            <th className="py-3 pr-4">Ownership</th>
                                            <th className="py-3 pr-4">Trailers</th>
                                            <th className="py-3 pr-4">Status</th>
                                            <th className="py-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {vehicles.map((v) => (
                                            <tr key={v.id} className="hover:bg-slate-50/70">
                                                <td className="py-3.5 pr-4 font-extrabold text-dark-blue whitespace-nowrap">
                                                    {v.vehicle_uid}
                                                </td>
                                                <td className="py-3.5 pr-4">
                                                    <div className="font-bold text-slate-900">
                                                        {v.year} {v.make} {v.model} ({v.vehicle_type})
                                                    </div>
                                                    <div className="text-[11px] text-slate-500">
                                                        VIN: {v.vin} &bull; Plate: {v.license_plate} ({v.registration_state})
                                                    </div>
                                                </td>
                                                <td className="py-3.5 pr-4">
                                                    <div className="font-semibold text-slate-800">{v.company?.legal_name || "—"}</div>
                                                    <span className={`inline-flex mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${v.ownership_scope === "wft_owned" ? "bg-dark-blue/10 text-dark-blue" : "bg-slate-100 text-slate-600"}`}>
                                                        {v.ownership_scope === "wft_owned" ? "WFT-Owned" : "Customer-Owned"}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 pr-4">
                                                    <div className="font-bold text-slate-800">{v.ownership_type}</div>
                                                    {v.active_financial_record && (
                                                        <div className="text-[11px] text-slate-500">
                                                            ${v.active_financial_record.payment_amount} / {v.active_financial_record.payment_frequency}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-3.5 pr-4 text-slate-600">
                                                    {v.trailers?.length > 0 ? `${v.trailers.length} linked` : "—"}
                                                </td>
                                                <td className="py-3.5 pr-4 whitespace-nowrap">
                                                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusPill(v.status)}`}>
                                                        {v.status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 text-right whitespace-nowrap">
                                                    <Link
                                                        href={route("admin.vehicles.show", v.id)}
                                                        className="px-3.5 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold"
                                                    >
                                                        Manage
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )
                        ) : trailers.length === 0 ? (
                            <p className="py-10 text-center text-xs text-slate-400">No trailers registered yet.</p>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
                                        <th className="py-3 pr-4">Trailer ID</th>
                                        <th className="py-3 pr-4">Details</th>
                                        <th className="py-3 pr-4">Linked Truck</th>
                                        <th className="py-3 pr-4">Ownership / Provider</th>
                                        <th className="py-3 pr-4">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {trailers.map((t) => (
                                        <tr key={t.id} className="hover:bg-slate-50/70">
                                            <td className="py-3.5 pr-4 font-extrabold text-dark-purple whitespace-nowrap">
                                                {t.trailer_uid}
                                                {t.trailer_reference_id && (
                                                    <div className="text-[10px] text-slate-400">Ref: {t.trailer_reference_id}</div>
                                                )}
                                            </td>
                                            <td className="py-3.5 pr-4">
                                                <div className="font-bold text-slate-900">
                                                    {[t.year, t.make, t.model].filter(Boolean).join(" ") || "Trailer"}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {t.vin ? `VIN: ${t.vin} • ` : ""}Plate: {t.license_plate || "—"}
                                                </div>
                                            </td>
                                            <td className="py-3.5 pr-4">
                                                {t.vehicle ? (
                                                    <Link href={route("admin.vehicles.show", t.vehicle.id)} className="text-dark-blue font-bold underline">
                                                        {t.vehicle.vehicle_uid}
                                                    </Link>
                                                ) : (
                                                    "—"
                                                )}
                                            </td>
                                            <td className="py-3.5 pr-4">
                                                <div className="font-bold text-slate-800">{t.ownership_type}</div>
                                                {t.is_external_provider ? (
                                                    <div className="text-[11px] text-amber-800 font-semibold">
                                                        Provider: {t.provider_name} ({t.provider_trailer_id}) — Not a WFT Asset/Loan
                                                    </div>
                                                ) : t.active_financial_record ? (
                                                    <div className="text-[11px] text-slate-500">
                                                        {t.active_financial_record.lender_or_company}: ${t.active_financial_record.payment_amount} / {t.active_financial_record.payment_frequency}
                                                    </div>
                                                ) : null}
                                            </td>
                                            <td className="py-3.5 pr-4 whitespace-nowrap">
                                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusPill(t.status)}`}>
                                                    {t.status}
                                                </span>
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
