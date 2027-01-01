import PaymentOptionsPanel, {
    DispatcherOption,
    emptyPaymentOptions,
    PaymentOptionsDraft,
} from "@/Components/Registration/PaymentOptionsPanel";
import VehicleFormCard, {
    emptyVehicle,
    US_STATES,
    VehicleDraft,
} from "@/Components/Registration/VehicleFormCard";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router, useForm } from "@inertiajs/react";
import { useMemo, useState } from "react";

type WftMode = "my_own_vehicle" | "wft_vehicle_driver" | "wft_vehicle_only";
type StepNum = 1 | 2 | 3 | 4 | 5;

interface DraftRecord {
    id: number;
    draft_uid: string;
    current_step: number;
    payload: Record<string, any>;
}

interface Props {
    wftCompany: {
        id: number;
        company_uid: string;
        legal_name: string;
        usdot_number: string;
        mc_number?: string | null;
    };
    vehicleTypes: string[];
    truckOwnershipTypes: string[];
    trailerOwnershipTypes: string[];
    vehicleStatuses: string[];
    documentTypes: Record<string, string>;
    endorsementOptions: Record<string, string>;
    driverPaymentMethods: Record<string, string>;
    dispatcherPaymentMethods: Record<string, string>;
    expenseTypes: Record<string, string>;
    paymentMethods: string[];
    additionalServices: Record<string, string>;
    existingDispatchers: DispatcherOption[];
    googleDriveConfigured: boolean;
    draft?: DraftRecord | null;
}

const INPUT_BASE =
    "h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition";

const LABEL_BASE =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5";

