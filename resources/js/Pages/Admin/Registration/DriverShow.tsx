import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, useForm } from "@inertiajs/react";
import { useState } from "react";

interface VehicleWithQual {
    id: number;
    vehicle_uid: string;
    unit_number?: string | null;
    vehicle_type: string;
    year: number;
    make: string;
    model: string;
    qualification: {
        qualified: boolean;
        errors: string[];
    };
}

interface DriverDoc {
    id: number;
    document_type: string;
    file_name?: string | null;
    google_drive_url?: string | null;
    uploaded_at?: string | null;
    expires_at?: string | null;
    status: string;
    admin_notes?: string | null;
}

interface PaymentSetup {
    id: number;
    vehicle_type?: string | null;
    payment_method: string;
    rate_amount: string;
    payment_frequency: string;
    effective_date?: string | null;
    effective_end_date?: string | null;
    effective_on_first_load?: boolean;
    agreement_file_name?: string | null;
    agreement_google_drive_url?: string | null;
    is_active: boolean;
    notes?: string | null;
    created_at: string;
}

interface AssignmentRecord {
    id: number;
    assignment_type: string;
    assigned_at: string;
    unassigned_at?: string | null;
    reason?: string | null;
    payment_updated: boolean;
    vehicle?: {
        id: number;
        vehicle_uid: string;
        unit_number?: string | null;
        vehicle_type: string;
        year: number;
        make: string;
        model: string;
    } | null;
    assigned_by_user?: { id: number; name: string } | null;
}

interface Props {
    driver: {
        id: number;
        driver_uid: string;
        full_legal_name: string;
        date_of_birth: string;
        phone: string;
        email: string;
        address: string;
        license_number: string;
        license_state: string;
        license_category: string;
        license_class?: string | null;
        endorsements?: string[] | null;
        restrictions?: string | null;
        license_expires_at: string;
        medical_card_expires_at?: string | null;
        registration_status: string;
        status: string;
        is_business_owner?: boolean;
        is_owner_operator?: boolean;
        owner_company?: {
            id: number;
            company_uid: string;
            legal_name: string;
        } | null;
        company?: {
            id: number;
            company_uid: string;
            legal_name: string;
            usdot_number: string;
        } | null;
        current_vehicle?: {
            id: number;
            vehicle_uid: string;
            unit_number?: string | null;
            vehicle_type: string;
            year: number;
            make: string;
            model: string;
        } | null;
        documents: DriverDoc[];
        payment_setups: PaymentSetup[];
        assignments: AssignmentRecord[];
    };
    availableVehicles: VehicleWithQual[];
    companies: {
        id: number;
        company_uid: string;
        legal_name: string;
        usdot_number: string;
    }[];
    documentTypes: Record<string, string>;
    documentStatuses: string[];
    paymentMethods: Record<string, string>;
    flashSuccess?: string | null;
    generatedUploadLink?: string | null;
}

