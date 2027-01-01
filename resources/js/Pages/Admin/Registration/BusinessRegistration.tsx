import InputError from "@/Components/InputError";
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
import InteractiveW9Form, {
    emptyW9Data,
    W9FormData,
} from "@/Components/W9/InteractiveW9Form";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";

interface InitialDriverDraft {
    is_business_owner: boolean;
    assigned_vehicle_index: string;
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
    setup_payment: boolean;
    payment_method: string;
    rate_amount: string;
    payment_frequency: string;
    effective_date: string;
    pay_agreement: File | null;
}

interface DraftRecord {
    id: number;
    draft_uid: string;
    current_step: number;
    payload: Record<string, any>;
}

interface Props {
    documentTypes: Record<string, string>;
    requiredDocuments: string[];
    endorsementOptions: Record<string, string>;
    vehicleTypes: string[];
    truckOwnershipTypes: string[];
    trailerOwnershipTypes: string[];
    vehicleStatuses: string[];
    expenseTypes: Record<string, string>;
    paymentMethods: string[];
    additionalServices: Record<string, string>;
    driverPaymentMethods: Record<string, string>;
    dispatcherPaymentMethods: Record<string, string>;
    existingDispatchers: DispatcherOption[];
    googleDriveConfigured: boolean;
    googleDriveFolderUrl: string;
    draft?: DraftRecord | null;
}

const emptyDriver = (): InitialDriverDraft => ({
    is_business_owner: false,
    assigned_vehicle_index: "",
    full_legal_name: "",
    date_of_birth: "",
    phone: "",
    email: "",
    address: "",
    license_number: "",
    license_state: "GA",
    license_category: "CDL",
    license_class: "Class A",
    endorsements: [],
    restrictions: "",
    license_expires_at: "",
    medical_card_expires_at: "",
    setup_payment: false,
    payment_method: "percentage_of_load",
    rate_amount: "",
    payment_frequency: "Weekly",
    effective_date: "",
    pay_agreement: null,
});

const INPUT_BASE =
    "h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition";

const LABEL_BASE =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5";

type StepNum = 1 | 2 | 3 | 4 | 5 | 6;