export default function WftRegistration({
    wftCompany,
    vehicleTypes,
    truckOwnershipTypes,
    trailerOwnershipTypes,
    vehicleStatuses,
    documentTypes,
    endorsementOptions,
    driverPaymentMethods,
    dispatcherPaymentMethods,
    expenseTypes,
    paymentMethods,
    additionalServices,
    existingDispatchers,
    draft,
}: Props) {
    const p = draft?.payload || {};
    const [step, setStep] = useState<StepNum>(
        Math.min(Math.max(draft?.current_step || 1, 1), 5) as StepNum,
    );
    const [confirmed, setConfirmed] = useState(false);
    const [savingDraft, setSavingDraft] = useState(false);

    const initialMode: WftMode = p.wft_mode || "my_own_vehicle";

    const { data, setData, post, processing, errors } = useForm<{
        draft_id: number | null;
        wft_mode: WftMode;
        vehicles: VehicleDraft[];
        driver: {
            full_legal_name: string;
            date_of_birth: string;
            phone: string;
            email: string;
            address: string;
            license_number: string;
            license_state: string;
            license_category: "CDL" | "Driver License";
            license_class: string;
            endorsements: string[];
            restrictions: string;
            license_expires_at: string;
            medical_card_expires_at: string;
            send_upload_link: boolean;
            link_email: string;
        };
        driver_documents: Record<string, { file: File | null; expires_at: string }>;
        driver_payment: {
            mode: "now" | "later";
            payment_method: string;
            rate_amount: string;
            payment_frequency: string;
            pay_agreement: File | null;
        };
        payment_options: PaymentOptionsDraft;
    }>({
        draft_id: draft?.id ?? null,
        wft_mode: initialMode,
        vehicles:
            Array.isArray(p.vehicles) && p.vehicles.length > 0
                ? p.vehicles
                : [emptyVehicle()],
        driver: {
            full_legal_name: p.driver?.full_legal_name || "",
            date_of_birth: p.driver?.date_of_birth || "",
            phone: p.driver?.phone || "",
            email: p.driver?.email || "",
            address: p.driver?.address || "",
            license_number: p.driver?.license_number || "",
            license_state: p.driver?.license_state || "GA",
            license_category: p.driver?.license_category || "CDL",
            license_class: p.driver?.license_class || "Class A",
            endorsements: Array.isArray(p.driver?.endorsements)
                ? p.driver.endorsements
                : [],
            restrictions: p.driver?.restrictions || "",
            license_expires_at: p.driver?.license_expires_at || "",
            medical_card_expires_at: p.driver?.medical_card_expires_at || "",
            send_upload_link: Boolean(p.driver?.send_upload_link),
            link_email: p.driver?.link_email || "",
        },
        driver_documents: {
            driver_license: { file: null, expires_at: "" },
            medical_certificate: { file: null, expires_at: "" },
            driver_record: { file: null, expires_at: "" },
            other: { file: null, expires_at: "" },
        },
        driver_payment: {
            mode: p.driver_payment?.mode || "now",
            payment_method: p.driver_payment?.payment_method || "percentage_of_load",
            rate_amount: p.driver_payment?.rate_amount || "",
            payment_frequency: p.driver_payment?.payment_frequency || "Weekly",
            pay_agreement: null,
        },
        payment_options: p.payment_options
            ? {
                  ...emptyPaymentOptions(expenseTypes, initialMode !== "my_own_vehicle"),
                  ...p.payment_options,
                  agreement_file: null,
                  dispatcher_agreement_file: null,
              }
            : emptyPaymentOptions(expenseTypes, initialMode !== "my_own_vehicle"),
    });

    const isWftOwned = data.wft_mode !== "my_own_vehicle";
    const isVehicleOnly = data.wft_mode === "wft_vehicle_only";

    const selectWftMode = (mode: WftMode) => {
        const wftOwned = mode !== "my_own_vehicle";
        const nextExpenses = { ...data.payment_options.expenses };
        Object.keys(expenseTypes).forEach((k) => {
            nextExpenses[k] = {
                ...(nextExpenses[k] || {
                    payment_frequency: "Weekly",
                    due_date_mode: "first_load" as const,
                    payment_due_date: "",
                }),
                enabled: wftOwned ? true : nextExpenses[k]?.enabled ?? false,
            };
        });
        setData((prev) => ({
            ...prev,
            wft_mode: mode,
            payment_options: {
                ...prev.payment_options,
                expenses: nextExpenses,
            },
        }));
    };

    const formatPhone = (raw: string): string => {
        const digits = raw.replace(/\D/g, "").slice(0, 10);
        if (digits.length <= 3) return digits;
        if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    };

    const driverPhoneDigits = data.driver.phone.replace(/\D/g, "");
    const isDriverPhoneValid = driverPhoneDigits.length === 10;

    // Vehicle list helpers
    const addVehicleRow = () =>
        setData("vehicles", [...data.vehicles, emptyVehicle()]);
    const removeVehicleRow = (index: number) =>
        setData("vehicles", data.vehicles.filter((_, i) => i !== index));
    const updateVehicleRow = (index: number, patch: Partial<VehicleDraft>) => {
        const next = [...data.vehicles];
        next[index] = { ...next[index], ...patch };
        setData("vehicles", next);
    };

    // Driver helpers
    const updateDriver = (patch: Partial<typeof data.driver>) =>
        setData("driver", { ...data.driver, ...patch });

    const toggleEndorsement = (code: string) => {
        const cur = data.driver.endorsements;
        updateDriver({
            endorsements: cur.includes(code)
                ? cur.filter((c) => c !== code)
                : [...cur, code],
        });
    };

    const updateDriverDoc = (
        key: string,
        patch: Partial<{ file: File | null; expires_at: string }>,
    ) => {
        setData("driver_documents", {
            ...data.driver_documents,
            [key]: { ...data.driver_documents[key], ...patch },
        });
    };

    // Strict CDL qualification validation for primary vehicle
    const primaryVehicle = data.vehicles[0];
    const driverQualError = useMemo(() => {
        if (isVehicleOnly || !primaryVehicle) return null;
        if (primaryVehicle.vehicle_type === "Semi Truck") {
            if (data.driver.license_category !== "CDL") {
                return "A regular U.S. Driver License cannot operate a Semi Truck. A valid CDL (Class A) is required.";
            }
            if (data.driver.license_class !== "Class A") {
                return `A Semi Truck strictly requires CDL Class A (currently selected: ${data.driver.license_class}).`;
            }
        }
        return null;
    }, [isVehicleOnly, primaryVehicle, data.driver.license_category, data.driver.license_class]);

    const canProceedStep2 = data.vehicles.every(
        (v) =>
            v.year.trim() !== "" &&
            v.make.trim() !== "" &&
            v.model.trim() !== "" &&
            v.vin.trim() !== "" &&
            v.license_plate.trim() !== "",
    );

    const canProceedStep3 =
        isVehicleOnly ||
        (data.driver.full_legal_name.trim() !== "" &&
            data.driver.date_of_birth !== "" &&
            isDriverPhoneValid &&
            data.driver.email.trim() !== "" &&
            data.driver.address.trim() !== "" &&
            data.driver.license_number.trim() !== "" &&
            data.driver.license_expires_at !== "" &&
            !driverQualError);

    const handleSaveDraft = () => {
        setSavingDraft(true);
        router.post(
            route("admin.registration.drafts.save"),
            {
                draft_id: data.draft_id,
                registration_type: "wft",
                title:
                    data.driver.full_legal_name ||
                    `${data.vehicles[0]?.make || "WFT"} ${data.vehicles[0]?.model || "Vehicle"} Draft`,
                current_step: step,
                payload: {
                    wft_mode: data.wft_mode,
                    vehicles: data.vehicles,
                    driver: data.driver,
                    driver_payment: {
                        ...data.driver_payment,
                        pay_agreement: null,
                    },
                    payment_options: {
                        ...data.payment_options,
                        agreement_file: null,
                        dispatcher_agreement_file: null,
                    },
                } as any,
            },
            { onFinish: () => setSavingDraft(false) },
        );
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route("admin.registration.wft.store"), { forceFormData: true });
    };

    const modeTitle =
        data.wft_mode === "my_own_vehicle"
            ? "My Own Vehicle (Under WFT Authority)"
            : data.wft_mode === "wft_vehicle_driver"
              ? "WFT Vehicle + Driver"
              : "WFT Vehicle Only";

    const steps: { num: StepNum; label: string }[] = [
        { num: 1, label: "Vehicle Type" },
        { num: 2, label: "Vehicle & Trailer" },
        { num: 3, label: isVehicleOnly ? "Vehicle Summary" : "Driver & Pay" },
        { num: 4, label: "WFT Payments" },
        { num: 5, label: "Review & Submit" },
    ];

    const uploadedDriverDocsCount = Object.values(data.driver_documents).filter(
        (d) => d?.file,
    ).length;

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5 flex-wrap">
                            <span>Register with WFT</span>
                            <span className="text-[11px] bg-vivid-red text-white font-bold px-2.5 py-0.5 rounded-full">
                                Step {step + 1} of 6
                            </span>
                            {draft && (
                                <span className="text-[11px] bg-amber-100 text-amber-800 font-bold px-2.5 py-0.5 rounded-full">
                                    Resuming {draft.draft_uid}
                                </span>
                            )}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Operate your own truck under WFT&apos;s carrier authority, or register a WFT-owned fleet vehicle (with or without a driver).
                        </p>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto">
                        <button
                            type="button"
                            disabled={savingDraft}
                            onClick={handleSaveDraft}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-dark-blue/30 bg-white text-xs font-bold text-dark-blue hover:bg-blue-50 transition"
                        >
                            {savingDraft ? "Saving..." : "Save for Later"}
                        </button>
                        <Link
                            href={route("admin.registration.index")}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                        >
                            &larr; Registration Types
                        </Link>
                    </div>
                </div>
            }
        >
            <Head title="Register with WFT - Wright Finder Trans" />

            <form onSubmit={submit} className="max-w-6xl mx-auto space-y-6">
                {/* Stepper */}
                <div className="bg-white border border-slate-200/80 rounded-2xl px-6 py-4 shadow-sm overflow-x-auto">
                    <div className="flex items-center justify-between min-w-[520px]">
                        {steps.map((s, idx) => {
                            const done = step > s.num;
                            const active = step === s.num;
                            return (
                                <div key={s.num} className="flex items-center flex-1 last:flex-none">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (s.num < step) setStep(s.num);
                                        }}
                                        className="flex flex-col items-center gap-1.5"
                                    >
                                        <span
                                            className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                                                active
                                                    ? "bg-vivid-red text-white ring-4 ring-vivid-red/20"
                                                    : done
                                                      ? "bg-dark-blue text-white"
                                                      : "bg-slate-100 text-slate-400 border border-slate-200"
                                            }`}
                                        >
                                            {done ? "✓" : s.num + 1}
                                        </span>
                                        <span
                                            className={`text-[11px] font-bold whitespace-nowrap ${
                                                active
                                                    ? "text-vivid-red"
                                                    : done
                                                      ? "text-dark-blue"
                                                      : "text-slate-400"
                                            }`}
                                        >
                                            {s.label}
                                        </span>
                                    </button>
                                    {idx < steps.length - 1 && (
                                        <div
                                            className={`flex-1 h-0.5 mx-3 rounded-full ${
                                                step > s.num ? "bg-dark-blue" : "bg-slate-200"
                                            }`}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {Object.keys(errors).length > 0 && (
                    <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-800 space-y-1">
                        <div className="font-bold">Please resolve the following before submitting:</div>
                        {Object.entries(errors).map(([k, msg]) => (
                            <div key={k}>&bull; {msg}</div>
                        ))}
                    </div>
                )}

                {/* STEP 1 (Step 2 of 6): CHOOSE VEHICLE REGISTRATION TYPE */}
                {step === 1 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">
                                    Register with WFT – Choose Vehicle Registration Type
                                </h3>
                                <p className="text-[11px] text-white/75">
                                    Select whether you are bringing your own vehicle under WFT authority or adding a WFT fleet vehicle.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 2 of 6
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-5">
                            {/* Option 1: My Own Vehicle */}
                            <button
                                type="button"
                                onClick={() => selectWftMode("my_own_vehicle")}
                                className={`w-full text-left p-5 rounded-2xl border-2 transition flex items-start justify-between gap-4 ${
                                    data.wft_mode === "my_own_vehicle"
                                        ? "border-vivid-red bg-gradient-to-br from-rose-50/60 to-white shadow-md"
                                        : "border-slate-200 bg-white hover:border-dark-blue/40"
                                }`}
                            >
                                <div className="flex items-start gap-4">
                                    <div
                                        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                                            data.wft_mode === "my_own_vehicle"
                                                ? "bg-vivid-red text-white"
                                                : "bg-slate-100 text-dark-blue"
                                        }`}
                                    >
                                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635" />
                                        </svg>
                                    </div>
                                    <div>
                                        <div className="text-base font-extrabold text-slate-900">
                                            My Own Vehicle
                                        </div>
                                        <p className="text-xs text-slate-600 mt-1">
                                            I own or lease my truck and want to operate under WFT&apos;s carrier authority. Track only the WFT services and expenses you select.
                                        </p>
                                    </div>
                                </div>
                                <span
                                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-1 ${
                                        data.wft_mode === "my_own_vehicle"
                                            ? "border-vivid-red bg-vivid-red"
                                            : "border-slate-300"
                                    }`}
                                >
                                    {data.wft_mode === "my_own_vehicle" && (
                                        <span className="w-2 h-2 rounded-full bg-white" />
                                    )}
                                </span>
                            </button>

                            {/* Option 2: WFT Vehicle (with 2 sub-options) */}
                            <div
                                className={`p-5 rounded-2xl border-2 transition space-y-4 ${
                                    isWftOwned
                                        ? "border-dark-blue bg-blue-50/40 shadow-md"
                                        : "border-slate-200 bg-white"
                                }`}
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!isWftOwned) selectWftMode("wft_vehicle_driver");
                                    }}
                                    className="w-full text-left flex items-start justify-between gap-4"
                                >
                                    <div className="flex items-start gap-4">
                                        <div
                                            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                                                isWftOwned
                                                    ? "bg-dark-blue text-white"
                                                    : "bg-slate-100 text-dark-blue"
                                            }`}
                                        >
                                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15" />
                                            </svg>
                                        </div>
                                        <div>
                                            <div className="text-base font-extrabold text-slate-900">
                                                WFT Vehicle
                                            </div>
                                            <p className="text-xs text-slate-600 mt-1">
                                                Register a vehicle owned or managed by Wright Finder Trans LLC. Includes full expense tracking, dispatching, and driver-pay tracking.
                                            </p>
                                        </div>
                                    </div>
                                    <span
                                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-1 ${
                                            isWftOwned
                                                ? "border-dark-blue bg-dark-blue"
                                                : "border-slate-300"
                                        }`}
                                    >
                                        {isWftOwned && (
                                            <span className="w-2 h-2 rounded-full bg-white" />
                                        )}
                                    </span>
                                </button>

                                {/* Sub-options */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => selectWftMode("wft_vehicle_driver")}
                                        className={`text-left p-4 rounded-xl border-2 transition flex items-start justify-between gap-3 ${
                                            data.wft_mode === "wft_vehicle_driver"
                                                ? "border-vivid-red bg-white shadow-sm"
                                                : "border-slate-200 bg-white/70 hover:border-dark-blue/40"
                                        }`}
                                    >
                                        <div>
                                            <div className="text-xs font-extrabold text-dark-blue">
                                                WFT Vehicle + Driver
                                            </div>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                Add a WFT vehicle and the driver who will operate it.
                                            </p>
                                        </div>
                                        <span
                                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                                                data.wft_mode === "wft_vehicle_driver"
                                                    ? "border-vivid-red bg-vivid-red"
                                                    : "border-slate-300"
                                            }`}
                                        >
                                            {data.wft_mode === "wft_vehicle_driver" && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                            )}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => selectWftMode("wft_vehicle_only")}
                                        className={`text-left p-4 rounded-xl border-2 transition flex items-start justify-between gap-3 ${
                                            data.wft_mode === "wft_vehicle_only"
                                                ? "border-vivid-red bg-white shadow-sm"
                                                : "border-slate-200 bg-white/70 hover:border-dark-blue/40"
                                        }`}
                                    >
                                        <div>
                                            <div className="text-xs font-extrabold text-dark-blue">
                                                WFT Vehicle Only
                                            </div>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                Add the vehicle now and assign a driver later.
                                            </p>
                                        </div>
                                        <span
                                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                                                data.wft_mode === "wft_vehicle_only"
                                                    ? "border-vivid-red bg-vivid-red"
                                                    : "border-slate-300"
                                            }`}
                                        >
                                            {data.wft_mode === "wft_vehicle_only" && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                            )}
                                        </span>
                                    </button>
                                </div>
                            </div>

                            <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-dark-blue font-medium">
                                <strong>Auto-Linked Carrier:</strong> {wftCompany.legal_name} ({wftCompany.company_uid}) company information is added automatically — no need to enter it again.
                            </div>

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <Link
                                    href={route("admin.registration.index")}
                                    className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                    &larr; Back
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setStep(2)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition border-b-[3px] border-vivid-red"
                                >
                                    Continue to Vehicle Information &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 2 (Step 3 of 6): VEHICLE & TRAILER INFORMATION */}
                {step === 2 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-bold text-white">
                                    Register with WFT – {modeTitle}
                                </h3>
                                <p className="text-[11px] text-white/75">
                                    Enter vehicle and optional trailer details. Truck and trailer ownership and expenses are tracked completely separately.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 3 of 6
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-5">
                            {data.vehicles.map((veh, idx) => (
                                <VehicleFormCard
                                    key={idx}
                                    index={idx}
                                    vehicle={veh}
                                    vehicleTypes={vehicleTypes}
                                    truckOwnershipTypes={truckOwnershipTypes}
                                    trailerOwnershipTypes={trailerOwnershipTypes}
                                    vehicleStatuses={vehicleStatuses}
                                    canRemove={data.vehicles.length > 1}
                                    onChange={(patch) => updateVehicleRow(idx, patch)}
                                    onRemove={() => removeVehicleRow(idx)}
                                />
                            ))}

                            <div className="flex justify-center">
                                <button
                                    type="button"
                                    onClick={addVehicleRow}
                                    className="px-6 py-2.5 rounded-xl border-2 border-dark-blue text-dark-blue hover:bg-dark-blue hover:text-white text-xs font-extrabold transition"
                                >
                                    + Add Another Vehicle
                                </button>
                            </div>

                            <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-dark-blue space-y-1">
                                <div>
                                    <strong>Next Step:</strong>{" "}
                                    {isVehicleOnly
                                        ? "No driver required now — you can assign a driver anytime later."
                                        : "Driver details and compliance documents will be collected in the next step."}
                                </div>
                                <div>
                                    WFT company information ({wftCompany.legal_name}) is linked automatically.
                                </div>
                            </div>

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                    &larr; Back
                                </button>
                                <button
                                    type="button"
                                    disabled={!canProceedStep2}
                                    onClick={() => setStep(3)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold disabled:opacity-40 transition border-b-[3px] border-vivid-red"
                                >
                                    Continue &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 3 (Step 4 of 6): DRIVER INFO & PAYMENT (OR VEHICLE ONLY SUMMARY) */}
                {step === 3 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">
                                    {isVehicleOnly
                                        ? "WFT Vehicle Only – Ready for Services"
                                        : data.wft_mode === "my_own_vehicle"
                                          ? "Driver Information (Truck Owner)"
                                          : "Driver Information & Payment"}
                                </h3>
                                <p className="text-[11px] text-white/75">
                                    {isVehicleOnly
                                        ? "Vehicle is prepared without a driver. You can assign a driver anytime from the Vehicles or Drivers section."
                                        : "Enter driver details, upload compliance documents to Google Drive, and optionally configure driver payment."}
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 4 of 6
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            {isVehicleOnly ? (
                                <div className="max-w-xl mx-auto text-center space-y-5 py-4">
                                    <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto text-3xl font-black">
                                        ✓
                                    </div>
                                    <div>
                                        <h4 className="text-lg font-extrabold text-slate-900">
                                            WFT Vehicle Ready (No Driver Added)
                                        </h4>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Your WFT vehicle record(s) will be created with unique WFT Vehicle IDs and linked to {wftCompany.legal_name}.
                                        </p>
                                    </div>

                                    <div className="text-left rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                                        {data.vehicles.map((v, i) => (
                                            <div key={i} className="flex flex-wrap justify-between gap-2 border-b last:border-b-0 border-slate-200 pb-2 last:pb-0">
                                                <div>
                                                    <strong className="text-dark-blue">{v.vehicle_type}</strong>: {v.year} {v.make} {v.model}
                                                    <div className="text-[11px] text-slate-500">VIN: {v.vin} &bull; Plate: {v.license_plate} ({v.registration_state})</div>
                                                </div>
                                                <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 font-bold text-slate-700 self-start">
                                                    {v.ownership_type}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-dark-blue">
                                        No driver added at this time. You can assign a driver later without restarting registration.
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-dark-blue font-medium">
                                        {data.wft_mode === "my_own_vehicle"
                                            ? "As the truck owner, provide your driver information to operate your own vehicle under WFT's carrier authority."
                                            : "Add the driver who will operate this WFT vehicle and optionally complete their driver payment setup."}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                                        <div>
                                            <label className={LABEL_BASE}>Full Legal Name *</label>
                                            <input type="text" required value={data.driver.full_legal_name} onChange={(e) => updateDriver({ full_legal_name: e.target.value })} placeholder="Enter Full Name" className={INPUT_BASE} />
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>Date of Birth *</label>
                                            <input type="date" required value={data.driver.date_of_birth} onChange={(e) => updateDriver({ date_of_birth: e.target.value })} className={INPUT_BASE} />
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>Phone *</label>
                                            <input
                                                type="tel"
                                                inputMode="numeric"
                                                required
                                                maxLength={14}
                                                value={data.driver.phone}
                                                onChange={(e) => updateDriver({ phone: formatPhone(e.target.value) })}
                                                placeholder="(123) 456-7890"
                                                className={INPUT_BASE}
                                            />
                                            {data.driver.phone.length > 0 && !isDriverPhoneValid && (
                                                <p className="text-[11px] font-semibold text-vivid-red mt-1">
                                                    {driverPhoneDigits.length}/10 digits required
                                                </p>
                                            )}
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>Email *</label>
                                            <input
                                                type="email"
                                                required
                                                value={data.driver.email}
                                                onChange={(e) => updateDriver({ email: e.target.value, link_email: data.driver.link_email || e.target.value })}
                                                placeholder="driver@example.com"
                                                className={INPUT_BASE}
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className={LABEL_BASE}>Home Address *</label>
                                            <input type="text" required value={data.driver.address} onChange={(e) => updateDriver({ address: e.target.value })} placeholder="Street, City, State, ZIP" className={INPUT_BASE} />
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>License Category *</label>
                                            <select
                                                value={data.driver.license_category}
                                                onChange={(e) => {
                                                    const cat = e.target.value as "CDL" | "Driver License";
                                                    updateDriver({ license_category: cat, license_class: cat === "CDL" ? "Class A" : "Regular" });
                                                }}
                                                className={INPUT_BASE}
                                            >
                                                <option value="CDL">CDL</option>
                                                <option value="Driver License">U.S. Driver License</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>License Class</label>
                                            <select
                                                value={data.driver.license_class}
                                                disabled={data.driver.license_category !== "CDL"}
                                                onChange={(e) => updateDriver({ license_class: e.target.value })}
                                                className={`${INPUT_BASE} disabled:bg-slate-100`}
                                            >
                                                {data.driver.license_category === "CDL" ? (
                                                    <>
                                                        <option value="Class A">Class A</option>
                                                        <option value="Class B">Class B</option>
                                                        <option value="Class C">Class C</option>
                                                    </>
                                                ) : (
                                                    <option value="Regular">Regular U.S. License</option>
                                                )}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>License State *</label>
                                            <select value={data.driver.license_state} onChange={(e) => updateDriver({ license_state: e.target.value })} className={INPUT_BASE}>
                                                {US_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>License Number *</label>
                                            <input type="text" required value={data.driver.license_number} onChange={(e) => updateDriver({ license_number: e.target.value })} className={INPUT_BASE} />
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>License Expiration *</label>
                                            <input type="date" required value={data.driver.license_expires_at} onChange={(e) => updateDriver({ license_expires_at: e.target.value })} className={INPUT_BASE} />
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>Medical Card Exp.</label>
                                            <input type="date" value={data.driver.medical_card_expires_at} onChange={(e) => updateDriver({ medical_card_expires_at: e.target.value })} className={INPUT_BASE} />
                                        </div>
                                    </div>

                                    {driverQualError && (
                                        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-bold text-vivid-red">
                                            CDL Qualification Check: {driverQualError}
                                        </div>
                                    )}

                                    <div>
                                        <span className={LABEL_BASE}>CDL Endorsements (Optional)</span>
                                        <div className="flex flex-wrap gap-2">
                                            {Object.entries(endorsementOptions).map(([code, lbl]) => (
                                                <label key={code} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700 cursor-pointer">
                                                    <input type="checkbox" checked={data.driver.endorsements.includes(code)} onChange={() => toggleEndorsement(code)} className="rounded border-slate-300 text-vivid-red" />
                                                    <span><strong>{code}</strong> - {lbl}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Driver Documents Upload */}
                                    <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                        <div className="bg-slate-100 px-4 py-2.5 text-xs font-extrabold text-dark-blue">
                                            Upload Driver Documents (Saved to Google Drive)
                                        </div>
                                        <div className="p-4 space-y-3">
                                            {Object.entries(documentTypes).map(([key, label]) => {
                                                const doc = data.driver_documents[key];
                                                return (
                                                    <div key={key} className="flex flex-wrap items-center justify-between gap-3 border-b last:border-b-0 border-slate-100 pb-2.5 last:pb-0 text-xs">
                                                        <div className="font-bold text-slate-800 min-w-[150px]">{label}</div>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <input
                                                                type="date"
                                                                value={doc?.expires_at || ""}
                                                                onChange={(e) => updateDriverDoc(key, { expires_at: e.target.value })}
                                                                className="h-9 rounded-lg border border-slate-300 px-2 text-xs text-slate-700"
                                                            />
                                                            <label className="cursor-pointer px-3 py-1.5 rounded-lg border border-dark-blue text-dark-blue hover:bg-dark-blue hover:text-white font-bold transition">
                                                                <span>{doc?.file ? doc.file.name : "Choose File"}</span>
                                                                <input
                                                                    type="file"
                                                                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                                                                    className="hidden"
                                                                    onChange={(e) => updateDriverDoc(key, { file: e.target.files?.[0] || null })}
                                                                />
                                                            </label>
                                                        </div>
                                                    </div>
                                                );
                                            })}

                                            <label className="flex items-center gap-2 pt-2 text-xs font-semibold text-dark-blue cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={data.driver.send_upload_link}
                                                    onChange={(e) => updateDriver({ send_upload_link: e.target.checked })}
                                                    className="rounded border-slate-300 text-vivid-red"
                                                />
                                                <span>Or send secure document upload link via email to driver</span>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Driver Payment Setup (Strictly Separate from WFT Service Fees!) */}
                                    <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                        <div className="bg-dark-blue px-4 py-2.5 flex items-center justify-between">
                                            <span className="text-xs font-extrabold text-white">
                                                Driver Payment Setup (Separate from WFT Service Fees)
                                            </span>
                                            <div className="flex items-center gap-3 text-[11px] font-bold text-white">
                                                <label className="inline-flex items-center gap-1 cursor-pointer">
                                                    <input
                                                        type="radio"
                                                        checked={data.driver_payment.mode === "now"}
                                                        onChange={() => setData("driver_payment", { ...data.driver_payment, mode: "now" })}
                                                        className="text-vivid-red"
                                                    />
                                                    <span>Set Up Now</span>
                                                </label>
                                                <label className="inline-flex items-center gap-1 cursor-pointer">
                                                    <input
                                                        type="radio"
                                                        checked={data.driver_payment.mode === "later"}
                                                        onChange={() => setData("driver_payment", { ...data.driver_payment, mode: "later" })}
                                                        className="text-vivid-red"
                                                    />
                                                    <span>Skip &amp; Add Later</span>
                                                </label>
                                            </div>
                                        </div>

                                        {data.driver_payment.mode === "now" && (
                                            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
                                                <div>
                                                    <label className={LABEL_BASE}>Payment Method</label>
                                                    <select
                                                        value={data.driver_payment.payment_method}
                                                        onChange={(e) => setData("driver_payment", { ...data.driver_payment, payment_method: e.target.value })}
                                                        className={INPUT_BASE}
                                                    >
                                                        {Object.entries(driverPaymentMethods).map(([k, lbl]) => (
                                                            <option key={k} value={k}>{lbl}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>Rate / Amount</label>
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        min="0"
                                                        value={data.driver_payment.rate_amount}
                                                        onChange={(e) => setData("driver_payment", { ...data.driver_payment, rate_amount: e.target.value })}
                                                        placeholder="e.g. 70 or 1200"
                                                        className={INPUT_BASE}
                                                    />
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>Frequency</label>
                                                    <select
                                                        value={data.driver_payment.payment_frequency}
                                                        onChange={(e) => setData("driver_payment", { ...data.driver_payment, payment_frequency: e.target.value })}
                                                        className={INPUT_BASE}
                                                    >
                                                        <option value="Weekly">Weekly</option>
                                                        <option value="Bi-Weekly">Bi-Weekly</option>
                                                        <option value="Monthly">Monthly</option>
                                                        <option value="Per Load">Per Load</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>Pay Agreement (Optional)</label>
                                                    <input
                                                        type="file"
                                                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                                                        onChange={(e) => setData("driver_payment", { ...data.driver_payment, pay_agreement: e.target.files?.[0] || null })}
                                                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
                                                    />
                                                </div>
                                                <div className="sm:col-span-2 lg:col-span-4 text-[11px] text-slate-500">
                                                    Effective date is automatically recorded when the driver&apos;s first load starts in WFT.
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={() => setStep(2)}
                                    className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                    &larr; Back
                                </button>
                                <button
                                    type="button"
                                    disabled={!canProceedStep3}
                                    onClick={() => setStep(4)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold disabled:opacity-40 transition border-b-[3px] border-vivid-red"
                                >
                                    Continue to WFT Payments &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 4 (Step 5 of 6): WFT PAYMENTS & AGREEMENTS */}
                {step === 4 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">WFT Payments &amp; Agreements</h3>
                                <p className="text-[11px] text-white/75">
                                    Choose the WFT services you will use. These fees apply even when the vehicle is owned by WFT.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 5 of 6
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            <PaymentOptionsPanel
                                value={data.payment_options}
                                onChange={(next) => setData("payment_options", next)}
                                vehicles={data.vehicles}
                                expenseTypes={expenseTypes}
                                paymentMethods={paymentMethods}
                                additionalServices={additionalServices}
                                dispatcherPaymentMethods={dispatcherPaymentMethods}
                                existingDispatchers={existingDispatchers}
                                isWftOwned={isWftOwned}
                            />

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={() => setStep(3)}
                                    className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                    &larr; Back
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setStep(5)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition border-b-[3px] border-vivid-red"
                                >
                                    Continue to Review &amp; Submit &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 5 (Step 6 of 6): REVIEW & SUBMIT */}
                {step === 5 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">Review &amp; Submit</h3>
                                <p className="text-[11px] text-white/75">
                                    Review every section below. Use the Edit button on any section to make changes before submitting.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 6 of 6
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-4">
                            {/* 1. Registration Type & WFT Connection */}
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">1. Registration Type &amp; WFT Connection</span>
                                    <button type="button" onClick={() => setStep(1)} className="text-xs font-bold text-vivid-red hover:underline">Edit</button>
                                </div>
                                <div className="p-4 flex flex-wrap gap-6 text-xs text-slate-700">
                                    <div>Registration Type: <strong>{modeTitle}</strong></div>
                                    <div>WFT Carrier Connection: <strong className="text-emerald-700">Connected ({wftCompany.legal_name})</strong></div>
                                    <div>Tracking Mode: <strong>{isWftOwned ? "WFT-Owned (Full Expense & Pay Tracking)" : "Customer-Owned (Selected Services Only)"}</strong></div>
                                </div>
                            </div>

                            {/* 2. Vehicles & Trailers */}
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">2. Vehicle &amp; Trailer Information ({data.vehicles.length})</span>
                                    <button type="button" onClick={() => setStep(2)} className="text-xs font-bold text-vivid-red hover:underline">Edit</button>
                                </div>
                                <div className="p-4 space-y-2 text-xs text-slate-700">
                                    {data.vehicles.map((v, i) => (
                                        <div key={i} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap justify-between gap-2">
                                            <div>
                                                <strong>{v.vehicle_type}</strong>: {v.year} {v.make} {v.model} &bull; VIN: {v.vin} &bull; Plate: {v.license_plate} ({v.registration_state})
                                            </div>
                                            <div className="flex gap-2">
                                                <span className="px-2 py-0.5 rounded-full bg-dark-blue/10 text-dark-blue font-bold text-[10px]">Truck: {v.ownership_type}</span>
                                                {v.has_trailer && (
                                                    <span className="px-2 py-0.5 rounded-full bg-purple/10 text-dark-purple font-bold text-[10px]">
                                                        Trailer: {v.trailer.ownership_type}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* 3. Driver Information & Payment */}
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">3. Driver Information, Documents &amp; Payment</span>
                                    <button type="button" onClick={() => setStep(3)} className="text-xs font-bold text-vivid-red hover:underline">Edit</button>
                                </div>
                                <div className="p-4 text-xs text-slate-700">
                                    {isVehicleOnly ? (
                                        <span className="text-slate-500">No driver added now (WFT Vehicle Only — driver can be assigned later).</span>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <div><span className="text-[10px] font-bold uppercase text-slate-400 block">Driver</span><strong>{data.driver.full_legal_name}</strong> ({data.driver.email})</div>
                                            <div><span className="text-[10px] font-bold uppercase text-slate-400 block">License</span>{data.driver.license_category} ({data.driver.license_class}) #{data.driver.license_number}</div>
                                            <div><span className="text-[10px] font-bold uppercase text-slate-400 block">Documents</span>{uploadedDriverDocsCount} uploaded</div>
                                            <div className="sm:col-span-3">
                                                <span className="text-[10px] font-bold uppercase text-slate-400 block">Driver Payment</span>
                                                {data.driver_payment.mode === "now" && data.driver_payment.rate_amount
                                                    ? `${driverPaymentMethods[data.driver_payment.payment_method]} — ${data.driver_payment.rate_amount} (${data.driver_payment.payment_frequency}, Effective on First Load)`
                                                    : "Skipped during registration (can be added later)"}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* 4. WFT Services & Payment Methods */}
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">4. WFT Services, Expenses &amp; Payment Methods</span>
                                    <button type="button" onClick={() => setStep(4)} className="text-xs font-bold text-vivid-red hover:underline">Edit</button>
                                </div>
                                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-400 block">WFT Service Fees</span>
                                        {data.payment_options.dispatching_enabled && <div>Dispatching: <strong>{data.payment_options.dispatching_rate_amount || "TBD"}</strong> ({data.payment_options.dispatching_billing_frequency})</div>}
                                        {data.payment_options.business_mgmt_enabled && <div>Business Mgmt: <strong>{data.payment_options.business_mgmt_rate_amount || "TBD"}</strong> ({data.payment_options.business_mgmt_pricing_type === "percentage" ? "%" : "$"} / {data.payment_options.business_mgmt_billing_frequency})</div>}
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Payment Methods &amp; Agreement</span>
                                        <div>{data.payment_options.payment_methods.join(", ") || "None selected"}</div>
                                        {data.payment_options.agreement_file && <div className="text-emerald-700 font-semibold">Agreement: {data.payment_options.agreement_file.name}</div>}
                                    </div>
                                </div>
                            </div>

                            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={confirmed}
                                    onChange={(e) => setConfirmed(e.target.checked)}
                                    className="mt-0.5 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                />
                                <span>
                                    I confirm all WFT vehicle, trailer, driver, and payment agreement details are accurate and ready for Admin review.
                                </span>
                            </label>

                            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                                <button
                                    type="button"
                                    onClick={() => setStep(4)}
                                    className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                    &larr; Back
                                </button>
                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        disabled={savingDraft}
                                        onClick={handleSaveDraft}
                                        className="px-5 py-2.5 rounded-xl border border-dark-blue text-dark-blue hover:bg-blue-50 text-xs font-bold transition"
                                    >
                                        {savingDraft ? "Saving..." : "Save for Later"}
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={processing || !confirmed}
                                        className="px-8 py-3 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold shadow-md disabled:opacity-40 transition border-b-[3px] border-vivid-red"
                                    >
                                        {processing ? "Submitting..." : "Submit Registration →"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </form>
        </AuthenticatedLayout>
    );
}
