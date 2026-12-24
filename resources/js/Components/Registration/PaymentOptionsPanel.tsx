import React from "react";
import { VehicleDraft } from "./VehicleFormCard";

export interface ExpensePreferenceDraft {
    enabled: boolean;
    payment_frequency: string;
    due_date_mode: "set_now" | "first_load";
    payment_due_date: string;
}

export interface PaymentOptionsDraft {
    dispatching_enabled: boolean;
    dispatching_pricing_type: "percentage" | "flat_fee";
    dispatching_rate_amount: string;
    dispatching_billing_frequency: string;
    dispatching_due_date_mode: "set_now" | "first_load";
    dispatching_invoice_due_date: string;

    business_mgmt_enabled: boolean;
    business_mgmt_pricing_type: "flat_fee" | "agreed_pricing";
    business_mgmt_rate_amount: string;
    business_mgmt_billing_frequency: string;
    business_mgmt_due_date_mode: "set_now" | "first_load";
    business_mgmt_invoice_due_date: string;

    managed_vehicle_indices: number[];
    managed_trailer_indices: number[];

    expenses: Record<string, ExpensePreferenceDraft>;

    additional_services: string[];
    other_services_notes: string;

    payment_methods: string[];
    billing_frequency: string;
    billing_due_date_mode: "set_now" | "first_load";
    billing_invoice_due_date: string;
    billing_contact: string;
    agreement_file: File | null;

    dispatcher_mode: "now" | "later";
    dispatcher_id: string;
    dispatcher_vehicle_index: string;
    dispatcher_payment_method: string;
    dispatcher_rate_amount: string;
    dispatcher_payment_frequency: string;
    dispatcher_effective_date: string;
    dispatcher_agreement_file: File | null;
}

export interface DispatcherOption {
    id: number;
    dispatcher_uid: string;
    full_legal_name: string;
    email: string;
    status: string;
}

export const emptyPaymentOptions = (
    expenseTypes: Record<string, string>,
    defaultAllExpensesEnabled = false,
): PaymentOptionsDraft => {
    const expenses: Record<string, ExpensePreferenceDraft> = {};
    Object.keys(expenseTypes).forEach((k) => {
        expenses[k] = {
            enabled: defaultAllExpensesEnabled,
            payment_frequency: "Weekly",
            due_date_mode: "first_load",
            payment_due_date: "",
        };
    });

    return {
        dispatching_enabled: true,
        dispatching_pricing_type: "percentage",
        dispatching_rate_amount: "",
        dispatching_billing_frequency: "Weekly",
        dispatching_due_date_mode: "first_load",
        dispatching_invoice_due_date: "",

        business_mgmt_enabled: false,
        business_mgmt_pricing_type: "flat_fee",
        business_mgmt_rate_amount: "",
        business_mgmt_billing_frequency: "Monthly",
        business_mgmt_due_date_mode: "first_load",
        business_mgmt_invoice_due_date: "",

        managed_vehicle_indices: [],
        managed_trailer_indices: [],

        expenses,

        additional_services: [],
        other_services_notes: "",

        payment_methods: ["Zelle"],
        billing_frequency: "Weekly",
        billing_due_date_mode: "first_load",
        billing_invoice_due_date: "",
        billing_contact: "",
        agreement_file: null,

        dispatcher_mode: "later",
        dispatcher_id: "",
        dispatcher_vehicle_index: "",
        dispatcher_payment_method: "percentage_of_load",
        dispatcher_rate_amount: "",
        dispatcher_payment_frequency: "Weekly",
        dispatcher_effective_date: "",
        dispatcher_agreement_file: null,
    };
};

const INPUT_BASE =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition";

const LABEL_BASE =
    "block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1";

interface PaymentOptionsPanelProps {
    value: PaymentOptionsDraft;
    onChange: (next: PaymentOptionsDraft) => void;
    vehicles: VehicleDraft[];
    expenseTypes: Record<string, string>;
    paymentMethods: string[];
    additionalServices: Record<string, string>;
    dispatcherPaymentMethods: Record<string, string>;
    existingDispatchers: DispatcherOption[];
    isWftOwned?: boolean;
    showDispatcherSection?: boolean;
    children?: React.ReactNode; // Optional Driver Payments slot rendered cleanly between Billing & Dispatcher
}