export default function BusinessRegistration({
    documentTypes,
    requiredDocuments,
    endorsementOptions,
    vehicleTypes,
    truckOwnershipTypes,
    trailerOwnershipTypes,
    vehicleStatuses,
    expenseTypes,
    paymentMethods,
    additionalServices,
    driverPaymentMethods,
    dispatcherPaymentMethods,
    existingDispatchers,
    draft,
}: Props) {
    const initialStep = Math.min(Math.max(draft?.current_step || 1, 1), 6) as StepNum;
    const [step, setStep] = useState<StepNum>(initialStep);
    const [confirmed, setConfirmed] = useState(false);
    const [savingDraft, setSavingDraft] = useState(false);
    const [showW9Modal, setShowW9Modal] = useState(false);
    const [w9Draft, setW9Draft] = useState<W9FormData>(emptyW9Data());
    const [w9ModalError, setW9ModalError] = useState<string | null>(null);
    const [usdotDuplicate, setUsdotDuplicate] = useState<{
        exists: boolean;
        company?: { id: number; company_uid: string; legal_name: string };
    } | null>(null);

    const p = draft?.payload || {};

    const { data, setData, post, processing, errors } = useForm<{
        draft_id: number | null;
        legal_name: string;
        dba_name: string;
        email: string;
        phone: string;
        address: string;
        owner_full_name: string;
        usdot_number: string;
        mc_number: string;
        documents: Record<string, { file: File | null; expires_at: string }>;
        send_owner_upload_link: boolean;
        owner_link_email: string;
        send_w9_email: boolean;
        w9_recipient_email: string;
        w9_data: W9FormData | null;
        vehicles: VehicleDraft[];
        drivers: InitialDriverDraft[];
        payment_options: PaymentOptionsDraft;
    }>({
        draft_id: draft?.id ?? null,
        legal_name: p.legal_name || "",
        dba_name: p.dba_name || "",
        email: p.email || "",
        phone: p.phone || "",
        address: p.address || "",
        owner_full_name: p.owner_full_name || "",
        usdot_number: p.usdot_number || "",
        mc_number: p.mc_number || "",
        documents: {
            usdot_registration: { file: null, expires_at: p.documents?.usdot_registration?.expires_at || "" },
            mc_authority: { file: null, expires_at: p.documents?.mc_authority?.expires_at || "" },
            business_registration: { file: null, expires_at: p.documents?.business_registration?.expires_at || "" },
            w9_form: { file: null, expires_at: p.documents?.w9_form?.expires_at || "" },
        },
        send_owner_upload_link: Boolean(p.send_owner_upload_link),
        owner_link_email: p.owner_link_email || "",
        send_w9_email: Boolean(p.send_w9_email),
        w9_recipient_email: p.w9_recipient_email || "",
        w9_data: null,
        vehicles: Array.isArray(p.vehicles) ? p.vehicles : [],
        drivers: Array.isArray(p.drivers)
            ? p.drivers.map((d: any) => ({ ...emptyDriver(), ...d, pay_agreement: null }))
            : [],
        payment_options: p.payment_options
            ? {
                  ...emptyPaymentOptions(expenseTypes),
                  ...p.payment_options,
                  agreement_file: null,
                  dispatcher_agreement_file: null,
              }
            : emptyPaymentOptions(expenseTypes),
    });

    const formatPhone = (raw: string): string => {
        const digits = raw.replace(/\D/g, "").slice(0, 10);
        if (digits.length <= 3) return digits;
        if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    };

    const phoneDigits = data.phone.replace(/\D/g, "");
    const isPhoneValid = phoneDigits.length === 10;

    const checkUsdotDuplicate = async (val: string) => {
        const trimmed = val.trim();
        if (!trimmed) {
            setUsdotDuplicate(null);
            return;
        }
        try {
            const res = await fetch(
                `${route("admin.registration.check-usdot")}?usdot=${encodeURIComponent(trimmed)}`,
            );
            const json = await res.json();
            setUsdotDuplicate(json);
        } catch {
            // ignore
        }
    };

    const canProceedStep1 =
        data.legal_name.trim() !== "" &&
        data.email.trim() !== "" &&
        isPhoneValid &&
        data.address.trim() !== "" &&
        data.owner_full_name.trim() !== "" &&
        data.usdot_number.trim() !== "" &&
        !usdotDuplicate?.exists;

    const updateDoc = (
        key: string,
        patch: Partial<{ file: File | null; expires_at: string }>,
    ) => {
        setData("documents", {
            ...data.documents,
            [key]: { ...data.documents[key], ...patch },
        });
    };

    // Vehicle helpers (Step 3)
    const addVehicleRow = () =>
        setData("vehicles", [...data.vehicles, emptyVehicle()]);
    const removeVehicleRow = (index: number) =>
        setData("vehicles", data.vehicles.filter((_, i) => i !== index));
    const updateVehicleRow = (index: number, patch: Partial<VehicleDraft>) => {
        const next = [...data.vehicles];
        next[index] = { ...next[index], ...patch };
        setData("vehicles", next);
    };

    // Driver helpers (Step 4)
    const addDriverRow = (asBusinessOwner = false) => {
        const drv = emptyDriver();
        if (asBusinessOwner) {
            drv.is_business_owner = true;
            drv.full_legal_name = data.owner_full_name;
            drv.email = data.email;
            drv.phone = data.phone;
            drv.address = data.address;
        }
        setData("drivers", [...data.drivers, drv]);
    };
    const removeDriverRow = (index: number) =>
        setData("drivers", data.drivers.filter((_, i) => i !== index));
    const updateDriverRow = (index: number, patch: Partial<InitialDriverDraft>) => {
        const next = [...data.drivers];
        next[index] = { ...next[index], ...patch };
        setData("drivers", next);
    };
    const toggleDriverEndorsement = (index: number, code: string) => {
        const current = data.drivers[index].endorsements;
        const next = current.includes(code)
            ? current.filter((c) => c !== code)
            : [...current, code];
        updateDriverRow(index, { endorsements: next });
    };

    // Live CDL check for driver -> vehicle assignment
    const getDriverVehicleError = (drv: InitialDriverDraft): string | null => {
        if (drv.assigned_vehicle_index === "") return null;
        const veh = data.vehicles[Number(drv.assigned_vehicle_index)];
        if (!veh) return null;
        if (veh.vehicle_type === "Semi Truck") {
            if (drv.license_category !== "CDL" || drv.license_class !== "Class A") {
                return "A Semi Truck strictly requires a valid CDL Class A license.";
            }
        }
        return null;
    };

    const handleSaveDraft = () => {
        setSavingDraft(true);
        const serializablePayload = {
            legal_name: data.legal_name,
            dba_name: data.dba_name,
            email: data.email,
            phone: data.phone,
            address: data.address,
            owner_full_name: data.owner_full_name,
            usdot_number: data.usdot_number,
            mc_number: data.mc_number,
            send_owner_upload_link: data.send_owner_upload_link,
            owner_link_email: data.owner_link_email,
            documents: Object.fromEntries(
                Object.entries(data.documents).map(([k, v]) => [
                    k,
                    { expires_at: v.expires_at },
                ]),
            ),
            vehicles: data.vehicles,
            drivers: data.drivers.map(({ pay_agreement, ...rest }) => rest),
            payment_options: {
                ...data.payment_options,
                agreement_file: null,
                dispatcher_agreement_file: null,
            },
        };

        router.post(
            route("admin.registration.drafts.save"),
            {
                draft_id: data.draft_id,
                registration_type: "trucking_business",
                title: data.legal_name || "Trucking Business Draft",
                current_step: step,
                payload: serializablePayload as any,
            },
            {
                onFinish: () => setSavingDraft(false),
            },
        );
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route("admin.registration.business.store"), { forceFormData: true });
    };

    const steps: { num: StepNum; label: string }[] = [
        { num: 1, label: "Business Info" },
        { num: 2, label: "Documents" },
        { num: 3, label: "Vehicles" },
        { num: 4, label: "Initial Drivers" },
        { num: 5, label: "Payment Options" },
        { num: 6, label: "Review & Submit" },
    ];

    const missingRequiredCount = requiredDocuments.filter(
        (key) => !data.documents[key]?.file && !(key === "w9_form" && Boolean(data.w9_data)),
    ).length;

    const uploadedDocCount =
        Object.values(data.documents).filter((d) => d?.file).length +
        (data.w9_data && !data.documents.w9_form?.file ? 1 : 0);

    const totalTrailers = data.vehicles.filter(
        (v) =>
            v.has_trailer &&
            (v.vehicle_type === "Semi Truck" || v.vehicle_type === "Box Truck"),
    ).length;

    const selectedExpenseList = Object.entries(data.payment_options.expenses)
        .filter(([, cfg]) => cfg.enabled)
        .map(([k, cfg]) => `${expenseTypes[k]} (${cfg.payment_frequency})`);

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5 flex-wrap">
                            <span>Register a Trucking Business</span>
                            <span className="text-[11px] bg-vivid-red text-white font-bold px-2.5 py-0.5 rounded-full">
                                Step {step} of 6
                            </span>
                            {draft && (
                                <span className="text-[11px] bg-amber-100 text-amber-800 font-bold px-2.5 py-0.5 rounded-full">
                                    Resuming {draft.draft_uid}
                                </span>
                            )}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Business Info &rarr; Documents &rarr; Vehicle Registration &rarr; Initial Drivers &rarr; Payment Options &rarr; Review &amp; Submit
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
            <Head title="Register a Trucking Business - Wright Finder Trans" />

            <form onSubmit={submit} className="max-w-6xl mx-auto space-y-6">
                {/* 6-Step Visual Stepper */}
                <div className="bg-white border border-slate-200/80 rounded-2xl px-5 py-4 shadow-sm overflow-x-auto">
                    <div className="flex items-center justify-between min-w-[560px]">
                        {steps.map((s, idx) => {
                            const done = step > s.num;
                            const active = step === s.num;
                            return (
                                <div key={s.num} className="flex items-center flex-1 last:flex-none">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (s.num < step || canProceedStep1) {
                                                setStep(s.num);
                                            }
                                        }}
                                        className="flex flex-col items-center gap-1.5 group"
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
                                            {done ? "✓" : s.num}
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
                                            className={`flex-1 h-0.5 mx-2.5 rounded-full transition-colors ${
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
                        <div className="font-bold">Please fix the following before submitting:</div>
                        {Object.entries(errors).map(([k, msg]) => (
                            <div key={k}>&bull; {msg}</div>
                        ))}
                    </div>
                )}

                {/* STEP 1: BUSINESS INFORMATION */}
                {step === 1 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">Business Information</h3>
                                <p className="text-[11px] text-white/75">
                                    Saved as one unique company profile (WFT-XXXX). Duplicate USDOT numbers are automatically prevented.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-white/15 text-white">
                                Step 1 of 6
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 items-start">
                                <div>
                                    <label className={LABEL_BASE}>
                                        Legal Business Name <span className="text-vivid-red">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={data.legal_name}
                                        onChange={(e) => setData("legal_name", e.target.value)}
                                        placeholder="e.g. Sample Trucking LLC"
                                        className={INPUT_BASE}
                                    />
                                    <InputError message={errors.legal_name} className="mt-1" />
                                </div>

                                <div>
                                    <label className={LABEL_BASE}>DBA Name (Optional)</label>
                                    <input
                                        type="text"
                                        value={data.dba_name}
                                        onChange={(e) => setData("dba_name", e.target.value)}
                                        placeholder="Doing Business As (optional)"
                                        className={INPUT_BASE}
                                    />
                                </div>

                                <div>
                                    <label className={LABEL_BASE}>
                                        Business Email <span className="text-vivid-red">*</span>
                                    </label>
                                    <input
                                        type="email"
                                        required
                                        value={data.email}
                                        onChange={(e) => {
                                            setData("email", e.target.value);
                                            if (!data.owner_link_email) {
                                                setData("owner_link_email", e.target.value);
                                            }
                                        }}
                                        placeholder="dispatch@company.com"
                                        className={INPUT_BASE}
                                    />
                                    <InputError message={errors.email} className="mt-1" />
                                </div>

                                <div>
                                    <label className={LABEL_BASE}>
                                        Business Phone <span className="text-vivid-red">*</span>
                                    </label>
                                    <input
                                        type="tel"
                                        inputMode="numeric"
                                        required
                                        maxLength={14}
                                        value={data.phone}
                                        onChange={(e) => setData("phone", formatPhone(e.target.value))}
                                        placeholder="(555) 123-4567"
                                        className={`h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition ${
                                            data.phone.length === 0
                                                ? "border-slate-300 focus:border-dark-blue focus:ring-dark-blue/15"
                                                : isPhoneValid
                                                  ? "border-emerald-500 focus:border-emerald-500 focus:ring-emerald-500/20"
                                                  : "border-vivid-red focus:border-vivid-red focus:ring-vivid-red/20"
                                        }`}
                                    />
                                    {data.phone.length > 0 && (
                                        <p className={`mt-1 text-[11px] font-semibold ${isPhoneValid ? "text-emerald-600" : "text-vivid-red"}`}>
                                            {isPhoneValid
                                                ? "✓ Valid 10-digit phone number"
                                                : `${phoneDigits.length}/10 digits — enter a valid 10-digit U.S. phone number`}
                                        </p>
                                    )}
                                    <InputError message={errors.phone} className="mt-1" />
                                </div>

                                <div className="md:col-span-2">
                                    <label className={LABEL_BASE}>
                                        Business Address <span className="text-vivid-red">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={data.address}
                                        onChange={(e) => setData("address", e.target.value)}
                                        placeholder="Street address, City, State, ZIP"
                                        className={INPUT_BASE}
                                    />
                                    <InputError message={errors.address} className="mt-1" />
                                </div>

                                <div>
                                    <label className={LABEL_BASE}>
                                        Owner&apos;s Full Name <span className="text-vivid-red">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={data.owner_full_name}
                                        onChange={(e) => {
                                            setData("owner_full_name", e.target.value);
                                            if (!data.payment_options.billing_contact) {
                                                setData("payment_options", {
                                                    ...data.payment_options,
                                                    billing_contact: e.target.value,
                                                });
                                            }
                                        }}
                                        placeholder="Owner full legal name"
                                        className={INPUT_BASE}
                                    />
                                    <InputError message={errors.owner_full_name} className="mt-1" />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className={LABEL_BASE}>
                                            USDOT Number <span className="text-vivid-red">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={data.usdot_number}
                                            onChange={(e) => setData("usdot_number", e.target.value)}
                                            onBlur={(e) => checkUsdotDuplicate(e.target.value)}
                                            placeholder="e.g. 4409707"
                                            className={INPUT_BASE}
                                        />
                                        <InputError message={errors.usdot_number} className="mt-1" />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>MC Number (Optional)</label>
                                        <input
                                            type="text"
                                            value={data.mc_number}
                                            onChange={(e) => setData("mc_number", e.target.value)}
                                            placeholder="e.g. 1822739"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                </div>
                            </div>

                            {usdotDuplicate?.exists && usdotDuplicate.company && (
                                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                                    <strong>Duplicate USDOT Detected:</strong> Already registered to{" "}
                                    <Link
                                        href={route("admin.companies.show", usdotDuplicate.company.id)}
                                        className="font-bold underline"
                                    >
                                        {usdotDuplicate.company.legal_name} ({usdotDuplicate.company.company_uid})
                                    </Link>
                                    .
                                </div>
                            )}

                            <div className="pt-5 border-t border-slate-100 flex items-center justify-between">
                                <Link
                                    href={route("admin.registration.index")}
                                    className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                                >
                                    &larr; Back
                                </Link>
                                <button
                                    type="button"
                                    disabled={!canProceedStep1}
                                    onClick={() => setStep(2)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition disabled:opacity-40 border-b-[3px] border-vivid-red"
                                >
                                    Continue to Documents &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 2: BUSINESS DOCUMENTS */}
                {step === 2 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">Business Documents</h3>
                                <p className="text-[11px] text-white/75">
                                    Upload files directly to Google Drive or send a secure upload link to the business owner.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-white/15 text-white">
                                Step 2 of 6
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        <tr>
                                            <th className="py-3 px-4">Document Type</th>
                                            <th className="py-3 px-4">Selected File</th>
                                            <th className="py-3 px-4">Expiration Date</th>
                                            <th className="py-3 px-4">Status</th>
                                            <th className="py-3 px-4 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {Object.entries(documentTypes).map(([key, label]) => {
                                            const isReq = requiredDocuments.includes(key);
                                            const doc = data.documents[key];
                                            const isDigitalW9Signed = key === "w9_form" && Boolean(data.w9_data);
                                            const uploaded = Boolean(doc?.file) || isDigitalW9Signed;
                                            return (
                                                <tr key={key} className="hover:bg-slate-50/50">
                                                    <td className="py-3.5 px-4">
                                                        <div className="font-bold text-slate-900">
                                                            {label}{" "}
                                                            {isReq && <span className="text-vivid-red">*</span>}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400">
                                                            {key === "w9_form"
                                                                ? "Fill & e-sign IRS Form W-9 digitally or email to owner"
                                                                : isReq
                                                                  ? "Required"
                                                                  : "Optional if applicable"}
                                                        </div>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-slate-600 max-w-[200px] truncate">
                                                        {isDigitalW9Signed
                                                            ? `Digital W-9 Signed (${data.w9_data?.line1_name})`
                                                            : doc?.file
                                                              ? doc.file.name
                                                              : data.send_w9_email && key === "w9_form"
                                                                ? "Will email digital W-9 to sign"
                                                                : "—"}
                                                    </td>
                                                    <td className="py-3.5 px-4">
                                                        <input
                                                            type="date"
                                                            value={doc?.expires_at || ""}
                                                            onChange={(e) =>
                                                                updateDoc(key, { expires_at: e.target.value })
                                                            }
                                                            className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-700"
                                                        />
                                                    </td>
                                                    <td className="py-3.5 px-4 whitespace-nowrap">
                                                        <span
                                                            className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                                                uploaded
                                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                    : data.send_w9_email && key === "w9_form"
                                                                      ? "bg-amber-50 text-amber-800 border-amber-200"
                                                                      : "bg-rose-50 text-vivid-red border-rose-200"
                                                            }`}
                                                        >
                                                            {isDigitalW9Signed
                                                                ? "Signed Digitally"
                                                                : doc?.file
                                                                  ? "Uploaded"
                                                                  : data.send_w9_email && key === "w9_form"
                                                                    ? "Email to Sign"
                                                                    : "Missing"}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                                                        {key === "w9_form" && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setW9ModalError(null);
                                                                    setW9Draft(
                                                                        data.w9_data ||
                                                                            emptyW9Data({
                                                                                line1_name: data.legal_name,
                                                                                line2_business_name: data.dba_name,
                                                                                address_line: data.address,
                                                                                requester_name_address: "Wright Finder Trans LLC",
                                                                            }),
                                                                    );
                                                                    setShowW9Modal(true);
                                                                }}
                                                                className="inline-flex items-center px-3.5 py-1.5 rounded-lg bg-vivid-red hover:bg-red-700 text-white text-xs font-bold transition shadow-sm"
                                                            >
                                                                {isDigitalW9Signed ? "Edit Digital W-9" : "Fill & Sign W-9"}
                                                            </button>
                                                        )}
                                                        <label className="cursor-pointer inline-flex items-center px-3.5 py-1.5 rounded-lg border border-dark-blue text-dark-blue hover:bg-dark-blue hover:text-white text-xs font-bold transition">
                                                            <span>{doc?.file ? "Replace" : "Upload File"}</span>
                                                            <input
                                                                type="file"
                                                                accept=".pdf,.jpg,.jpeg,.png,.webp"
                                                                className="hidden"
                                                                onChange={(e) =>
                                                                    updateDoc(key, {
                                                                        file: e.target.files?.[0] || null,
                                                                    })
                                                                }
                                                            />
                                                        </label>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Email Digital Form W-9 Option */}
                            <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <label className="flex items-start gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={data.send_w9_email}
                                        disabled={Boolean(data.w9_data)}
                                        onChange={(e) =>
                                            setData("send_w9_email", e.target.checked)
                                        }
                                        className="mt-0.5 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                    />
                                    <div>
                                        <div className="text-xs font-bold text-slate-900">
                                            Email Digital Form W-9 (Rev. March 2024) to Owner to Complete &amp; Sign
                                        </div>
                                        <p className="text-[11px] text-slate-600 mt-0.5">
                                            Automatically emails a secure W-9 signing link so the owner can fill, e-sign, and submit for Admin review &amp; A4 PDF Google Drive export.
                                        </p>
                                    </div>
                                </label>

                                {data.send_w9_email && !data.w9_data && (
                                    <input
                                        type="email"
                                        value={data.w9_recipient_email || data.email}
                                        onChange={(e) => setData("w9_recipient_email", e.target.value)}
                                        placeholder="owner@company.com"
                                        className="h-10 w-full sm:w-64 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800"
                                    />
                                )}
                            </div>

                            {/* Digital W-9 Modal */}
                            {showW9Modal && (
                                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center overflow-y-auto p-4 sm:p-8">
                                    <div className="bg-slate-100 rounded-3xl max-w-4xl w-full shadow-2xl overflow-hidden border border-slate-300">
                                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between text-white">
                                            <div>
                                                <div className="text-sm font-extrabold">
                                                    Fill &amp; Sign IRS Form W-9 (Rev. March 2024) Digitally
                                                </div>
                                                <div className="text-[11px] text-white/75">
                                                    Filled data saves to the database for Admin review, A4 PDF export, and Google Drive upload.
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setShowW9Modal(false)}
                                                className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold"
                                            >
                                                Close
                                            </button>
                                        </div>

                                        <div className="p-4 sm:p-6 space-y-4">
                                            {w9ModalError && (
                                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-vivid-red">
                                                    {w9ModalError}
                                                </div>
                                            )}

                                            <InteractiveW9Form
                                                value={w9Draft}
                                                onChange={(next) => setW9Draft(next)}
                                            />

                                            <div className="flex justify-end gap-2 pt-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowW9Modal(false)}
                                                    className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const tinDigits =
                                                            w9Draft.tin_type === "ssn"
                                                                ? w9Draft.ssn_digits.replace(/\D/g, "")
                                                                : w9Draft.ein_digits.replace(/\D/g, "");
                                                        if (!w9Draft.line1_name.trim() || !w9Draft.address_line.trim() || !w9Draft.city_state_zip.trim()) {
                                                            setW9ModalError("Please fill Line 1 (Name), Line 5 (Address), and Line 6 (City, State, ZIP).");
                                                            return;
                                                        }
                                                        if (w9Draft.tax_classification === "llc" && !w9Draft.llc_tax_code) {
                                                            setW9ModalError("Please select the LLC tax classification code (C, S, or P).");
                                                            return;
                                                        }
                                                        if (tinDigits.length !== 9) {
                                                            setW9ModalError(`Please enter all 9 digits for your ${w9Draft.tin_type.toUpperCase()}.`);
                                                            return;
                                                        }
                                                        if (!w9Draft.signature_data && !w9Draft.signature_typed_name.trim()) {
                                                            setW9ModalError("Please draw or type your signature before saving.");
                                                            return;
                                                        }
                                                        setData((prev) => ({
                                                            ...prev,
                                                            w9_data: w9Draft,
                                                            send_w9_email: false,
                                                        }));
                                                        setShowW9Modal(false);
                                                    }}
                                                    className="px-6 py-2.5 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-extrabold shadow-sm"
                                                >
                                                    Save Signed Form W-9
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <label className="flex items-start gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={data.send_owner_upload_link}
                                        onChange={(e) =>
                                            setData("send_owner_upload_link", e.target.checked)
                                        }
                                        className="mt-0.5 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                    />
                                    <div>
                                        <div className="text-xs font-bold text-slate-900">
                                            Send Secure Upload Link to Business Owner
                                        </div>
                                        <p className="text-[11px] text-slate-600 mt-0.5">
                                            Let the owner upload missing documents themselves after submission.
                                        </p>
                                    </div>
                                </label>

                                {data.send_owner_upload_link && (
                                    <input
                                        type="email"
                                        value={data.owner_link_email || data.email}
                                        onChange={(e) => setData("owner_link_email", e.target.value)}
                                        placeholder="owner@company.com"
                                        className="h-10 w-full sm:w-64 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800"
                                    />
                                )}
                            </div>

                            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600">
                                <strong>Submission Policy:</strong>{" "}
                                {missingRequiredCount > 0
                                    ? `${missingRequiredCount} required document(s) missing — submission is still allowed and will be marked "Pending Documents".`
                                    : 'All required documents are ready — registration will be marked "Pending Review".'}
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
                                    onClick={() => setStep(3)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition border-b-[3px] border-vivid-red"
                                >
                                    Continue to Vehicle Registration &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 3: VEHICLE REGISTRATION (AFTER BUSINESS DOCUMENTS!) */}
                {step === 3 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-bold text-white">Vehicle Registration</h3>
                                <p className="text-[11px] text-white/75">
                                    Add one or multiple vehicles and trailers. Truck and trailer ownership &amp; financial records are tracked completely separately.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={addVehicleRow}
                                className="px-4 py-1.5 rounded-xl bg-vivid-red hover:bg-red-600 text-white text-xs font-bold transition"
                            >
                                + Add Vehicle
                            </button>
                        </div>

                        <div className="p-6 sm:p-8 space-y-5">
                            {data.vehicles.length === 0 ? (
                                <div className="rounded-2xl border-2 border-dashed border-slate-200 py-10 px-6 text-center space-y-3">
                                    <p className="text-sm font-bold text-slate-700">No vehicles added yet</p>
                                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                                        Click <strong>+ Add Vehicle</strong> to register trucks and trailers now (with ownership &amp; financial tracking), or skip and add vehicles anytime later from the company profile.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={addVehicleRow}
                                        className="px-5 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition"
                                    >
                                        + Add First Vehicle
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    {data.vehicles.map((veh, idx) => (
                                        <VehicleFormCard
                                            key={idx}
                                            index={idx}
                                            vehicle={veh}
                                            vehicleTypes={vehicleTypes}
                                            truckOwnershipTypes={truckOwnershipTypes}
                                            trailerOwnershipTypes={trailerOwnershipTypes}
                                            vehicleStatuses={vehicleStatuses}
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
                                </div>
                            )}

                            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
                                <strong>Note:</strong> Truck and trailer can have completely different ownership arrangements. Trailers provided by another company (e.g., Amazon) are never recorded as WFT-owned assets or loans.
                            </div>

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
                                    onClick={() => setStep(4)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition border-b-[3px] border-vivid-red"
                                >
                                    Continue to Initial Drivers &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 4: INITIAL DRIVERS (WITH OWNER-AS-DRIVER LINKING) */}
                {step === 4 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-bold text-white">Initial Drivers (Optional)</h3>
                                <p className="text-[11px] text-white/75">
                                    Add one or multiple drivers now, link the business owner as a driver without duplicate profiles, or skip and add drivers later.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => addDriverRow(true)}
                                    className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition border border-white/20"
                                >
                                    + Owner is Also a Driver
                                </button>
                                <button
                                    type="button"
                                    onClick={() => addDriverRow(false)}
                                    className="px-4 py-1.5 rounded-xl bg-vivid-red hover:bg-red-600 text-white text-xs font-bold transition"
                                >
                                    + Add Driver
                                </button>
                            </div>
                        </div>

                        <div className="p-6 sm:p-8 space-y-5">
                            {data.drivers.length === 0 ? (
                                <div className="rounded-2xl border-2 border-dashed border-slate-200 py-10 px-6 text-center">
                                    <p className="text-sm font-bold text-slate-700">No initial drivers added</p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Click <strong>+ Add Driver</strong> or <strong>+ Owner is Also a Driver</strong> above, or continue straight to Payment Options.
                                    </p>
                                </div>
                            ) : (
                                data.drivers.map((drv, idx) => {
                                    const qualErr = getDriverVehicleError(drv);
                                    return (
                                        <div key={idx} className="border border-slate-200 rounded-2xl p-5 bg-slate-50/60 space-y-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-extrabold uppercase tracking-wider text-dark-blue">
                                                        Driver #{idx + 1}
                                                    </span>
                                                    {drv.is_business_owner && (
                                                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-dark-purple/10 text-dark-purple border border-dark-purple/20">
                                                            Linked Business Owner Profile
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={drv.is_business_owner}
                                                            onChange={(e) =>
                                                                updateDriverRow(idx, {
                                                                    is_business_owner: e.target.checked,
                                                                })
                                                            }
                                                            className="rounded border-slate-300 text-vivid-red"
                                                        />
                                                        <span>Business Owner</span>
                                                    </label>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeDriverRow(idx)}
                                                        className="text-xs font-bold text-vivid-red hover:underline"
                                                    >
                                                        Remove Driver
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                                                <div>
                                                    <label className={LABEL_BASE}>Full Legal Name *</label>
                                                    <input type="text" required value={drv.full_legal_name} onChange={(e) => updateDriverRow(idx, { full_legal_name: e.target.value })} className={INPUT_BASE} />
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>Date of Birth *</label>
                                                    <input type="date" required value={drv.date_of_birth} onChange={(e) => updateDriverRow(idx, { date_of_birth: e.target.value })} className={INPUT_BASE} />
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>Phone *</label>
                                                    <input
                                                        type="tel"
                                                        inputMode="numeric"
                                                        required
                                                        maxLength={14}
                                                        placeholder="(555) 123-4567"
                                                        value={drv.phone}
                                                        onChange={(e) => updateDriverRow(idx, { phone: formatPhone(e.target.value) })}
                                                        className={INPUT_BASE}
                                                    />
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>Email *</label>
                                                    <input type="email" required value={drv.email} onChange={(e) => updateDriverRow(idx, { email: e.target.value })} className={INPUT_BASE} />
                                                </div>
                                                <div className="sm:col-span-2">
                                                    <label className={LABEL_BASE}>Home Address *</label>
                                                    <input type="text" required value={drv.address} onChange={(e) => updateDriverRow(idx, { address: e.target.value })} className={INPUT_BASE} />
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>License Category *</label>
                                                    <select
                                                        value={drv.license_category}
                                                        onChange={(e) => {
                                                            const cat = e.target.value as "CDL" | "Driver License";
                                                            updateDriverRow(idx, { license_category: cat, license_class: cat === "CDL" ? "Class A" : "Regular" });
                                                        }}
                                                        className={INPUT_BASE}
                                                    >
                                                        <option value="CDL">CDL</option>
                                                        <option value="Driver License">U.S. Driver License (Non-CDL)</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>License Class</label>
                                                    <select
                                                        value={drv.license_class}
                                                        disabled={drv.license_category !== "CDL"}
                                                        onChange={(e) => updateDriverRow(idx, { license_class: e.target.value })}
                                                        className={`${INPUT_BASE} disabled:bg-slate-100`}
                                                    >
                                                        {drv.license_category === "CDL" ? (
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
                                                    <select value={drv.license_state} onChange={(e) => updateDriverRow(idx, { license_state: e.target.value })} className={INPUT_BASE}>
                                                        {US_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>License Number *</label>
                                                    <input type="text" required value={drv.license_number} onChange={(e) => updateDriverRow(idx, { license_number: e.target.value })} className={INPUT_BASE} />
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>License Expiration *</label>
                                                    <input type="date" required value={drv.license_expires_at} onChange={(e) => updateDriverRow(idx, { license_expires_at: e.target.value })} className={INPUT_BASE} />
                                                </div>
                                                <div>
                                                    <label className={LABEL_BASE}>Medical Card Exp.</label>
                                                    <input type="date" value={drv.medical_card_expires_at} onChange={(e) => updateDriverRow(idx, { medical_card_expires_at: e.target.value })} className={INPUT_BASE} />
                                                </div>

                                                {data.vehicles.length > 0 && (
                                                    <div className="sm:col-span-3">
                                                        <label className={LABEL_BASE}>Assign to Registered Vehicle (Optional)</label>
                                                        <select
                                                            value={drv.assigned_vehicle_index}
                                                            onChange={(e) => updateDriverRow(idx, { assigned_vehicle_index: e.target.value })}
                                                            className={INPUT_BASE}
                                                        >
                                                            <option value="">Assign Vehicle Later</option>
                                                            {data.vehicles.map((v, vIdx) => (
                                                                <option key={vIdx} value={String(vIdx)}>
                                                                    Vehicle #{vIdx + 1}: {v.year} {v.make} {v.model} ({v.vehicle_type})
                                                                </option>
                                                            ))}
                                                        </select>
                                                        {qualErr && (
                                                            <p className="mt-1 text-xs font-bold text-vivid-red">{qualErr}</p>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            <div>
                                                <span className={LABEL_BASE}>CDL Endorsements (Optional)</span>
                                                <div className="flex flex-wrap gap-2">
                                                    {Object.entries(endorsementOptions).map(([code, label]) => (
                                                        <label key={code} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer">
                                                            <input type="checkbox" checked={drv.endorsements.includes(code)} onChange={() => toggleDriverEndorsement(idx, code)} className="rounded border-slate-300 text-vivid-red" />
                                                            <span><strong>{code}</strong> - {label}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}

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
                                    Continue to Payment Options &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 5: PAYMENT OPTIONS (AFTER INITIAL DRIVERS!) */}
                {step === 5 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">Payment Options</h3>
                                <p className="text-[11px] text-white/75">
                                    Configure WFT service fees, fleet payment management, expense tracking, payment methods, driver pay, and dispatcher assignment.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-white/15 text-white">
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
                            >
                                {/* SECTION F: DRIVER PAYMENTS (SEPARATE FROM WFT FEES & DISPATCHER PAY) */}
                                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                                    <div className="bg-dark-blue px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                                            F. Driver Payments (Separate from Company &amp; Dispatcher Pay)
                                        </h4>
                                        <span className="text-[10px] font-semibold text-white/75">
                                            Optional during registration — always available when adding a driver
                                        </span>
                                    </div>

                                    <div className="p-5 space-y-4">
                                        {data.drivers.length === 0 ? (
                                            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600">
                                                No initial drivers were added in Step 4. Driver payment setup will automatically be available whenever you add a driver later.
                                            </div>
                                        ) : (
                                            data.drivers.map((drv, idx) => (
                                                <div key={idx} className="rounded-2xl border border-slate-200 p-4 bg-slate-50/50 space-y-3">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div className="text-xs font-extrabold text-slate-900">
                                                            Driver #{idx + 1}: {drv.full_legal_name || "Unnamed Driver"}
                                                        </div>
                                                        <label className="inline-flex items-center gap-2 text-xs font-bold text-dark-blue cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={drv.setup_payment}
                                                                onChange={(e) =>
                                                                    updateDriverRow(idx, {
                                                                        setup_payment: e.target.checked,
                                                                    })
                                                                }
                                                                className="rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                                            />
                                                            <span>Set Up Driver Payment Now (Skip to add later)</span>
                                                        </label>
                                                    </div>

                                                    {drv.setup_payment && (
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-200">
                                                            <div>
                                                                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                                                    Payment Method *
                                                                </label>
                                                                <select
                                                                    value={drv.payment_method}
                                                                    onChange={(e) =>
                                                                        updateDriverRow(idx, {
                                                                            payment_method: e.target.value,
                                                                        })
                                                                    }
                                                                    className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                                                                >
                                                                    {Object.entries(driverPaymentMethods).map(
                                                                        ([k, lbl]) => (
                                                                            <option key={k} value={k}>
                                                                                {lbl}
                                                                            </option>
                                                                        ),
                                                                    )}
                                                                </select>
                                                            </div>

                                                            <div>
                                                                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                                                    Rate / Amount *
                                                                </label>
                                                                <input
                                                                    type="number"
                                                                    step="0.01"
                                                                    min="0"
                                                                    value={drv.rate_amount}
                                                                    onChange={(e) =>
                                                                        updateDriverRow(idx, {
                                                                            rate_amount: e.target.value,
                                                                        })
                                                                    }
                                                                    placeholder={
                                                                        drv.payment_method ===
                                                                        "percentage_of_load"
                                                                            ? "e.g. 25"
                                                                            : "e.g. 1200"
                                                                    }
                                                                    className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                                                                />
                                                            </div>

                                                            <div>
                                                                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                                                    Frequency
                                                                </label>
                                                                <select
                                                                    value={drv.payment_frequency}
                                                                    onChange={(e) =>
                                                                        updateDriverRow(idx, {
                                                                            payment_frequency: e.target.value,
                                                                        })
                                                                    }
                                                                    className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                                                                >
                                                                    <option value="Weekly">Weekly</option>
                                                                    <option value="Bi-Weekly">Bi-Weekly</option>
                                                                    <option value="Monthly">Monthly</option>
                                                                    <option value="Per Load">Per Load</option>
                                                                </select>
                                                            </div>

                                                            <div>
                                                                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                                                    Effective Date (Auto on 1st Load)
                                                                </label>
                                                                <input
                                                                    type="date"
                                                                    value={drv.effective_date}
                                                                    onChange={(e) =>
                                                                        updateDriverRow(idx, {
                                                                            effective_date: e.target.value,
                                                                        })
                                                                    }
                                                                    className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                                                                />
                                                            </div>

                                                            <div>
                                                                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                                                    Pay Agreement (Drive)
                                                                </label>
                                                                <input
                                                                    type="file"
                                                                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                                                                    onChange={(e) =>
                                                                        updateDriverRow(idx, {
                                                                            pay_agreement:
                                                                                e.target.files?.[0] || null,
                                                                        })
                                                                    }
                                                                    className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-[11px] text-slate-700"
                                                                />
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </PaymentOptionsPanel>

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={() => setStep(4)}
                                    className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                    &larr; Back
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setStep(6)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition border-b-[3px] border-vivid-red"
                                >
                                    Continue to Review &amp; Submit &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 6: REVIEW & SUBMIT (EVERY SECTION HAS AN EDIT BUTTON + SAVE FOR LATER) */}
                {step === 6 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">Review &amp; Submit</h3>
                                <p className="text-[11px] text-white/75">
                                    Verify all entered information. Every section includes an Edit option to make corrections before submitting.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 6 of 6
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-4">
                            {/* 1. Business Info Summary */}
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">
                                        1. Business Information
                                    </span>
                                    <button type="button" onClick={() => setStep(1)} className="text-xs font-bold text-vivid-red hover:underline">
                                        Edit
                                    </button>
                                </div>
                                <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-700">
                                    <div><span className="text-slate-400 font-bold uppercase text-[10px] block">Legal Name</span><strong>{data.legal_name}</strong>{data.dba_name ? ` (DBA: ${data.dba_name})` : ""}</div>
                                    <div><span className="text-slate-400 font-bold uppercase text-[10px] block">Owner</span>{data.owner_full_name}</div>
                                    <div><span className="text-slate-400 font-bold uppercase text-[10px] block">USDOT / MC</span>USDOT #{data.usdot_number}{data.mc_number ? ` • MC #${data.mc_number}` : ""}</div>
                                    <div><span className="text-slate-400 font-bold uppercase text-[10px] block">Email</span>{data.email}</div>
                                    <div><span className="text-slate-400 font-bold uppercase text-[10px] block">Phone</span>{data.phone}</div>
                                    <div><span className="text-slate-400 font-bold uppercase text-[10px] block">Address</span>{data.address}</div>
                                </div>
                            </div>

                            {/* 2. Documents Summary */}
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">
                                        2. Business Documents
                                    </span>
                                    <button type="button" onClick={() => setStep(2)} className="text-xs font-bold text-vivid-red hover:underline">
                                        Edit
                                    </button>
                                </div>
                                <div className="p-4 flex flex-wrap items-center gap-6 text-xs text-slate-700">
                                    <div>Uploaded: <strong className="text-emerald-700">{uploadedDocCount}</strong></div>
                                    <div>Missing Required: <strong className={missingRequiredCount > 0 ? "text-vivid-red" : "text-emerald-700"}>{missingRequiredCount}</strong></div>
                                    <div>Initial Registration Status: <strong className="text-dark-blue">{missingRequiredCount > 0 ? "Pending Documents" : "Pending Review"}</strong></div>
                                    {data.send_owner_upload_link && <span className="text-blue-700 font-semibold">• Secure owner upload link will be sent</span>}
                                </div>
                            </div>

                            {/* 3. Vehicles & Trailers Summary */}
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">
                                        3. Vehicles &amp; Trailers ({data.vehicles.length} Vehicles, {totalTrailers} Trailers)
                                    </span>
                                    <button type="button" onClick={() => setStep(3)} className="text-xs font-bold text-vivid-red hover:underline">
                                        Edit
                                    </button>
                                </div>
                                <div className="p-4 text-xs text-slate-700 space-y-2">
                                    {data.vehicles.length === 0 ? (
                                        <span className="text-slate-500">No vehicles added now (can be added anytime after registration).</span>
                                    ) : (
                                        data.vehicles.map((v, i) => (
                                            <div key={i} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <strong>{v.vehicle_type}</strong>: {v.year} {v.make} {v.model} &bull; VIN: {v.vin} &bull; Plate: {v.license_plate} ({v.registration_state}) &bull; Status: {v.status}
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="px-2 py-0.5 rounded-full bg-dark-blue/10 text-dark-blue font-bold text-[10px]">
                                                        Truck: {v.ownership_type}
                                                    </span>
                                                    {v.has_trailer && (v.vehicle_type === "Semi Truck" || v.vehicle_type === "Box Truck") && (
                                                        <span className="px-2 py-0.5 rounded-full bg-purple/10 text-dark-purple font-bold text-[10px]">
                                                            Trailer: {v.trailer.ownership_type}
                                                            {v.trailer.ownership_type === "Provided by Another Company" && v.trailer.provider_name
                                                                ? ` (${v.trailer.provider_name})`
                                                                : ""}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* 4. Drivers Summary */}
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">
                                        4. Initial Drivers ({data.drivers.length})
                                    </span>
                                    <button type="button" onClick={() => setStep(4)} className="text-xs font-bold text-vivid-red hover:underline">
                                        Edit
                                    </button>
                                </div>
                                <div className="p-4 text-xs text-slate-700 space-y-1.5">
                                    {data.drivers.length === 0 ? (
                                        <span className="text-slate-500">No initial drivers added now (can be added anytime later).</span>
                                    ) : (
                                        data.drivers.map((d, i) => (
                                            <div key={i} className="flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <strong>{d.full_legal_name}</strong> ({d.email}) &bull; {d.license_category} ({d.license_class})
                                                    {d.is_business_owner && <span className="ml-1.5 text-dark-purple font-bold">[Linked Owner]</span>}
                                                </div>
                                                <div className="text-slate-500">
                                                    {d.setup_payment && d.rate_amount
                                                        ? `Pay: ${driverPaymentMethods[d.payment_method] || d.payment_method} (${d.rate_amount}, ${d.payment_frequency})`
                                                        : "Driver payment skipped (add later)"}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* 5. Payment Options Summary */}
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">
                                        5. Payment Options, WFT Services &amp; Dispatcher
                                    </span>
                                    <button type="button" onClick={() => setStep(5)} className="text-xs font-bold text-vivid-red hover:underline">
                                        Edit
                                    </button>
                                </div>
                                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
                                    <div>
                                        <span className="text-slate-400 font-bold uppercase text-[10px] block">WFT Services</span>
                                        {data.payment_options.dispatching_enabled && (
                                            <div>Dispatching: <strong>{data.payment_options.dispatching_rate_amount || "TBD"}</strong> ({data.payment_options.dispatching_pricing_type === "percentage" ? "%" : "$"} / {data.payment_options.dispatching_billing_frequency})</div>
                                        )}
                                        {data.payment_options.business_mgmt_enabled && (
                                            <div>Business Mgmt: <strong>{data.payment_options.business_mgmt_rate_amount || "TBD"}</strong> ({data.payment_options.business_mgmt_pricing_type === "percentage" ? "%" : "$"} / {data.payment_options.business_mgmt_billing_frequency})</div>
                                        )}
                                        {!data.payment_options.dispatching_enabled && !data.payment_options.business_mgmt_enabled && (
                                            <span className="text-slate-400">No WFT services selected yet</span>
                                        )}
                                    </div>
                                    <div>
                                        <span className="text-slate-400 font-bold uppercase text-[10px] block">Payment Methods &amp; Billing</span>
                                        <div>{data.payment_options.payment_methods.join(", ") || "None selected"}</div>
                                        {data.payment_options.billing_contact && <div className="text-slate-500">Contact: {data.payment_options.billing_contact}</div>}
                                    </div>
                                    <div>
                                        <span className="text-slate-400 font-bold uppercase text-[10px] block">Managed Expenses</span>
                                        <div>{selectedExpenseList.length > 0 ? selectedExpenseList.join(", ") : "None selected"}</div>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 font-bold uppercase text-[10px] block">Dispatcher Assignment</span>
                                        <div>
                                            {data.payment_options.dispatcher_mode === "now" && data.payment_options.dispatcher_id
                                                ? `Assigned Now (Rate: ${data.payment_options.dispatcher_rate_amount || "TBD"})`
                                                : "Assign Dispatcher Later"}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-dark-blue">
                                Missing documents or skipped optional payment setup will not block submission. Your submission will be sent to the <strong>Admin Review &amp; Approval</strong> queue, where only an authorized Admin can approve or reject it.
                            </div>

                            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={confirmed}
                                    onChange={(e) => setConfirmed(e.target.checked)}
                                    className="mt-0.5 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                />
                                <span>
                                    I confirm that the above trucking business, vehicle, driver, and payment information is accurate and ready to submit for Admin review.
                                </span>
                            </label>

                            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                                <button
                                    type="button"
                                    onClick={() => setStep(5)}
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
                                        {processing ? "Submitting Registration..." : "Submit Registration →"}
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