function pill(status: string) {
    const map: Record<string, string> = {
        Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Uploaded: "bg-blue-50 text-blue-700 border-blue-200",
        "Pending Review": "bg-amber-50 text-amber-700 border-amber-200",
        Missing: "bg-rose-50 text-vivid-red border-rose-200",
        Rejected: "bg-red-100 text-red-800 border-red-300",
        "Pending Documents": "bg-rose-50 text-vivid-red border-rose-200",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

export default function DriverShow({
    driver,
    availableVehicles,
    companies,
    documentTypes,
    documentStatuses,
    paymentMethods,
    flashSuccess,
    generatedUploadLink,
}: Props) {
    const [uploadType, setUploadType] = useState<string | null>(null);
    const [reviewDoc, setReviewDoc] = useState<DriverDoc | null>(null);

    const companyForm = useForm({ company_id: "" });
    const assignForm = useForm({
        vehicle_id: "",
        assignment_type: "permanent",
        reason: "",
        update_payment: false,
        payment_method: "percentage_of_load",
        rate_amount: "",
        payment_frequency: "Weekly",
    });

    const paymentForm = useForm<{
        vehicle_type: string;
        payment_method: string;
        rate_amount: string;
        payment_frequency: string;
        effective_date: string;
        notes: string;
        pay_agreement: File | null;
    }>({
        vehicle_type: driver.current_vehicle?.vehicle_type || "",
        payment_method: "percentage_of_load",
        rate_amount: "",
        payment_frequency: "Weekly",
        effective_date: "",
        notes: "",
        pay_agreement: null,
    });

    const uploadForm = useForm<{
        document_type: string;
        file: File | null;
        expires_at: string;
    }>({
        document_type: "",
        file: null,
        expires_at: "",
    });

    const reviewForm = useForm({
        status: "Approved",
        expires_at: "",
        admin_notes: "",
    });
    const linkForm = useForm({ recipient_email: driver.email });

    const selectedVehicleObj = availableVehicles.find(
        (v) => String(v.id) === assignForm.data.vehicle_id,
    );
    const docsByType = Object.fromEntries(
        driver.documents.map((d) => [d.document_type, d]),
    );

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2 flex-wrap">
                            <span>{driver.full_legal_name}</span>
                            <span className="text-xs bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full border border-dark-blue/20">
                                {driver.driver_uid}
                            </span>
                            <span
                                className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${pill(driver.registration_status)}`}
                            >
                                {driver.registration_status}
                            </span>
                            {driver.is_business_owner && (
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-dark-purple/10 text-dark-purple border border-dark-purple/20">
                                    Linked Business Owner
                                </span>
                            )}
                            {driver.is_owner_operator && (
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-dark-blue border border-blue-200">
                                    WFT Owner-Operator
                                </span>
                            )}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {driver.license_category} ({driver.license_class}) •{" "}
                            {driver.license_state} #{driver.license_number} •
                            Exp: {driver.license_expires_at}
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        {driver.company && (
                            <Link
                                href={route(
                                    "admin.companies.show",
                                    driver.company.id,
                                )}
                                className="px-4 py-2 rounded-xl bg-dark-purple text-white text-xs font-bold hover:bg-purple transition"
                            >
                                Company: {driver.company.legal_name}
                            </Link>
                        )}
                        <Link
                            href={route("admin.registration.index")}
                            className="px-4 py-2 rounded-xl border border-gray-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                        >
                            &larr; Registration
                        </Link>
                    </div>
                </div>
            }
        >
            <Head title={`${driver.full_legal_name} - Driver Profile`} />

            <div className="space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {generatedUploadLink && (
                    <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-dark-blue space-y-1.5">
                        <div className="font-bold">
                            Secure Driver Upload Link Ready:
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <code className="bg-white px-3 py-1.5 rounded-lg border border-blue-200 text-[11px] break-all">
                                {generatedUploadLink}
                            </code>
                            <button
                                type="button"
                                onClick={() =>
                                    navigator.clipboard?.writeText(
                                        generatedUploadLink,
                                    )
                                }
                                className="px-3 py-1.5 rounded-lg bg-dark-blue text-white font-bold text-[11px]"
                            >
                                Copy Link
                            </button>
                        </div>
                    </div>
                )}

                {/* Connect to Company Later Banner */}
                {!driver.company && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            companyForm.patch(
                                route("admin.drivers.link-company", driver.id),
                            );
                        }}
                        className="bg-amber-50 border border-amber-200 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                        <div>
                            <div className="text-sm font-extrabold text-amber-900">
                                Not Connected to a Company Yet
                            </div>
                            <p className="text-xs text-amber-800">
                                Link this permanent driver profile to any
                                registered trucking company.
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <select
                                required
                                value={companyForm.data.company_id}
                                onChange={(e) =>
                                    companyForm.setData(
                                        "company_id",
                                        e.target.value,
                                    )
                                }
                                className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                            >
                                <option value="">Select Company...</option>
                                {companies.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.legal_name} ({c.company_uid})
                                    </option>
                                ))}
                            </select>
                            <button
                                type="submit"
                                disabled={companyForm.processing}
                                className="h-11 px-5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition whitespace-nowrap"
                            >
                                Link Company
                            </button>
                        </div>
                    </form>
                )}

                {/* Vehicle Assignment & Move (Temporary / Permanent + Qualification Check) */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="bg-dark-blue px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h3 className="text-sm font-bold text-white">
                                Vehicle Assignment &amp; Transfer
                            </h3>
                            <p className="text-[11px] text-white/75">
                                Move driver temporarily or permanently. CDL
                                &amp; endorsement qualifications are strictly
                                enforced.
                            </p>
                        </div>
                        <div className="text-xs font-bold text-white bg-white/15 px-3.5 py-1.5 rounded-xl self-start sm:self-auto">
                            Current:{" "}
                            {driver.current_vehicle
                                ? `${driver.current_vehicle.unit_number || driver.current_vehicle.vehicle_uid} (${driver.current_vehicle.vehicle_type})`
                                : "Unassigned"}
                        </div>
                    </div>
                    <div className="p-6 sm:p-8 space-y-5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                assignForm.post(
                                    route(
                                        "admin.drivers.assign-vehicle",
                                        driver.id,
                                    ),
                                    {
                                        onSuccess: () => assignForm.reset(),
                                    },
                                );
                            }}
                            className="space-y-4"
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Select Vehicle{" "}
                                        <span className="text-vivid-red">
                                            *
                                        </span>
                                    </label>
                                    <select
                                        required
                                        value={assignForm.data.vehicle_id}
                                        onChange={(e) =>
                                            assignForm.setData(
                                                "vehicle_id",
                                                e.target.value,
                                            )
                                        }
                                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                                    >
                                        <option value="">
                                            Choose a vehicle...
                                        </option>
                                        {availableVehicles.map((v) => (
                                            <option key={v.id} value={v.id}>
                                                {v.unit_number || v.vehicle_uid}{" "}
                                                — {v.vehicle_type} ({v.year}{" "}
                                                {v.make}){" "}
                                                {v.qualification.qualified
                                                    ? "✓"
                                                    : "✗ Unqualified"}
                                            </option>
                                        ))}
                                    </select>
                                    {assignForm.errors.vehicle_id && (
                                        <p className="text-xs font-bold text-vivid-red mt-1">
                                            {assignForm.errors.vehicle_id}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Assignment Type{" "}
                                        <span className="text-vivid-red">
                                            *
                                        </span>
                                    </label>
                                    <select
                                        value={assignForm.data.assignment_type}
                                        onChange={(e) =>
                                            assignForm.setData(
                                                "assignment_type",
                                                e.target.value,
                                            )
                                        }
                                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                                    >
                                        <option value="permanent">
                                            Permanent Move
                                        </option>
                                        <option value="temporary">
                                            Temporary Move
                                        </option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Reason for Assignment / Move{" "}
                                        <span className="text-vivid-red">
                                            *
                                        </span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Truck #001 in maintenance / new route"
                                        value={assignForm.data.reason}
                                        onChange={(e) =>
                                            assignForm.setData(
                                                "reason",
                                                e.target.value,
                                            )
                                        }
                                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                                    />
                                </div>
                            </div>

                            {selectedVehicleObj &&
                                !selectedVehicleObj.qualification.qualified && (
                                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-vivid-red">
                                        Qualification Blocked:{" "}
                                        {selectedVehicleObj.qualification.errors.join(
                                            " ",
                                        )}
                                    </div>
                                )}

                            {/* Option to change payment if vehicle type changes */}
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={assignForm.data.update_payment}
                                        onChange={(e) =>
                                            assignForm.setData(
                                                "update_payment",
                                                e.target.checked,
                                            )
                                        }
                                        className="rounded border-gray-300 text-vivid-red"
                                    />
                                    <span>
                                        Update Driver Payment Rate for this
                                        Vehicle Type
                                    </span>
                                </label>

                                {assignForm.data.update_payment && (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <select
                                            value={
                                                assignForm.data.payment_method
                                            }
                                            onChange={(e) =>
                                                assignForm.setData(
                                                    "payment_method",
                                                    e.target.value,
                                                )
                                            }
                                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                                        >
                                            {Object.entries(paymentMethods).map(
                                                ([k, lbl]) => (
                                                    <option key={k} value={k}>
                                                        {lbl}
                                                    </option>
                                                ),
                                            )}
                                        </select>
                                        <input
                                            type="number"
                                            step="0.01"
                                            required
                                            placeholder="New Rate / Amount"
                                            value={assignForm.data.rate_amount}
                                            onChange={(e) =>
                                                assignForm.setData(
                                                    "rate_amount",
                                                    e.target.value,
                                                )
                                            }
                                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                                        />
                                        <select
                                            value={
                                                assignForm.data
                                                    .payment_frequency
                                            }
                                            onChange={(e) =>
                                                assignForm.setData(
                                                    "payment_frequency",
                                                    e.target.value,
                                                )
                                            }
                                            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                                        >
                                            <option value="Weekly">
                                                Weekly
                                            </option>
                                            <option value="Bi-Weekly">
                                                Bi-Weekly
                                            </option>
                                            <option value="Monthly">
                                                Monthly
                                            </option>
                                            <option value="Per Load">
                                                Per Load
                                            </option>
                                        </select>
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={
                                        assignForm.processing ||
                                        !assignForm.data.vehicle_id ||
                                        Boolean(
                                            selectedVehicleObj &&
                                            !selectedVehicleObj.qualification
                                                .qualified,
                                        )
                                    }
                                    className="px-6 py-2.5 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold disabled:opacity-40 transition"
                                >
                                    Assign / Move Vehicle
                                </button>
                            </div>
                        </form>

                        {/* Assignment History */}
                        {driver.assignments.length > 0 && (
                            <div className="pt-4 border-t border-gray-100">
                                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                                    Assignment History
                                </h4>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-gray-200 text-[11px] font-bold uppercase text-slate-400">
                                                <th className="py-2 pr-3">
                                                    Vehicle
                                                </th>
                                                <th className="py-2 pr-3">
                                                    Type
                                                </th>
                                                <th className="py-2 pr-3">
                                                    Assigned
                                                </th>
                                                <th className="py-2 pr-3">
                                                    Ended
                                                </th>
                                                <th className="py-2">Reason</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {driver.assignments.map((a) => (
                                                <tr key={a.id}>
                                                    <td className="py-2.5 pr-3 font-bold text-slate-900">
                                                        {a.vehicle
                                                            ? `${a.vehicle.unit_number || a.vehicle.vehicle_uid} (${a.vehicle.vehicle_type})`
                                                            : "—"}
                                                    </td>
                                                    <td className="py-2.5 pr-3 capitalize text-slate-900">
                                                        {a.assignment_type}
                                                    </td>
                                                    <td className="py-2.5 pr-3 text-slate-900">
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
                                                    <td className="py-2.5 text-slate-900">
                                                        {a.reason || "—"}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Driver Payment Setups (Stays with Driver) */}
                <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
                    <h3 className="text-base font-extrabold text-slate-900">
                        Driver Payment Setup &amp; History
                    </h3>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            paymentForm.post(
                                route("admin.drivers.payment.store", driver.id),
                                {
                                    forceFormData: true,
                                    onSuccess: () => paymentForm.reset(),
                                },
                            );
                        }}
                        className="p-5 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
                    >
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                Payment Method *
                            </label>
                            <select
                                value={paymentForm.data.payment_method}
                                onChange={(e) =>
                                    paymentForm.setData(
                                        "payment_method",
                                        e.target.value,
                                    )
                                }
                                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                            >
                                {Object.entries(paymentMethods).map(
                                    ([k, lbl]) => (
                                        <option key={k} value={k}>
                                            {lbl}
                                        </option>
                                    ),
                                )}
                            </select>
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                Rate / Amount *
                            </label>
                            <input
                                required
                                type="number"
                                step="0.01"
                                placeholder="Rate / Amount"
                                value={paymentForm.data.rate_amount}
                                onChange={(e) =>
                                    paymentForm.setData(
                                        "rate_amount",
                                        e.target.value,
                                    )
                                }
                                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                Frequency *
                            </label>
                            <select
                                value={paymentForm.data.payment_frequency}
                                onChange={(e) =>
                                    paymentForm.setData(
                                        "payment_frequency",
                                        e.target.value,
                                    )
                                }
                                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                            >
                                <option value="Weekly">Weekly</option>
                                <option value="Bi-Weekly">Bi-Weekly</option>
                                <option value="Monthly">Monthly</option>
                                <option value="Per Load">Per Load</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                Vehicle Type (Optional)
                            </label>
                            <input
                                placeholder="e.g. Semi Truck"
                                value={paymentForm.data.vehicle_type}
                                onChange={(e) =>
                                    paymentForm.setData(
                                        "vehicle_type",
                                        e.target.value,
                                    )
                                }
                                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                Effective Date (Auto on 1st Load if blank)
                            </label>
                            <input
                                type="date"
                                value={paymentForm.data.effective_date}
                                onChange={(e) =>
                                    paymentForm.setData(
                                        "effective_date",
                                        e.target.value,
                                    )
                                }
                                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                Pay Agreement (Optional)
                            </label>
                            <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,.webp"
                                onChange={(e) =>
                                    paymentForm.setData(
                                        "pay_agreement",
                                        e.target.files?.[0] || null,
                                    )
                                }
                                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-bold"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={paymentForm.processing}
                            className="h-11 px-5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition border-b-[3px] border-vivid-red"
                        >
                            Save New Payment Setup
                        </button>
                    </form>

                    {driver.payment_setups.length > 0 && (
                        <div className="space-y-2 text-xs">
                            {driver.payment_setups.map((p) => (
                                <div
                                    key={p.id}
                                    className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl border border-gray-200 text-dark-blue"
                                >
                                    <div>
                                        <span className="font-bold text-slate-900">
                                            {paymentMethods[p.payment_method] ||
                                                p.payment_method}
                                        </span>{" "}
                                        &bull; <strong>{p.rate_amount}</strong>{" "}
                                        ({p.payment_frequency})
                                        {p.vehicle_type && (
                                            <span className="text-slate-500">
                                                {" "}
                                                &bull; {p.vehicle_type}
                                            </span>
                                        )}
                                        <span className="text-slate-500">
                                            {" "}
                                            &bull; Effective:{" "}
                                            {p.effective_date ||
                                                "First Load Start"}
                                            {p.effective_end_date
                                                ? ` to ${p.effective_end_date}`
                                                : ""}
                                        </span>
                                        {p.notes && (
                                            <div className="text-[11px] text-slate-500 mt-0.5">
                                                {p.notes}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {p.agreement_google_drive_url && (
                                            <a
                                                href={
                                                    p.agreement_google_drive_url
                                                }
                                                target="_blank"
                                                rel="noreferrer"
                                                className="text-dark-blue font-bold underline"
                                            >
                                                Agreement
                                            </a>
                                        )}
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${p.is_active ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500"}`}
                                        >
                                            {p.is_active
                                                ? "Active"
                                                : "Previous"}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Driver Documents */}
                <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
                    <h3 className="text-base font-extrabold text-slate-900">
                        Driver Documents
                    </h3>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-gray-200 text-[11px] font-bold uppercase text-slate-400">
                                    <th className="py-2 pr-3">Document</th>
                                    <th className="py-2 pr-3">
                                        File / Drive Link
                                    </th>
                                    <th className="py-2 pr-3">Status</th>
                                    <th className="py-2 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {Object.entries(documentTypes).map(
                                    ([key, label]) => {
                                        const doc = docsByType[key];
                                        return (
                                            <tr key={key}>
                                                <td className="py-3 pr-3 font-bold text-slate-900">
                                                    {label}
                                                </td>
                                                <td className="py-3 pr-3">
                                                    {doc?.google_drive_url ? (
                                                        <a
                                                            href={
                                                                doc.google_drive_url
                                                            }
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-dark-blue font-semibold underline"
                                                        >
                                                            {doc.file_name ||
                                                                "View File"}
                                                        </a>
                                                    ) : (
                                                        <span className="text-slate-400">
                                                            Not uploaded
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3 pr-3">
                                                    <span
                                                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${pill(doc?.status || "Missing")}`}
                                                    >
                                                        {doc?.status ||
                                                            "Missing"}
                                                    </span>
                                                </td>
                                                <td className="py-3 text-right space-x-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setUploadType(key);
                                                            uploadForm.setData({
                                                                document_type:
                                                                    key,
                                                                file: null,
                                                                expires_at:
                                                                    doc?.expires_at ||
                                                                    "",
                                                            });
                                                        }}
                                                        className="px-3 py-1 rounded-lg border border-dark-blue text-dark-blue font-bold"
                                                    >
                                                        Upload
                                                    </button>
                                                    {doc && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setReviewDoc(
                                                                    doc,
                                                                );
                                                                reviewForm.setData(
                                                                    {
                                                                        status: doc.status,
                                                                        expires_at:
                                                                            doc.expires_at ||
                                                                            "",
                                                                        admin_notes:
                                                                            doc.admin_notes ||
                                                                            "",
                                                                    },
                                                                );
                                                            }}
                                                            className="px-3 py-1 rounded-lg bg-dark-purple text-white font-bold"
                                                        >
                                                            Review
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    },
                                )}
                            </tbody>
                        </table>
                    </div>

                    {uploadType && (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                uploadForm.post(
                                    route(
                                        "admin.drivers.documents.upload",
                                        driver.id,
                                    ),
                                    {
                                        forceFormData: true,
                                        onSuccess: () => {
                                            uploadForm.reset();
                                            setUploadType(null);
                                        },
                                    },
                                );
                            }}
                            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap gap-3 items-center"
                        >
                            <input
                                type="file"
                                required
                                accept=".pdf,.jpg,.jpeg,.png,.webp"
                                onChange={(e) =>
                                    uploadForm.setData(
                                        "file",
                                        e.target.files?.[0] || null,
                                    )
                                }
                                className="h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
                            />
                            <input
                                type="date"
                                value={uploadForm.data.expires_at}
                                onChange={(e) =>
                                    uploadForm.setData(
                                        "expires_at",
                                        e.target.value,
                                    )
                                }
                                className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                            />
                            <button
                                type="submit"
                                disabled={uploadForm.processing}
                                className="h-11 px-5 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold transition"
                            >
                                Upload
                            </button>
                            <button
                                type="button"
                                onClick={() => setUploadType(null)}
                                className="px-3 text-xs font-bold text-slate-500 hover:text-slate-800"
                            >
                                Cancel
                            </button>
                        </form>
                    )}

                    {reviewDoc && (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                reviewForm.patch(
                                    route("admin.drivers.documents.review", [
                                        driver.id,
                                        reviewDoc.id,
                                    ]),
                                    {
                                        onSuccess: () => setReviewDoc(null),
                                    },
                                );
                            }}
                            className="p-4 rounded-2xl bg-purple/5 border border-purple/20 flex flex-wrap gap-3 items-center"
                        >
                            <select
                                value={reviewForm.data.status}
                                onChange={(e) =>
                                    reviewForm.setData("status", e.target.value)
                                }
                                className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                            >
                                {documentStatuses.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>
                            <input
                                placeholder="Admin notes..."
                                value={reviewForm.data.admin_notes}
                                onChange={(e) =>
                                    reviewForm.setData(
                                        "admin_notes",
                                        e.target.value,
                                    )
                                }
                                className="h-11 flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                            />
                            <button
                                type="submit"
                                disabled={reviewForm.processing}
                                className="h-11 px-5 rounded-xl bg-dark-purple hover:bg-purple text-white text-xs font-bold transition"
                            >
                                Save Review
                            </button>
                            <button
                                type="button"
                                onClick={() => setReviewDoc(null)}
                                className="px-3 text-xs font-bold text-slate-500 hover:text-slate-800"
                            >
                                Cancel
                            </button>
                        </form>
                    )}

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            linkForm.post(
                                route("admin.drivers.upload-link", driver.id),
                            );
                        }}
                        className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-3 items-end"
                    >
                        <div className="flex-1 w-full">
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                Email Upload Link to Driver
                            </label>
                            <input
                                type="email"
                                required
                                value={linkForm.data.recipient_email}
                                onChange={(e) =>
                                    linkForm.setData(
                                        "recipient_email",
                                        e.target.value,
                                    )
                                }
                                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={linkForm.processing}
                            className="h-11 px-6 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition whitespace-nowrap"
                        >
                            Send Link
                        </button>
                    </form>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