export default function PaymentOptionsPanel({
    value,
    onChange,
    vehicles,
    expenseTypes,
    paymentMethods,
    additionalServices,
    dispatcherPaymentMethods,
    existingDispatchers,
    isWftOwned = false,
    showDispatcherSection = true,
    children,
}: PaymentOptionsPanelProps) {
    const patch = (partial: Partial<PaymentOptionsDraft>) =>
        onChange({ ...value, ...partial });

    const toggleArrayItem = (arr: string[], item: string) =>
        arr.includes(item) ? arr.filter((i) => i !== item) : [...arr, item];

    const toggleIndexItem = (arr: number[], idx: number) =>
        arr.includes(idx) ? arr.filter((i) => i !== idx) : [...arr, idx];

    const updateExpense = (
        key: string,
        partial: Partial<ExpensePreferenceDraft>,
    ) => {
        const current = value.expenses[key] || {
            enabled: false,
            payment_frequency: "Weekly",
            due_date_mode: "first_load" as const,
            payment_due_date: "",
        };
        patch({
            expenses: {
                ...value.expenses,
                [key]: { ...current, ...partial },
            },
        });
    };

    // Vehicles & Trailers with Financed / Leased / Rented entered in Vehicle Registration step
    const financedTrucks = vehicles
        .map((v, idx) => ({ v, idx }))
        .filter(({ v }) =>
            ["Financed", "Leased", "Rented"].includes(v.ownership_type),
        );

    const financedTrailers = vehicles
        .map((v, idx) => ({ v, idx }))
        .filter(
            ({ v }) =>
                v.has_trailer &&
                (v.vehicle_type === "Semi Truck" ||
                    v.vehicle_type === "Box Truck") &&
                ["Financed", "Leased", "Rented"].includes(
                    v.trailer.ownership_type,
                ),
        );

    const serviceMode: "dispatching" | "business" | "both" | "none" =
        value.dispatching_enabled && value.business_mgmt_enabled
            ? "both"
            : value.dispatching_enabled
              ? "dispatching"
              : value.business_mgmt_enabled
                ? "business"
                : "none";

    const setServiceMode = (mode: "dispatching" | "business" | "both") => {
        patch({
            dispatching_enabled: mode === "dispatching" || mode === "both",
            business_mgmt_enabled: mode === "business" || mode === "both",
        });
    };

    return (
        <div className="space-y-6">
            {/* Financial Separation Policy Banner */}
            <div className="rounded-2xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-dark-blue flex items-start gap-2.5">
                <span className="font-black text-base leading-none mt-0.5">i</span>
                <div>
                    <strong>Strict Financial Separation:</strong> WFT service fees, truck/trailer loan &amp; lease payments, managed expenses, driver earnings, and dispatcher earnings are always stored in separate records and never combined.
                </div>
            </div>

            {/* SECTION A: COMPANY PAYMENTS TO WFT */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                <div className="bg-dark-blue px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                        A. Company Payments to WFT (Service Fees)
                    </h4>
                    <span className="text-[10px] font-semibold text-white/75">
                        Select Dispatching, Business Management, or Both
                    </span>
                </div>

                <div className="p-5 space-y-5">
                    {/* Quick Service Selector Pills */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                            {
                                id: "dispatching" as const,
                                label: "Dispatching Only",
                                sub: "Load dispatching & coordination fees",
                            },
                            {
                                id: "business" as const,
                                label: "Business Management Only",
                                sub: "Operations & business administration",
                            },
                            {
                                id: "both" as const,
                                label: "Both Services",
                                sub: "Dispatching + Business Management",
                            },
                        ].map((opt) => {
                            const active = serviceMode === opt.id;
                            return (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setServiceMode(opt.id)}
                                    className={`text-left p-3.5 rounded-xl border-2 transition ${
                                        active
                                            ? "border-vivid-red bg-rose-50/50"
                                            : "border-slate-200 hover:border-dark-blue/40"
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-extrabold text-slate-900">
                                            {opt.label}
                                        </span>
                                        <span
                                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                                                active
                                                    ? "border-vivid-red bg-vivid-red"
                                                    : "border-slate-300"
                                            }`}
                                        >
                                            {active && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                            )}
                                        </span>
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-1">
                                        {opt.sub}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        {/* Dispatching Service Card */}
                        <div
                            className={`rounded-2xl border p-4 space-y-3.5 transition ${
                                value.dispatching_enabled
                                    ? "border-dark-blue/40 bg-slate-50/60"
                                    : "border-slate-200 bg-slate-50/30 opacity-60"
                            }`}
                        >
                            <label className="flex items-center justify-between cursor-pointer">
                                <div>
                                    <div className="text-xs font-extrabold text-dark-blue">
                                        Dispatching Service
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                        Percentage of load or flat fee
                                    </div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={value.dispatching_enabled}
                                    onChange={(e) =>
                                        patch({ dispatching_enabled: e.target.checked })
                                    }
                                    className="w-4 h-4 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                />
                            </label>

                            {value.dispatching_enabled && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                                    <div className="sm:col-span-2 flex items-center gap-4 text-xs">
                                        <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                            <input
                                                type="radio"
                                                checked={
                                                    value.dispatching_pricing_type === "percentage"
                                                }
                                                onChange={() =>
                                                    patch({ dispatching_pricing_type: "percentage" })
                                                }
                                                className="text-vivid-red focus:ring-vivid-red"
                                            />
                                            <span>Percentage of Load (%)</span>
                                        </label>
                                        <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                            <input
                                                type="radio"
                                                checked={
                                                    value.dispatching_pricing_type === "flat_fee"
                                                }
                                                onChange={() =>
                                                    patch({ dispatching_pricing_type: "flat_fee" })
                                                }
                                                className="text-vivid-red focus:ring-vivid-red"
                                            />
                                            <span>Flat Fee ($)</span>
                                        </label>
                                    </div>

                                    <div>
                                        <label className={LABEL_BASE}>
                                            {value.dispatching_pricing_type === "percentage"
                                                ? "Rate (%)"
                                                : "Flat Amount ($)"}
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={value.dispatching_rate_amount}
                                            onChange={(e) =>
                                                patch({ dispatching_rate_amount: e.target.value })
                                            }
                                            placeholder={
                                                value.dispatching_pricing_type === "percentage"
                                                    ? "e.g. 10"
                                                    : "e.g. 250.00"
                                            }
                                            className={INPUT_BASE}
                                        />
                                    </div>

                                    <div>
                                        <label className={LABEL_BASE}>Billing Frequency</label>
                                        <select
                                            value={value.dispatching_billing_frequency}
                                            onChange={(e) =>
                                                patch({
                                                    dispatching_billing_frequency: e.target.value,
                                                })
                                            }
                                            className={INPUT_BASE}
                                        >
                                            <option value="Weekly">Weekly</option>
                                            <option value="Bi-Weekly">Bi-Weekly</option>
                                            <option value="Monthly">Monthly</option>
                                            <option value="Per Load">Per Load</option>
                                        </select>
                                    </div>

                                    <div className="sm:col-span-2 space-y-2">
                                        <label className={LABEL_BASE}>Invoice Due Date</label>
                                        <div className="flex flex-wrap gap-4 text-xs">
                                            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                                                <input
                                                    type="radio"
                                                    checked={
                                                        value.dispatching_due_date_mode ===
                                                        "set_now"
                                                    }
                                                    onChange={() =>
                                                        patch({
                                                            dispatching_due_date_mode: "set_now",
                                                        })
                                                    }
                                                    className="text-vivid-red"
                                                />
                                                <span>Set Date Now</span>
                                            </label>
                                            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                                                <input
                                                    type="radio"
                                                    checked={
                                                        value.dispatching_due_date_mode ===
                                                        "first_load"
                                                    }
                                                    onChange={() =>
                                                        patch({
                                                            dispatching_due_date_mode: "first_load",
                                                            dispatching_invoice_due_date: "",
                                                        })
                                                    }
                                                    className="text-vivid-red"
                                                />
                                                <span>Set When First Load is Created</span>
                                            </label>
                                        </div>
                                        {value.dispatching_due_date_mode === "set_now" && (
                                            <input
                                                type="date"
                                                value={value.dispatching_invoice_due_date}
                                                onChange={(e) =>
                                                    patch({
                                                        dispatching_invoice_due_date:
                                                            e.target.value,
                                                    })
                                                }
                                                className={INPUT_BASE}
                                            />
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Business Management Service Card */}
                        <div
                            className={`rounded-2xl border p-4 space-y-3.5 transition ${
                                value.business_mgmt_enabled
                                    ? "border-dark-blue/40 bg-slate-50/60"
                                    : "border-slate-200 bg-slate-50/30 opacity-60"
                            }`}
                        >
                            <label className="flex items-center justify-between cursor-pointer">
                                <div>
                                    <div className="text-xs font-extrabold text-dark-blue">
                                        Business Management Service
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                        Manage your business operations with agreed pricing
                                    </div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={value.business_mgmt_enabled}
                                    onChange={(e) =>
                                        patch({ business_mgmt_enabled: e.target.checked })
                                    }
                                    className="w-4 h-4 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                />
                            </label>

                            {value.business_mgmt_enabled && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                                    <div className="sm:col-span-2 flex items-center gap-4 text-xs">
                                        <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                            <input
                                                type="radio"
                                                checked={
                                                    value.business_mgmt_pricing_type === "flat_fee"
                                                }
                                                onChange={() =>
                                                    patch({
                                                        business_mgmt_pricing_type: "flat_fee",
                                                    })
                                                }
                                                className="text-vivid-red focus:ring-vivid-red"
                                            />
                                            <span>Flat Fee</span>
                                        </label>
                                        <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                            <input
                                                type="radio"
                                                checked={
                                                    value.business_mgmt_pricing_type ===
                                                    "agreed_pricing"
                                                }
                                                onChange={() =>
                                                    patch({
                                                        business_mgmt_pricing_type:
                                                            "agreed_pricing",
                                                    })
                                                }
                                                className="text-vivid-red focus:ring-vivid-red"
                                            />
                                            <span>Agreed Pricing</span>
                                        </label>
                                    </div>

                                    <div>
                                        <label className={LABEL_BASE}>Amount ($)</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={value.business_mgmt_rate_amount}
                                            onChange={(e) =>
                                                patch({
                                                    business_mgmt_rate_amount: e.target.value,
                                                })
                                            }
                                            placeholder="e.g. 250.00"
                                            className={INPUT_BASE}
                                        />
                                    </div>

                                    <div>
                                        <label className={LABEL_BASE}>Billing Frequency</label>
                                        <select
                                            value={value.business_mgmt_billing_frequency}
                                            onChange={(e) =>
                                                patch({
                                                    business_mgmt_billing_frequency: e.target.value,
                                                })
                                            }
                                            className={INPUT_BASE}
                                        >
                                            <option value="Monthly">Monthly</option>
                                            <option value="Weekly">Weekly</option>
                                            <option value="Bi-Weekly">Bi-Weekly</option>
                                            <option value="Per Load">Per Load</option>
                                        </select>
                                    </div>

                                    <div className="sm:col-span-2 space-y-2">
                                        <label className={LABEL_BASE}>Invoice Due Date</label>
                                        <div className="flex flex-wrap gap-4 text-xs">
                                            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                                                <input
                                                    type="radio"
                                                    checked={
                                                        value.business_mgmt_due_date_mode ===
                                                        "set_now"
                                                    }
                                                    onChange={() =>
                                                        patch({
                                                            business_mgmt_due_date_mode: "set_now",
                                                        })
                                                    }
                                                    className="text-vivid-red"
                                                />
                                                <span>Set Date Now</span>
                                            </label>
                                            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                                                <input
                                                    type="radio"
                                                    checked={
                                                        value.business_mgmt_due_date_mode ===
                                                        "first_load"
                                                    }
                                                    onChange={() =>
                                                        patch({
                                                            business_mgmt_due_date_mode:
                                                                "first_load",
                                                            business_mgmt_invoice_due_date: "",
                                                        })
                                                    }
                                                    className="text-vivid-red"
                                                />
                                                <span>Set When First Load is Created</span>
                                            </label>
                                        </div>
                                        {value.business_mgmt_due_date_mode === "set_now" && (
                                            <input
                                                type="date"
                                                value={value.business_mgmt_invoice_due_date}
                                                onChange={(e) =>
                                                    patch({
                                                        business_mgmt_invoice_due_date:
                                                            e.target.value,
                                                    })
                                                }
                                                className={INPUT_BASE}
                                            />
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* SECTION B: FLEET MANAGEMENT (REUSES VEHICLE STEP FINANCIAL DATA — ZERO DUPLICATE ENTRY) */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                <div className="bg-dark-blue px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                        B. Fleet Management (Truck &amp; Trailer Loan / Lease / Rental)
                    </h4>
                    <span className="text-[10px] font-semibold text-white/75">
                        Auto-populated from Vehicle Registration — no re-entry needed
                    </span>
                </div>

                <div className="p-5 space-y-4">
                    {financedTrucks.length === 0 && financedTrailers.length === 0 ? (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600">
                            No Financed, Leased, or Rented trucks or trailers were entered in the Vehicle Registration step. Owned (Paid Off) vehicles and externally provided trailers (e.g., Amazon) require no loan/lease payment management.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {financedTrucks.map(({ v, idx }) => {
                                const checked = value.managed_vehicle_indices.includes(idx);
                                return (
                                    <label
                                        key={`truck-${idx}`}
                                        className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition ${
                                            checked
                                                ? "border-vivid-red bg-rose-50/40"
                                                : "border-slate-200 bg-slate-50/40 hover:border-dark-blue/40"
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() =>
                                                patch({
                                                    managed_vehicle_indices: toggleIndexItem(
                                                        value.managed_vehicle_indices,
                                                        idx,
                                                    ),
                                                })
                                            }
                                            className="mt-1 w-4 h-4 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                        />
                                        <div className="text-xs space-y-1">
                                            <div className="font-extrabold text-slate-900">
                                                Truck #{idx + 1}: {v.year} {v.make} {v.model}{" "}
                                                <span className="text-dark-blue">
                                                    ({v.ownership_type})
                                                </span>
                                            </div>
                                            <div className="text-slate-600">
                                                {v.financial.lender_or_company || "Lender/Company"} &bull;{" "}
                                                <strong>${v.financial.payment_amount || "0.00"}</strong> /{" "}
                                                {v.financial.payment_frequency}
                                                {v.financial.payment_due_date
                                                    ? ` • Due: ${v.financial.payment_due_date}`
                                                    : ""}
                                            </div>
                                            <div className="text-[11px] text-emerald-700 font-semibold">
                                                Let WFT manage this truck payment
                                            </div>
                                        </div>
                                    </label>
                                );
                            })}

                            {financedTrailers.map(({ v, idx }) => {
                                const checked = value.managed_trailer_indices.includes(idx);
                                return (
                                    <label
                                        key={`trailer-${idx}`}
                                        className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition ${
                                            checked
                                                ? "border-vivid-red bg-rose-50/40"
                                                : "border-slate-200 bg-slate-50/40 hover:border-dark-blue/40"
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() =>
                                                patch({
                                                    managed_trailer_indices: toggleIndexItem(
                                                        value.managed_trailer_indices,
                                                        idx,
                                                    ),
                                                })
                                            }
                                            className="mt-1 w-4 h-4 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                        />
                                        <div className="text-xs space-y-1">
                                            <div className="font-extrabold text-slate-900">
                                                Trailer (Vehicle #{idx + 1}): {v.trailer.year}{" "}
                                                {v.trailer.make} {v.trailer.model}{" "}
                                                <span className="text-dark-purple">
                                                    ({v.trailer.ownership_type})
                                                </span>
                                            </div>
                                            <div className="text-slate-600">
                                                {v.trailer.financial.lender_or_company ||
                                                    "Trailer Lender"}{" "}
                                                &bull;{" "}
                                                <strong>
                                                    ${v.trailer.financial.payment_amount || "0.00"}
                                                </strong>{" "}
                                                / {v.trailer.financial.payment_frequency}
                                                {v.trailer.financial.payment_due_date
                                                    ? ` • Due: ${v.trailer.financial.payment_due_date}`
                                                    : ""}
                                            </div>
                                            <div className="text-[11px] text-emerald-700 font-semibold">
                                                Let WFT manage this trailer payment (separate from truck)
                                            </div>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* SECTION C & D: EXPENSE MANAGEMENT & ADDITIONAL SERVICES */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 rounded-2xl border border-slate-200 overflow-hidden bg-white">
                    <div className="bg-dark-blue px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                            C. Expense Management
                        </h4>
                        <span className="text-[10px] font-semibold text-white/75">
                            {isWftOwned
                                ? "WFT-owned vehicles require full expense tracking"
                                : "Each selected expense has its own frequency & due date"}
                        </span>
                    </div>

                    <div className="p-5 space-y-3">
                        {Object.entries(expenseTypes).map(([key, label]) => {
                            const cfg = value.expenses[key] || {
                                enabled: false,
                                payment_frequency: "Weekly",
                                due_date_mode: "first_load" as const,
                                payment_due_date: "",
                            };
                            return (
                                <div
                                    key={key}
                                    className={`rounded-xl border p-3 transition ${
                                        cfg.enabled
                                            ? "border-dark-blue/30 bg-slate-50/70"
                                            : "border-slate-200 bg-white"
                                    }`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <label className="inline-flex items-center gap-2.5 cursor-pointer text-xs font-bold text-slate-800">
                                            <input
                                                type="checkbox"
                                                checked={cfg.enabled}
                                                onChange={(e) =>
                                                    updateExpense(key, {
                                                        enabled: e.target.checked,
                                                    })
                                                }
                                                className="w-4 h-4 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                            />
                                            <span>{label}</span>
                                        </label>

                                        {cfg.enabled && (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <select
                                                    value={cfg.payment_frequency}
                                                    onChange={(e) =>
                                                        updateExpense(key, {
                                                            payment_frequency: e.target.value,
                                                        })
                                                    }
                                                    className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700"
                                                >
                                                    <option value="Weekly">Weekly</option>
                                                    <option value="Bi-Weekly">Bi-Weekly</option>
                                                    <option value="Monthly">Monthly</option>
                                                    <option value="Per Load">Per Load</option>
                                                    <option value="As Needed">As Needed</option>
                                                </select>

                                                <select
                                                    value={cfg.due_date_mode}
                                                    onChange={(e) =>
                                                        updateExpense(key, {
                                                            due_date_mode: e.target.value as
                                                                | "set_now"
                                                                | "first_load",
                                                            payment_due_date:
                                                                e.target.value === "first_load"
                                                                    ? ""
                                                                    : cfg.payment_due_date,
                                                        })
                                                    }
                                                    className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700"
                                                >
                                                    <option value="first_load">
                                                        Due on First Load
                                                    </option>
                                                    <option value="set_now">Set Due Date</option>
                                                </select>

                                                {cfg.due_date_mode === "set_now" && (
                                                    <input
                                                        type="date"
                                                        value={cfg.payment_due_date}
                                                        onChange={(e) =>
                                                            updateExpense(key, {
                                                                payment_due_date: e.target.value,
                                                            })
                                                        }
                                                        className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] text-slate-700"
                                                    />
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* SECTION D: ADDITIONAL SERVICES */}
                <div className="lg:col-span-4 rounded-2xl border border-slate-200 overflow-hidden bg-white flex flex-col">
                    <div className="bg-dark-blue px-5 py-3">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                            D. Additional Services
                        </h4>
                    </div>
                    <div className="p-5 space-y-3 flex-1">
                        {Object.entries(additionalServices).map(([key, label]) => (
                            <label
                                key={key}
                                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs font-bold text-slate-800"
                            >
                                <input
                                    type="checkbox"
                                    checked={value.additional_services.includes(key)}
                                    onChange={() =>
                                        patch({
                                            additional_services: toggleArrayItem(
                                                value.additional_services,
                                                key,
                                            ),
                                        })
                                    }
                                    className="w-4 h-4 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                />
                                <span>{label}</span>
                            </label>
                        ))}

                        {value.additional_services.includes("other_services") && (
                            <div className="pt-2">
                                <label className={LABEL_BASE}>Other Service Details</label>
                                <textarea
                                    rows={3}
                                    value={value.other_services_notes}
                                    onChange={(e) =>
                                        patch({ other_services_notes: e.target.value })
                                    }
                                    placeholder="Describe any additional WFT support services..."
                                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-dark-blue focus:outline-none"
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* SECTION E: PAYMENT METHODS & BILLING */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                <div className="bg-dark-blue px-5 py-3">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                        E. Payment Methods &amp; Billing
                    </h4>
                </div>
                <div className="p-5 space-y-5">
                    <div>
                        <label className={LABEL_BASE}>
                            Accepted Payment Methods (Select Multiple)
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                            {paymentMethods.map((method) => {
                                const checked = value.payment_methods.includes(method);
                                return (
                                    <label
                                        key={method}
                                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                                            checked
                                                ? "border-vivid-red bg-rose-50/50 text-slate-900"
                                                : "border-slate-200 bg-white text-slate-600 hover:border-dark-blue/40"
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() =>
                                                patch({
                                                    payment_methods: toggleArrayItem(
                                                        value.payment_methods,
                                                        method,
                                                    ),
                                                })
                                            }
                                            className="rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                        />
                                        <span className="truncate">{method}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
                        <div>
                            <label className={LABEL_BASE}>Billing Frequency</label>
                            <select
                                value={value.billing_frequency}
                                onChange={(e) =>
                                    patch({ billing_frequency: e.target.value })
                                }
                                className={INPUT_BASE}
                            >
                                <option value="Weekly">Weekly</option>
                                <option value="Bi-Weekly">Bi-Weekly</option>
                                <option value="Monthly">Monthly</option>
                                <option value="Per Load">Per Load</option>
                            </select>
                        </div>

                        <div>
                            <label className={LABEL_BASE}>Invoice Due Date</label>
                            <select
                                value={value.billing_due_date_mode}
                                onChange={(e) =>
                                    patch({
                                        billing_due_date_mode: e.target.value as
                                            | "set_now"
                                            | "first_load",
                                        billing_invoice_due_date:
                                            e.target.value === "first_load"
                                                ? ""
                                                : value.billing_invoice_due_date,
                                    })
                                }
                                className={INPUT_BASE}
                            >
                                <option value="first_load">Set When First Load Starts</option>
                                <option value="set_now">Set Date Now</option>
                            </select>
                            {value.billing_due_date_mode === "set_now" && (
                                <input
                                    type="date"
                                    value={value.billing_invoice_due_date}
                                    onChange={(e) =>
                                        patch({ billing_invoice_due_date: e.target.value })
                                    }
                                    className={`${INPUT_BASE} mt-2`}
                                />
                            )}
                        </div>

                        <div>
                            <label className={LABEL_BASE}>Billing Contact Name</label>
                            <input
                                type="text"
                                value={value.billing_contact}
                                onChange={(e) =>
                                    patch({ billing_contact: e.target.value })
                                }
                                placeholder="Enter contact name"
                                className={INPUT_BASE}
                            />
                        </div>

                        <div>
                            <label className={LABEL_BASE}>
                                Signed Agreement Upload (Google Drive)
                            </label>
                            <label className="cursor-pointer h-10 w-full rounded-xl border border-dashed border-dark-blue/40 bg-slate-50 hover:bg-blue-50/50 px-3 flex items-center justify-between text-xs font-bold text-dark-blue transition">
                                <span className="truncate">
                                    {value.agreement_file
                                        ? value.agreement_file.name
                                        : "Upload PDF / Image"}
                                </span>
                                <span className="text-[10px] uppercase text-vivid-red ml-2">
                                    Browse
                                </span>
                                <input
                                    type="file"
                                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                                    className="hidden"
                                    onChange={(e) =>
                                        patch({
                                            agreement_file: e.target.files?.[0] || null,
                                        })
                                    }
                                />
                            </label>
                        </div>
                    </div>
                </div>
            </div>

            {/* Optional SECTION F: DRIVER PAYMENTS SLOT */}
            {children}

            {/* SECTION G: DISPATCHER ASSIGNMENT (STRICTLY SEPARATE FROM DRIVER PAYMENTS) */}
            {showDispatcherSection && (
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                    <div className="bg-dark-blue px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                            G. Dispatcher Assignment (Optional &amp; Separate from Driver Pay)
                        </h4>
                        <span className="text-[10px] font-semibold text-white/75">
                            Assign a dispatcher now or later
                        </span>
                    </div>

                    <div className="p-5 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => patch({ dispatcher_mode: "now" })}
                                className={`text-left p-3.5 rounded-xl border-2 transition ${
                                    value.dispatcher_mode === "now"
                                        ? "border-vivid-red bg-rose-50/40"
                                        : "border-slate-200 hover:border-dark-blue/40"
                                }`}
                            >
                                <div className="text-xs font-extrabold text-slate-900">
                                    Assign a Dispatcher Now
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                    Link a registered dispatcher, vehicle assignment, and separate payment agreement.
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => patch({ dispatcher_mode: "later" })}
                                className={`text-left p-3.5 rounded-xl border-2 transition ${
                                    value.dispatcher_mode === "later"
                                        ? "border-vivid-red bg-rose-50/40"
                                        : "border-slate-200 hover:border-dark-blue/40"
                                }`}
                            >
                                <div className="text-xs font-extrabold text-slate-900">
                                    Assign a Dispatcher Later
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                    Skip for now — dispatcher details and payment stay hidden until assignment.
                                </div>
                            </button>
                        </div>

                        {value.dispatcher_mode === "now" && (
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                                {existingDispatchers.length === 0 ? (
                                    <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                                        No dispatchers registered yet. You can register a dispatcher under <strong>Register as a Dispatcher</strong> and assign them anytime without restarting company registration.
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                                        <div>
                                            <label className={LABEL_BASE}>Select Dispatcher *</label>
                                            <select
                                                value={value.dispatcher_id}
                                                onChange={(e) =>
                                                    patch({ dispatcher_id: e.target.value })
                                                }
                                                className={INPUT_BASE}
                                            >
                                                <option value="">Choose Dispatcher...</option>
                                                {existingDispatchers.map((d) => (
                                                    <option key={d.id} value={d.id}>
                                                        {d.full_legal_name} ({d.dispatcher_uid})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>Assigned Vehicle</label>
                                            <select
                                                value={value.dispatcher_vehicle_index}
                                                onChange={(e) =>
                                                    patch({
                                                        dispatcher_vehicle_index: e.target.value,
                                                    })
                                                }
                                                className={INPUT_BASE}
                                            >
                                                <option value="">Entire Company Fleet</option>
                                                {vehicles.map((v, idx) => (
                                                    <option key={idx} value={String(idx)}>
                                                        Vehicle #{idx + 1}: {v.year} {v.make}{" "}
                                                        {v.model || v.vehicle_type}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>
                                                Dispatcher Pay Method
                                            </label>
                                            <select
                                                value={value.dispatcher_payment_method}
                                                onChange={(e) =>
                                                    patch({
                                                        dispatcher_payment_method: e.target.value,
                                                    })
                                                }
                                                className={INPUT_BASE}
                                            >
                                                {Object.entries(dispatcherPaymentMethods).map(
                                                    ([k, lbl]) => (
                                                        <option key={k} value={k}>
                                                            {lbl}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>Rate / Amount</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={value.dispatcher_rate_amount}
                                                onChange={(e) =>
                                                    patch({
                                                        dispatcher_rate_amount: e.target.value,
                                                    })
                                                }
                                                placeholder="Enter rate or amount"
                                                className={INPUT_BASE}
                                            />
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>Pay Frequency</label>
                                            <select
                                                value={value.dispatcher_payment_frequency}
                                                onChange={(e) =>
                                                    patch({
                                                        dispatcher_payment_frequency:
                                                            e.target.value,
                                                    })
                                                }
                                                className={INPUT_BASE}
                                            >
                                                <option value="Weekly">Weekly</option>
                                                <option value="Bi-Weekly">Bi-Weekly</option>
                                                <option value="Monthly">Monthly</option>
                                                <option value="Per Load">Per Load</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>Effective Date</label>
                                            <input
                                                type="date"
                                                value={value.dispatcher_effective_date}
                                                onChange={(e) =>
                                                    patch({
                                                        dispatcher_effective_date: e.target.value,
                                                    })
                                                }
                                                className={INPUT_BASE}
                                            />
                                        </div>

                                        <div className="sm:col-span-2 lg:col-span-3">
                                            <label className={LABEL_BASE}>
                                                Dispatcher Agreement Upload (Optional — Google Drive)
                                            </label>
                                            <input
                                                type="file"
                                                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                                                onChange={(e) =>
                                                    patch({
                                                        dispatcher_agreement_file:
                                                            e.target.files?.[0] || null,
                                                    })
                                                }
                                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
