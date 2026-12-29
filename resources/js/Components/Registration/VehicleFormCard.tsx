import React from "react";

export const US_STATES = [
    "AL",
    "AK",
    "AZ",
    "AR",
    "CA",
    "CO",
    "CT",
    "DE",
    "FL",
    "GA",
    "HI",
    "ID",
    "IL",
    "IN",
    "IA",
    "KS",
    "KY",
    "LA",
    "ME",
    "MD",
    "MA",
    "MI",
    "MN",
    "MS",
    "MO",
    "MT",
    "NE",
    "NV",
    "NH",
    "NJ",
    "NM",
    "NY",
    "NC",
    "ND",
    "OH",
    "OK",
    "OR",
    "PA",
    "RI",
    "SC",
    "SD",
    "TN",
    "TX",
    "UT",
    "VT",
    "VA",
    "WA",
    "WV",
    "WI",
    "WY",
];

export interface FinancialDraft {
    lender_or_company: string;
    payment_amount: string;
    payment_frequency: string;
    start_date: string;
    end_date: string;
    payment_due_date: string;
    notes: string;
}

export interface TrailerDraft {
    trailer_reference_id: string;
    year: string;
    make: string;
    model: string;
    vin: string;
    license_plate: string;
    registration_state: string;
    status: string;
    ownership_type: string;
    provider_name: string;
    provider_trailer_id: string;
    pickup_date: string;
    return_date: string;
    provider_reference_number: string;
    pickup_return_notes: string;
    financial: FinancialDraft;
}

export interface VehicleDraft {
    unit_number: string;
    vehicle_type: string;
    year: string;
    make: string;
    model: string;
    vin: string;
    license_plate: string;
    registration_state: string;
    status: string;
    ownership_type: string;
    financial: FinancialDraft;
    has_trailer: boolean;
    trailer: TrailerDraft;
}

export const emptyFinancial = (): FinancialDraft => ({
    lender_or_company: "",
    payment_amount: "",
    payment_frequency: "Monthly",
    start_date: "",
    end_date: "",
    payment_due_date: "",
    notes: "",
});

export const emptyTrailer = (): TrailerDraft => ({
    trailer_reference_id: "",
    year: "",
    make: "",
    model: "",
    vin: "",
    license_plate: "",
    registration_state: "GA",
    status: "Active",
    ownership_type: "Owned (Paid Off)",
    provider_name: "",
    provider_trailer_id: "",
    pickup_date: "",
    return_date: "",
    provider_reference_number: "",
    pickup_return_notes: "",
    financial: emptyFinancial(),
});

export const emptyVehicle = (): VehicleDraft => ({
    unit_number: "",
    vehicle_type: "Semi Truck",
    year: String(new Date().getFullYear()),
    make: "",
    model: "",
    vin: "",
    license_plate: "",
    registration_state: "GA",
    status: "Active",
    ownership_type: "Owned (Paid Off)",
    financial: emptyFinancial(),
    has_trailer: false,
    trailer: emptyTrailer(),
});

const INPUT_BASE =
    "h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition";

const LABEL_BASE =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5";

interface VehicleFormCardProps {
    index: number;
    vehicle: VehicleDraft;
    vehicleTypes: string[];
    truckOwnershipTypes: string[];
    trailerOwnershipTypes: string[];
    vehicleStatuses: string[];
    canRemove?: boolean;
    onChange: (patch: Partial<VehicleDraft>) => void;
    onRemove?: () => void;
}

