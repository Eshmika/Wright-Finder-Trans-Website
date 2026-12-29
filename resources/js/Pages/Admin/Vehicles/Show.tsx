import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";

interface Props {
    vehicle: any;
    truckOwnershipTypes: string[];
    trailerOwnershipTypes: string[];
    vehicleStatuses: string[];
    flashSuccess?: string | null;
}

const INPUT_BASE =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-dark-blue focus:outline-none";

export default function VehicleShow({
    vehicle,
    trailerOwnershipTypes,
    vehicleStatuses,
    flashSuccess,
}: Props) {
    const [showFinForm, setShowFinForm] = useState(false);
    const [showTrailerForm, setShowTrailerForm] = useState(false);

    const supportsTrailer =
        vehicle.vehicle_type === "Semi Truck" ||
        vehicle.vehicle_type === "Box Truck";

    const finForm = useForm({
        ownership_type: "Financed",
        lender_or_company: "",
        payment_amount: "",
        payment_frequency: "Monthly",
        start_date: "",
        end_date: "",
        payment_due_date: "",
        wft_managed: false,
        notes: "",
    });

    const trailerForm = useForm({
        trailer_reference_id: "",
        year: String(new Date().getFullYear()),
        make: "",
        model: "",
        vin: "",
        license_plate: "",
        registration_state: "GA",
        ownership_type: "Owned (Paid Off)",
        status: "Active",
        provider_name: "",
        provider_trailer_id: "",
        pickup_date: "",
        return_date: "",
        provider_reference_number: "",
        pickup_return_notes: "",
        wft_manages_payment: false,
        financial: {
            lender_or_company: "",
            payment_amount: "",
            payment_frequency: "Monthly",
            start_date: "",
            end_date: "",
            payment_due_date: "",
        },
    });

    const changeStatus = (newStatus: string) => {
        router.patch(route("admin.vehicles.status", vehicle.id), {
            status: newStatus,
        });
    };

    const isExternalTrailer =
        trailerForm.data.ownership_type === "Provided by Another Company";
    const needsTrailerFin = ["Financed", "Leased", "Rented"].includes(
        trailerForm.data.ownership_type,
    );

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2 flex-wrap">
                            <span>
                                {vehicle.year} {vehicle.make} {vehicle.model}
                            </span>
                            <span className="text-xs bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full">
                                {vehicle.vehicle_uid}
                            </span>
                            <span className="text-xs bg-slate-100 text-slate-700 font-bold px-2.5 py-0.5 rounded-full">
                                {vehicle.ownership_scope === "wft_owned"
                                    ? "WFT-Owned Vehicle"
                                    : "Customer-Owned Vehicle"}
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {vehicle.vehicle_type} &bull; VIN: {vehicle.vin}{" "}
                            &bull; Plate: {vehicle.license_plate} (
                            {vehicle.registration_state})
                        </p>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                        <select
                            value={vehicle.status}
                            onChange={(e) => changeStatus(e.target.value)}
                            className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800"
                        >
                            {vehicleStatuses.map((s) => (
                                <option key={s} value={s}>
                                    Status: {s}
                                </option>
                            ))}
                        </select>
                        <Link
                            href={route("admin.vehicles.index")}
                            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            &larr; Fleet List
                        </Link>
                    </div>
                </div>
            }
        >
            <Head title={`${vehicle.vehicle_uid} - Vehicle Profile`} />

            <div className="max-w-7xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {/* Overview Cards */}
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                            Company
                        </div>
                        <div className="font-extrabold text-slate-900 mt-0.5">
                            {vehicle.company ? (
                                <Link
                                    href={route(
                                        "admin.companies.show",
                                        vehicle.company.id,
                                    )}
                                    className="text-dark-blue underline"
                                >
                                    {vehicle.company.legal_name}
                                </Link>
                            ) : (
                                "—"
                            )}
                        </div>
                    </div>
                    <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                            Truck Ownership
                        </div>
                        <div className="font-bold text-slate-900 mt-0.5">
                            {vehicle.ownership_type}
                        </div>
                        {vehicle.wft_manages_payment && (
                            <span className="text-[10px] font-bold text-emerald-700">
                                WFT Manages Payment
                            </span>
                        )}
                    </div>
                    <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                            Current Driver
                        </div>
                        <div className="font-bold text-slate-900 mt-0.5">
                            {vehicle.active_driver ? (
                                <Link
                                    href={route(
                                        "admin.drivers.show",
                                        vehicle.active_driver.id,
                                    )}
                                    className="text-dark-blue underline"
                                >
                                    {vehicle.active_driver.full_legal_name} (
                                    {vehicle.active_driver.driver_uid})
                                </Link>
                            ) : (
                                "Unassigned"
                            )}
                        </div>
                    </div>
                    <div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                            Carrier Authority
                        </div>
                        <div className="font-bold text-slate-900 mt-0.5">
                            {vehicle.under_wft_authority
                                ? "Operating under WFT Authority"
                                : "Company Own Authority"}
                        </div>
                    </div>
                </div>

                {/* Truck Separate Financial History */}
                <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                    <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-bold text-white">
                                Truck Financial History (Separate from Trailers)
                            </h3>
                            <p className="text-[11px] text-white/75">
                                Historical loan, lease, and rental payment terms
                                for this truck. Prior records are never deleted.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowFinForm((v) => !v)}
                            className="px-4 py-1.5 rounded-xl bg-vivid-red text-white text-xs font-bold"
                        >
                            {showFinForm
                                ? "Cancel"
                                : "+ Update Truck Financing"}
                        </button>
                    </div>

                    <div className="p-6 space-y-4">
                        {showFinForm && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    finForm.post(
                                        route(
                                            "admin.vehicles.financial-records.store",
                                            vehicle.id,
                                        ),
                                        {
                                            onSuccess: () => {
                                                finForm.reset();
                                                setShowFinForm(false);
                                            },
                                        },
                                    );
                                }}
                                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                            >
                                <select
                                    value={finForm.data.ownership_type}
                                    onChange={(e) =>
                                        finForm.setData(
                                            "ownership_type",
                                            e.target.value,
                                        )
                                    }
                                    className={INPUT_BASE}
                                >
                                    <option value="Financed">Financed</option>
                                    <option value="Leased">Leased</option>
                                    <option value="Rented">Rented</option>
                                </select>
                                <input
                                    required
                                    placeholder="Lender / Leasing / Rental Company *"
                                    value={finForm.data.lender_or_company}
                                    onChange={(e) =>
                                        finForm.setData(
                                            "lender_or_company",
                                            e.target.value,
                                        )
                                    }
                                    className={INPUT_BASE}
                                />
                                <input
                                    required
                                    type="number"
                                    step="0.01"
                                    placeholder="Payment Amount ($) *"
                                    value={finForm.data.payment_amount}
                                    onChange={(e) =>
                                        finForm.setData(
                                            "payment_amount",
                                            e.target.value,
                                        )
                                    }
                                    className={INPUT_BASE}
                                />
                                <select
                                    value={finForm.data.payment_frequency}
                                    onChange={(e) =>
                                        finForm.setData(
                                            "payment_frequency",
                                            e.target.value,
                                        )
                                    }
                                    className={INPUT_BASE}
                                >
                                    <option value="Monthly">Monthly</option>
                                    <option value="Weekly">Weekly</option>
                                    <option value="Bi-Weekly">Bi-Weekly</option>
                                </select>
                                <input
                                    type="date"
                                    value={finForm.data.start_date}
                                    onChange={(e) =>
                                        finForm.setData(
                                            "start_date",
                                            e.target.value,
                                        )
                                    }
                                    className={INPUT_BASE}
                                />
                                <input
                                    type="date"
                                    value={finForm.data.payment_due_date}
                                    onChange={(e) =>
                                        finForm.setData(
                                            "payment_due_date",
                                            e.target.value,
                                        )
                                    }
                                    className={INPUT_BASE}
                                />
                                <label className="inline-flex items-center gap-2 font-bold text-slate-700 sm:col-span-2">
                                    <input
                                        type="checkbox"
                                        checked={finForm.data.wft_managed}
                                        onChange={(e) =>
                                            finForm.setData(
                                                "wft_managed",
                                                e.target.checked,
                                            )
                                        }
                                        className="rounded text-vivid-red"
                                    />
                                    <span>
                                        Allow WFT to manage this truck payment
                                    </span>
                                </label>
                                <button
                                    type="submit"
                                    disabled={finForm.processing}
                                    className="h-10 rounded-xl bg-dark-blue text-white font-bold"
                                >
                                    Save Financial Record
                                </button>
                            </form>
                        )}

                        {vehicle.financial_records?.length === 0 ? (
                            <p className="text-xs text-slate-400">
                                No loan/lease/rental records (Owned / Paid Off).
                            </p>
                        ) : (
                            <div className="space-y-2.5 text-xs text-slate-900">
                                {vehicle.financial_records.map((r: any) => (
                                    <div
                                        key={r.id}
                                        className="p-3.5 rounded-2xl border border-slate-200 flex flex-wrap justify-between gap-2"
                                    >
                                        <div>
                                            <span className="font-extrabold text-dark-blue">
                                                {r.ownership_type}
                                            </span>{" "}
                                            &bull;{" "}
                                            <strong>
                                                {r.lender_or_company}
                                            </strong>{" "}
                                            &bull; ${r.payment_amount} (
                                            {r.payment_frequency})
                                            {r.payment_due_date && (
                                                <span className="text-slate-500">
                                                    {" "}
                                                    &bull; Due:{" "}
                                                    {r.payment_due_date}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {r.wft_managed && (
                                                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-dark-blue text-[10px] font-bold">
                                                    WFT Managed
                                                </span>
                                            )}
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                                            >
                                                {r.is_active
                                                    ? "Active"
                                                    : `Ended ${r.effective_to || ""}`}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Linked Trailers (Semi Truck & Box Truck) */}
                {supportsTrailer && (
                    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">
                                    Linked Trailers (
                                    {vehicle.trailers?.length || 0})
                                </h3>
                                <p className="text-[11px] text-white/75">
                                    Independent trailer ownership &amp; separate
                                    financial tracking. Externally provided
                                    trailers are never recorded as WFT
                                    loans/assets.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowTrailerForm((v) => !v)}
                                className="px-4 py-1.5 rounded-xl bg-vivid-red text-white text-xs font-bold"
                            >
                                {showTrailerForm ? "Cancel" : "+ Add Trailer"}
                            </button>
                        </div>

                        <div className="p-6 space-y-4">
                            {showTrailerForm && (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        trailerForm.post(
                                            route(
                                                "admin.vehicles.trailers.store",
                                                vehicle.id,
                                            ),
                                            {
                                                onSuccess: () => {
                                                    trailerForm.reset();
                                                    setShowTrailerForm(false);
                                                },
                                            },
                                        );
                                    }}
                                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs"
                                >
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <input
                                            placeholder="Trailer Ref ID (e.g. TR-001)"
                                            value={
                                                trailerForm.data
                                                    .trailer_reference_id
                                            }
                                            onChange={(e) =>
                                                trailerForm.setData(
                                                    "trailer_reference_id",
                                                    e.target.value,
                                                )
                                            }
                                            className={INPUT_BASE}
                                        />
                                        <input
                                            type="number"
                                            placeholder="Year"
                                            value={trailerForm.data.year}
                                            onChange={(e) =>
                                                trailerForm.setData(
                                                    "year",
                                                    e.target.value,
                                                )
                                            }
                                            className={INPUT_BASE}
                                        />
                                        <input
                                            placeholder="Make (e.g. Great Dane)"
                                            value={trailerForm.data.make}
                                            onChange={(e) =>
                                                trailerForm.setData(
                                                    "make",
                                                    e.target.value,
                                                )
                                            }
                                            className={INPUT_BASE}
                                        />
                                        <input
                                            placeholder="Model (e.g. 53' Dry Van)"
                                            value={trailerForm.data.model}
                                            onChange={(e) =>
                                                trailerForm.setData(
                                                    "model",
                                                    e.target.value,
                                                )
                                            }
                                            className={INPUT_BASE}
                                        />
                                        <input
                                            placeholder="VIN"
                                            value={trailerForm.data.vin}
                                            onChange={(e) =>
                                                trailerForm.setData(
                                                    "vin",
                                                    e.target.value,
                                                )
                                            }
                                            className={INPUT_BASE}
                                        />
                                        <input
                                            placeholder="License Plate"
                                            value={
                                                trailerForm.data.license_plate
                                            }
                                            onChange={(e) =>
                                                trailerForm.setData(
                                                    "license_plate",
                                                    e.target.value,
                                                )
                                            }
                                            className={INPUT_BASE}
                                        />
                                        <select
                                            value={
                                                trailerForm.data.ownership_type
                                            }
                                            onChange={(e) =>
                                                trailerForm.setData(
                                                    "ownership_type",
                                                    e.target.value,
                                                )
                                            }
                                            className={`${INPUT_BASE} sm:col-span-2`}
                                        >
                                            {trailerOwnershipTypes.map((ot) => (
                                                <option key={ot} value={ot}>
                                                    {ot}
                                                </option>
                                            ))}
                                        </select>
                                        <select
                                            value={trailerForm.data.status}
                                            onChange={(e) =>
                                                trailerForm.setData(
                                                    "status",
                                                    e.target.value,
                                                )
                                            }
                                            className={INPUT_BASE}
                                        >
                                            {vehicleStatuses.map((s) => (
                                                <option key={s} value={s}>
                                                    {s}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {isExternalTrailer && (
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-amber-200">
                                            <input
                                                required
                                                placeholder="Provider Name (e.g. Amazon) *"
                                                value={
                                                    trailerForm.data
                                                        .provider_name
                                                }
                                                onChange={(e) =>
                                                    trailerForm.setData(
                                                        "provider_name",
                                                        e.target.value,
                                                    )
                                                }
                                                className={INPUT_BASE}
                                            />
                                            <input
                                                required
                                                placeholder="Provider Trailer ID *"
                                                value={
                                                    trailerForm.data
                                                        .provider_trailer_id
                                                }
                                                onChange={(e) =>
                                                    trailerForm.setData(
                                                        "provider_trailer_id",
                                                        e.target.value,
                                                    )
                                                }
                                                className={INPUT_BASE}
                                            />
                                            <input
                                                placeholder="Reference / Agreement #"
                                                value={
                                                    trailerForm.data
                                                        .provider_reference_number
                                                }
                                                onChange={(e) =>
                                                    trailerForm.setData(
                                                        "provider_reference_number",
                                                        e.target.value,
                                                    )
                                                }
                                                className={INPUT_BASE}
                                            />
                                            <input
                                                type="date"
                                                value={
                                                    trailerForm.data.pickup_date
                                                }
                                                onChange={(e) =>
                                                    trailerForm.setData(
                                                        "pickup_date",
                                                        e.target.value,
                                                    )
                                                }
                                                className={INPUT_BASE}
                                            />
                                            <input
                                                type="date"
                                                value={
                                                    trailerForm.data.return_date
                                                }
                                                onChange={(e) =>
                                                    trailerForm.setData(
                                                        "return_date",
                                                        e.target.value,
                                                    )
                                                }
                                                className={INPUT_BASE}
                                            />
                                        </div>
                                    )}

                                    {needsTrailerFin && (
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                                            <input
                                                required
                                                placeholder="Trailer Lender / Company *"
                                                value={
                                                    trailerForm.data.financial
                                                        .lender_or_company
                                                }
                                                onChange={(e) =>
                                                    trailerForm.setData(
                                                        "financial",
                                                        {
                                                            ...trailerForm.data
                                                                .financial,
                                                            lender_or_company:
                                                                e.target.value,
                                                        },
                                                    )
                                                }
                                                className={INPUT_BASE}
                                            />
                                            <input
                                                required
                                                type="number"
                                                step="0.01"
                                                placeholder="Payment Amount ($) *"
                                                value={
                                                    trailerForm.data.financial
                                                        .payment_amount
                                                }
                                                onChange={(e) =>
                                                    trailerForm.setData(
                                                        "financial",
                                                        {
                                                            ...trailerForm.data
                                                                .financial,
                                                            payment_amount:
                                                                e.target.value,
                                                        },
                                                    )
                                                }
                                                className={INPUT_BASE}
                                            />
                                            <select
                                                value={
                                                    trailerForm.data.financial
                                                        .payment_frequency
                                                }
                                                onChange={(e) =>
                                                    trailerForm.setData(
                                                        "financial",
                                                        {
                                                            ...trailerForm.data
                                                                .financial,
                                                            payment_frequency:
                                                                e.target.value,
                                                        },
                                                    )
                                                }
                                                className={INPUT_BASE}
                                            >
                                                <option value="Monthly">
                                                    Monthly
                                                </option>
                                                <option value="Weekly">
                                                    Weekly
                                                </option>
                                                <option value="Bi-Weekly">
                                                    Bi-Weekly
                                                </option>
                                            </select>
                                        </div>
                                    )}

                                    <div className="flex justify-end">
                                        <button
                                            type="submit"
                                            disabled={trailerForm.processing}
                                            className="px-5 py-2 rounded-xl bg-dark-blue text-white font-bold"
                                        >
                                            Save Trailer
                                        </button>
                                    </div>
                                </form>
                            )}

                            {vehicle.trailers?.length === 0 ? (
                                <p className="text-xs text-slate-400">
                                    No trailers attached to this vehicle yet.
                                </p>
                            ) : (
                                <div className="space-y-3 text-xs">
                                    {vehicle.trailers.map((t: any) => (
                                        <div
                                            key={t.id}
                                            className="p-4 rounded-2xl border border-slate-200 space-y-1.5"
                                        >
                                            <div className="flex flex-wrap justify-between gap-2">
                                                <div className="font-extrabold text-dark-purple">
                                                    {t.trailer_uid} —{" "}
                                                    {[t.year, t.make, t.model]
                                                        .filter(Boolean)
                                                        .join(" ") || "Trailer"}
                                                    {t.trailer_reference_id && (
                                                        <span className="text-slate-500 font-normal">
                                                            {" "}
                                                            (Ref:{" "}
                                                            {
                                                                t.trailer_reference_id
                                                            }
                                                            )
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px]">
                                                    {t.ownership_type}
                                                </span>
                                            </div>
                                            {t.is_external_provider ? (
                                                <div className="text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                                                    <strong>
                                                        External Provider:
                                                    </strong>{" "}
                                                    {t.provider_name} &bull;
                                                    Trailer ID:{" "}
                                                    {t.provider_trailer_id}
                                                    {t.pickup_date &&
                                                        ` • Pickup: ${t.pickup_date}`}
                                                    {t.return_date &&
                                                        ` • Return: ${t.return_date}`}
                                                    {
                                                        " — Not recorded as a WFT-owned asset or loan."
                                                    }
                                                </div>
                                            ) : t.financial_records?.length >
                                              0 ? (
                                                <div className="text-slate-600">
                                                    {t.financial_records.map(
                                                        (fr: any) => (
                                                            <div key={fr.id}>
                                                                {
                                                                    fr.ownership_type
                                                                }{" "}
                                                                via{" "}
                                                                <strong>
                                                                    {
                                                                        fr.lender_or_company
                                                                    }
                                                                </strong>
                                                                : $
                                                                {
                                                                    fr.payment_amount
                                                                }{" "}
                                                                /{" "}
                                                                {
                                                                    fr.payment_frequency
                                                                }
                                                                {fr.wft_managed &&
                                                                    " (WFT Managed)"}
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="text-slate-500">
                                                    Owned (Paid Off) — No
                                                    trailer loan.
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Driver Assignment History */}
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-3">
                    <h3 className="text-sm font-extrabold text-slate-900">
                        Driver Assignment History (Preserved)
                    </h3>
                    {vehicle.assignments?.length === 0 ? (
                        <p className="text-xs text-slate-400">
                            No driver assignment history recorded yet.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                        <th className="py-2 pr-3">Driver</th>
                                        <th className="py-2 pr-3">Type</th>
                                        <th className="py-2 pr-3">Assigned</th>
                                        <th className="py-2 pr-3">Ended</th>
                                        <th className="py-2">Reason</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-900">
                                    {vehicle.assignments.map((a: any) => (
                                        <tr key={a.id}>
                                            <td className="py-2.5 pr-3 font-bold text-slate-900">
                                                {a.driver
                                                    ? `${a.driver.full_legal_name} (${a.driver.driver_uid})`
                                                    : "—"}
                                            </td>
                                            <td className="py-2.5 pr-3 capitalize">
                                                {a.assignment_type}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                {new Date(
                                                    a.assigned_at,
                                                ).toLocaleString()}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                {a.unassigned_at ? (
                                                    new Date(
                                                        a.unassigned_at,
                                                    ).toLocaleString()
                                                ) : (
                                                    <span className="text-emerald-600 font-bold">
                                                        Active
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-2.5 text-slate-600">
                                                {a.reason || "—"}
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