export default function VehicleFormCard({
    index,
    vehicle,
    vehicleTypes,
    truckOwnershipTypes,
    trailerOwnershipTypes,
    vehicleStatuses,
    canRemove = true,
    onChange,
    onRemove,
}: VehicleFormCardProps) {
    const supportsTrailer =
        vehicle.vehicle_type === "Semi Truck" ||
        vehicle.vehicle_type === "Box Truck";

    const needsTruckFinancials = ["Financed", "Leased", "Rented"].includes(
        vehicle.ownership_type,
    );

    const trailerOwnership = vehicle.trailer.ownership_type;
    const isExternalTrailer =
        trailerOwnership === "Provided by Another Company";
    const needsTrailerFinancials = ["Financed", "Leased", "Rented"].includes(
        trailerOwnership,
    );

    const updateFinancial = (patch: Partial<FinancialDraft>) => {
        onChange({ financial: { ...vehicle.financial, ...patch } });
    };

    const updateTrailer = (patch: Partial<TrailerDraft>) => {
        onChange({ trailer: { ...vehicle.trailer, ...patch } });
    };

    const updateTrailerFinancial = (patch: Partial<FinancialDraft>) => {
        onChange({
            trailer: {
                ...vehicle.trailer,
                financial: { ...vehicle.trailer.financial, ...patch },
            },
        });
    };

    const lenderLabel = (ownership: string) => {
        if (ownership === "Financed") return "Lender / Finance Company";
        if (ownership === "Leased") return "Leasing Company";
        return "Rental Company";
    };

    return (
        <div className="border border-slate-200 rounded-3xl overflow-hidden bg-white shadow-sm">
            {/* Header Strip */}
            <div className="bg-slate-900 px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-vivid-red text-white text-xs font-black flex items-center justify-center">
                        #{index + 1}
                    </span>
                    <div>
                        <div className="text-xs font-extrabold text-white">
                            Vehicle #{index + 1}
                            {vehicle.make || vehicle.model
                                ? ` — ${vehicle.year} ${vehicle.make} ${vehicle.model}`
                                : ""}
                        </div>
                        <div className="text-[10px] text-slate-300">
                            Unique Vehicle ID (WFT-VH-XXXXX) auto-assigned on
                            save
                        </div>
                    </div>
                </div>
                {canRemove && onRemove && (
                    <button
                        type="button"
                        onClick={onRemove}
                        className="px-3 py-1 rounded-lg bg-white/10 hover:bg-vivid-red text-white text-[11px] font-bold transition"
                    >
                        Remove Vehicle
                    </button>
                )}
            </div>

            <div className="p-5 sm:p-6 space-y-6">
                {/* 1. Vehicle Details & Truck Ownership */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left: Vehicle Details */}
                    <div className="lg:col-span-7 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-dark-blue">
                                Vehicle Details
                            </h4>
                            {vehicle.vehicle_type === "Semi Truck" && (
                                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                    Requires CDL Class A
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className={LABEL_BASE}>
                                    Vehicle Type{" "}
                                    <span className="text-vivid-red">*</span>
                                </label>
                                <select
                                    value={vehicle.vehicle_type}
                                    onChange={(e) => {
                                        const nextType = e.target.value;
                                        const canTrailer =
                                            nextType === "Semi Truck" ||
                                            nextType === "Box Truck";
                                        onChange({
                                            vehicle_type: nextType,
                                            has_trailer: canTrailer
                                                ? vehicle.has_trailer
                                                : false,
                                        });
                                    }}
                                    className={INPUT_BASE}
                                >
                                    {vehicleTypes.map((vt) => (
                                        <option key={vt} value={vt}>
                                            {vt}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className={LABEL_BASE}>
                                    Year{" "}
                                    <span className="text-vivid-red">*</span>
                                </label>
                                <input
                                    type="number"
                                    min={1980}
                                    max={2035}
                                    required
                                    value={vehicle.year}
                                    onChange={(e) =>
                                        onChange({ year: e.target.value })
                                    }
                                    placeholder="2022"
                                    className={INPUT_BASE}
                                />
                            </div>

                            <div>
                                <label className={LABEL_BASE}>
                                    Unit # (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={vehicle.unit_number}
                                    onChange={(e) =>
                                        onChange({
                                            unit_number: e.target.value,
                                        })
                                    }
                                    placeholder="e.g. Truck #101"
                                    className={INPUT_BASE}
                                />
                            </div>

                            <div>
                                <label className={LABEL_BASE}>
                                    Make{" "}
                                    <span className="text-vivid-red">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={vehicle.make}
                                    onChange={(e) =>
                                        onChange({ make: e.target.value })
                                    }
                                    placeholder="e.g. Freightliner"
                                    className={INPUT_BASE}
                                />
                            </div>

                            <div>
                                <label className={LABEL_BASE}>
                                    Model{" "}
                                    <span className="text-vivid-red">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={vehicle.model}
                                    onChange={(e) =>
                                        onChange({ model: e.target.value })
                                    }
                                    placeholder="e.g. Cascadia"
                                    className={INPUT_BASE}
                                />
                            </div>

                            <div>
                                <label className={LABEL_BASE}>VIN</label>
                                <input
                                    type="text"
                                    value={vehicle.vin}
                                    onChange={(e) =>
                                        onChange({
                                            vin: e.target.value.toUpperCase(),
                                        })
                                    }
                                    placeholder="1FUJGLDR2NL123456"
                                    className={`${INPUT_BASE} uppercase`}
                                />
                            </div>

                            <div>
                                <label className={LABEL_BASE}>
                                    License Plate{" "}
                                    <span className="text-vivid-red">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={vehicle.license_plate}
                                    onChange={(e) =>
                                        onChange({
                                            license_plate:
                                                e.target.value.toUpperCase(),
                                        })
                                    }
                                    placeholder="ABC1234"
                                    className={`${INPUT_BASE} uppercase`}
                                />
                            </div>

                            <div>
                                <label className={LABEL_BASE}>
                                    Registration State{" "}
                                    <span className="text-vivid-red">*</span>
                                </label>
                                <select
                                    value={vehicle.registration_state}
                                    onChange={(e) =>
                                        onChange({
                                            registration_state: e.target.value,
                                        })
                                    }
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
                                <label className={LABEL_BASE}>
                                    Vehicle Status{" "}
                                    <span className="text-vivid-red">*</span>
                                </label>
                                <select
                                    value={vehicle.status}
                                    onChange={(e) =>
                                        onChange({ status: e.target.value })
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
                        </div>
                    </div>

                    {/* Right: Truck Ownership & Financial Details */}
                    <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                        <div className="border-b border-slate-200 pb-2">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-dark-blue">
                                Truck Ownership
                            </h4>
                            <p className="text-[10px] text-slate-500">
                                Tracked independently from trailer ownership and
                                expenses.
                            </p>
                        </div>

                        <div>
                            <label className={LABEL_BASE}>
                                Ownership Type{" "}
                                <span className="text-vivid-red">*</span>
                            </label>
                            <select
                                value={vehicle.ownership_type}
                                onChange={(e) =>
                                    onChange({ ownership_type: e.target.value })
                                }
                                className={INPUT_BASE}
                            >
                                {truckOwnershipTypes.map((ot) => (
                                    <option key={ot} value={ot}>
                                        {ot}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {!needsTruckFinancials ? (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-xs text-emerald-800 font-medium">
                                ✓ Owned (Paid Off): No loan, lease, or rental
                                payment information required.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="sm:col-span-2">
                                    <label className={LABEL_BASE}>
                                        {lenderLabel(vehicle.ownership_type)}{" "}
                                        <span className="text-vivid-red">
                                            *
                                        </span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={
                                            vehicle.financial.lender_or_company
                                        }
                                        onChange={(e) =>
                                            updateFinancial({
                                                lender_or_company:
                                                    e.target.value,
                                            })
                                        }
                                        placeholder={
                                            vehicle.ownership_type ===
                                            "Financed"
                                                ? "e.g. ABC Financial"
                                                : vehicle.ownership_type ===
                                                    "Leased"
                                                  ? "e.g. Ryder"
                                                  : "e.g. Enterprise"
                                        }
                                        className={INPUT_BASE}
                                    />
                                </div>

                                <div>
                                    <label className={LABEL_BASE}>
                                        Payment Amount ($){" "}
                                        <span className="text-vivid-red">
                                            *
                                        </span>
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        required
                                        value={vehicle.financial.payment_amount}
                                        onChange={(e) =>
                                            updateFinancial({
                                                payment_amount: e.target.value,
                                            })
                                        }
                                        placeholder="1600.00"
                                        className={INPUT_BASE}
                                    />
                                </div>

                                <div>
                                    <label className={LABEL_BASE}>
                                        Frequency *
                                    </label>
                                    <select
                                        value={
                                            vehicle.financial.payment_frequency
                                        }
                                        onChange={(e) =>
                                            updateFinancial({
                                                payment_frequency:
                                                    e.target.value,
                                            })
                                        }
                                        className={INPUT_BASE}
                                    >
                                        <option value="Monthly">Monthly</option>
                                        <option value="Weekly">Weekly</option>
                                        <option value="Bi-Weekly">
                                            Bi-Weekly
                                        </option>
                                    </select>
                                </div>

                                <div>
                                    <label className={LABEL_BASE}>
                                        {vehicle.ownership_type === "Financed"
                                            ? "Loan Start Date"
                                            : vehicle.ownership_type ===
                                                "Leased"
                                              ? "Lease Start Date"
                                              : "Rental Start Date"}
                                    </label>
                                    <input
                                        type="date"
                                        value={vehicle.financial.start_date}
                                        onChange={(e) =>
                                            updateFinancial({
                                                start_date: e.target.value,
                                            })
                                        }
                                        className={INPUT_BASE}
                                    />
                                </div>

                                {vehicle.ownership_type !== "Financed" ? (
                                    <div>
                                        <label className={LABEL_BASE}>
                                            {vehicle.ownership_type === "Leased"
                                                ? "Lease End Date"
                                                : "Rental End Date"}
                                        </label>
                                        <input
                                            type="date"
                                            value={vehicle.financial.end_date}
                                            onChange={(e) =>
                                                updateFinancial({
                                                    end_date: e.target.value,
                                                })
                                            }
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                ) : null}

                                <div
                                    className={
                                        vehicle.ownership_type === "Financed"
                                            ? ""
                                            : "sm:col-span-2"
                                    }
                                >
                                    <label className={LABEL_BASE}>
                                        Payment Due Date
                                    </label>
                                    <input
                                        type="date"
                                        value={
                                            vehicle.financial.payment_due_date
                                        }
                                        onChange={(e) =>
                                            updateFinancial({
                                                payment_due_date:
                                                    e.target.value,
                                            })
                                        }
                                        className={INPUT_BASE}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* 2. Optional Trailer Section — ONLY for Semi Truck or Box Truck */}
                {supportsTrailer && (
                    <div className="rounded-2xl border border-slate-200 overflow-hidden">
                        <div className="bg-dark-blue/5 border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2.5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={vehicle.has_trailer}
                                    onChange={(e) =>
                                        onChange({
                                            has_trailer: e.target.checked,
                                        })
                                    }
                                    className="w-4 h-4 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                />
                                <span className="text-xs font-extrabold text-dark-blue">
                                    This vehicle has a trailer (Optional — Semi
                                    Truck &amp; Box Truck)
                                </span>
                            </label>
                            <span className="text-[10px] font-bold text-slate-500">
                                Separate Trailer Record &amp; Auto Unique ID
                                (WFT-TR-XXXXX)
                            </span>
                        </div>

                        {vehicle.has_trailer && (
                            <div className="p-4 sm:p-5 bg-white space-y-5">
                                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Trailer Year
                                        </label>
                                        <input
                                            type="number"
                                            min={1980}
                                            max={2035}
                                            value={vehicle.trailer.year}
                                            onChange={(e) =>
                                                updateTrailer({
                                                    year: e.target.value,
                                                })
                                            }
                                            placeholder="2021"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Trailer Make
                                        </label>
                                        <input
                                            type="text"
                                            value={vehicle.trailer.make}
                                            onChange={(e) =>
                                                updateTrailer({
                                                    make: e.target.value,
                                                })
                                            }
                                            placeholder="Great Dane"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Trailer Model
                                        </label>
                                        <input
                                            type="text"
                                            value={vehicle.trailer.model}
                                            onChange={(e) =>
                                                updateTrailer({
                                                    model: e.target.value,
                                                })
                                            }
                                            placeholder="53' Dry Van / Reefer"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Trailer VIN
                                        </label>
                                        <input
                                            type="text"
                                            value={vehicle.trailer.vin}
                                            onChange={(e) =>
                                                updateTrailer({
                                                    vin: e.target.value.toUpperCase(),
                                                })
                                            }
                                            placeholder="1GRAA0621M..."
                                            className={`${INPUT_BASE} uppercase`}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            License Plate
                                        </label>
                                        <input
                                            type="text"
                                            value={
                                                vehicle.trailer.license_plate
                                            }
                                            onChange={(e) =>
                                                updateTrailer({
                                                    license_plate:
                                                        e.target.value.toUpperCase(),
                                                })
                                            }
                                            placeholder="TR5678"
                                            className={`${INPUT_BASE} uppercase`}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Trailer Ref ID
                                        </label>
                                        <input
                                            type="text"
                                            value={
                                                vehicle.trailer
                                                    .trailer_reference_id
                                            }
                                            onChange={(e) =>
                                                updateTrailer({
                                                    trailer_reference_id:
                                                        e.target.value,
                                                })
                                            }
                                            placeholder="TR-001"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                </div>

                                {/* Independent Trailer Ownership */}
                                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                                        <div className="sm:col-span-2">
                                            <label className={LABEL_BASE}>
                                                Trailer Ownership (Independent
                                                of Truck){" "}
                                                <span className="text-vivid-red">
                                                    *
                                                </span>
                                            </label>
                                            <select
                                                value={
                                                    vehicle.trailer
                                                        .ownership_type
                                                }
                                                onChange={(e) =>
                                                    updateTrailer({
                                                        ownership_type:
                                                            e.target.value,
                                                    })
                                                }
                                                className={INPUT_BASE}
                                            >
                                                {trailerOwnershipTypes.map(
                                                    (ot) => (
                                                        <option
                                                            key={ot}
                                                            value={ot}
                                                        >
                                                            {ot}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>
                                                Trailer Status
                                            </label>
                                            <select
                                                value={vehicle.trailer.status}
                                                onChange={(e) =>
                                                    updateTrailer({
                                                        status: e.target.value,
                                                    })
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
                                    </div>

                                    {trailerOwnership ===
                                        "Owned (Paid Off)" && (
                                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 font-medium">
                                            ✓ Owned Trailer (Paid Off): No
                                            trailer loan or lease payment
                                            required.
                                        </div>
                                    )}

                                    {needsTrailerFinancials && (
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                            <div>
                                                <label className={LABEL_BASE}>
                                                    {lenderLabel(
                                                        trailerOwnership,
                                                    )}{" "}
                                                    <span className="text-vivid-red">
                                                        *
                                                    </span>
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={
                                                        vehicle.trailer
                                                            .financial
                                                            .lender_or_company
                                                    }
                                                    onChange={(e) =>
                                                        updateTrailerFinancial({
                                                            lender_or_company:
                                                                e.target.value,
                                                        })
                                                    }
                                                    placeholder="e.g. ABC Trailer Finance / Penske"
                                                    className={INPUT_BASE}
                                                />
                                            </div>
                                            <div>
                                                <label className={LABEL_BASE}>
                                                    Payment Amount ($){" "}
                                                    <span className="text-vivid-red">
                                                        *
                                                    </span>
                                                </label>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    min="0"
                                                    required
                                                    value={
                                                        vehicle.trailer
                                                            .financial
                                                            .payment_amount
                                                    }
                                                    onChange={(e) =>
                                                        updateTrailerFinancial({
                                                            payment_amount:
                                                                e.target.value,
                                                        })
                                                    }
                                                    placeholder="800.00"
                                                    className={INPUT_BASE}
                                                />
                                            </div>
                                            <div>
                                                <label className={LABEL_BASE}>
                                                    Frequency *
                                                </label>
                                                <select
                                                    value={
                                                        vehicle.trailer
                                                            .financial
                                                            .payment_frequency
                                                    }
                                                    onChange={(e) =>
                                                        updateTrailerFinancial({
                                                            payment_frequency:
                                                                e.target.value,
                                                        })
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
                                            <div>
                                                <label className={LABEL_BASE}>
                                                    Start Date
                                                </label>
                                                <input
                                                    type="date"
                                                    value={
                                                        vehicle.trailer
                                                            .financial
                                                            .start_date
                                                    }
                                                    onChange={(e) =>
                                                        updateTrailerFinancial({
                                                            start_date:
                                                                e.target.value,
                                                        })
                                                    }
                                                    className={INPUT_BASE}
                                                />
                                            </div>
                                            {trailerOwnership !==
                                                "Financed" && (
                                                <div>
                                                    <label
                                                        className={LABEL_BASE}
                                                    >
                                                        End Date
                                                    </label>
                                                    <input
                                                        type="date"
                                                        value={
                                                            vehicle.trailer
                                                                .financial
                                                                .end_date
                                                        }
                                                        onChange={(e) =>
                                                            updateTrailerFinancial(
                                                                {
                                                                    end_date:
                                                                        e.target
                                                                            .value,
                                                                },
                                                            )
                                                        }
                                                        className={INPUT_BASE}
                                                    />
                                                </div>
                                            )}
                                            <div>
                                                <label className={LABEL_BASE}>
                                                    Payment Due Date
                                                </label>
                                                <input
                                                    type="date"
                                                    value={
                                                        vehicle.trailer
                                                            .financial
                                                            .payment_due_date
                                                    }
                                                    onChange={(e) =>
                                                        updateTrailerFinancial({
                                                            payment_due_date:
                                                                e.target.value,
                                                        })
                                                    }
                                                    className={INPUT_BASE}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {isExternalTrailer && (
                                        <div className="space-y-3.5">
                                            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 font-medium">
                                                <strong>
                                                    External Provider Trailer:
                                                </strong>{" "}
                                                Trailers provided by another
                                                company (e.g., Amazon) are
                                                tracked separately with
                                                pickup/return details and are{" "}
                                                <strong>never</strong> recorded
                                                as WFT-owned assets or loans.
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                                <div>
                                                    <label
                                                        className={LABEL_BASE}
                                                    >
                                                        Provider Company Name{" "}
                                                        <span className="text-vivid-red">
                                                            *
                                                        </span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={
                                                            vehicle.trailer
                                                                .provider_name
                                                        }
                                                        onChange={(e) =>
                                                            updateTrailer({
                                                                provider_name:
                                                                    e.target
                                                                        .value,
                                                            })
                                                        }
                                                        placeholder="e.g. Amazon"
                                                        className={INPUT_BASE}
                                                    />
                                                </div>
                                                <div>
                                                    <label
                                                        className={LABEL_BASE}
                                                    >
                                                        Provider Trailer ID{" "}
                                                        <span className="text-vivid-red">
                                                            *
                                                        </span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={
                                                            vehicle.trailer
                                                                .provider_trailer_id
                                                        }
                                                        onChange={(e) =>
                                                            updateTrailer({
                                                                provider_trailer_id:
                                                                    e.target
                                                                        .value,
                                                            })
                                                        }
                                                        placeholder="e.g. AMZ-7845"
                                                        className={INPUT_BASE}
                                                    />
                                                </div>
                                                <div>
                                                    <label
                                                        className={LABEL_BASE}
                                                    >
                                                        Reference / Agreement #
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={
                                                            vehicle.trailer
                                                                .provider_reference_number
                                                        }
                                                        onChange={(e) =>
                                                            updateTrailer({
                                                                provider_reference_number:
                                                                    e.target
                                                                        .value,
                                                            })
                                                        }
                                                        placeholder="e.g. REF-12345"
                                                        className={INPUT_BASE}
                                                    />
                                                </div>
                                                <div>
                                                    <label
                                                        className={LABEL_BASE}
                                                    >
                                                        Pickup Date
                                                    </label>
                                                    <input
                                                        type="date"
                                                        value={
                                                            vehicle.trailer
                                                                .pickup_date
                                                        }
                                                        onChange={(e) =>
                                                            updateTrailer({
                                                                pickup_date:
                                                                    e.target
                                                                        .value,
                                                            })
                                                        }
                                                        className={INPUT_BASE}
                                                    />
                                                </div>
                                                <div>
                                                    <label
                                                        className={LABEL_BASE}
                                                    >
                                                        Return Date (Optional)
                                                    </label>
                                                    <input
                                                        type="date"
                                                        value={
                                                            vehicle.trailer
                                                                .return_date
                                                        }
                                                        onChange={(e) =>
                                                            updateTrailer({
                                                                return_date:
                                                                    e.target
                                                                        .value,
                                                            })
                                                        }
                                                        className={INPUT_BASE}
                                                    />
                                                </div>
                                                <div>
                                                    <label
                                                        className={LABEL_BASE}
                                                    >
                                                        Pickup / Return Notes
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={
                                                            vehicle.trailer
                                                                .pickup_return_notes
                                                        }
                                                        onChange={(e) =>
                                                            updateTrailer({
                                                                pickup_return_notes:
                                                                    e.target
                                                                        .value,
                                                            })
                                                        }
                                                        placeholder="Yard / facility location..."
                                                        className={INPUT_BASE}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
