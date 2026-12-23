import InputError from "@/Components/InputError";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, useForm } from "@inertiajs/react";
import { useState } from "react";

interface InitialDriverDraft {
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
}

interface Props {
    documentTypes: Record<string, string>;
    requiredDocuments: string[];
    endorsementOptions: Record<string, string>;
    googleDriveConfigured: boolean;
    googleDriveFolderUrl: string;
}

const US_STATES = [
    "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
    "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
    "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
    "VA","WA","WV","WI","WY",
];

const emptyDriver = (): InitialDriverDraft => ({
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
});

export default function BusinessRegistration({
    documentTypes,
    requiredDocuments,
    endorsementOptions,
}: Props) {
    const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
    const [confirmed, setConfirmed] = useState(false);
    const [usdotDuplicate, setUsdotDuplicate] = useState<{
        exists: boolean;
        company?: { id: number; company_uid: string; legal_name: string };
    } | null>(null);

    const { data, setData, post, processing, errors } = useForm<{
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
        drivers: InitialDriverDraft[];
    }>({
        legal_name: "",
        dba_name: "",
        email: "",
        phone: "",
        address: "",
        owner_full_name: "",
        usdot_number: "",
        mc_number: "",
        documents: {
            usdot_registration: { file: null, expires_at: "" },
            mc_authority: { file: null, expires_at: "" },
            business_registration: { file: null, expires_at: "" },
            w9_form: { file: null, expires_at: "" },
        },
        send_owner_upload_link: false,
        owner_link_email: "",
        drivers: [],
    });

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
            // ignore network hiccup
        }
    };

    const formatPhone = (raw: string): string => {
        const digits = raw.replace(/\D/g, "").slice(0, 10);
        if (digits.length <= 3) return digits;
        if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    };

    const phoneDigits = data.phone.replace(/\D/g, "");
    const isPhoneValid = phoneDigits.length === 10;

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

    const addDriverRow = () => {
        setData("drivers", [...data.drivers, emptyDriver()]);
    };

    const removeDriverRow = (index: number) => {
        setData(
            "drivers",
            data.drivers.filter((_, i) => i !== index),
        );
    };

    const updateDriverRow = (
        index: number,
        patch: Partial<InitialDriverDraft>,
    ) => {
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

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route("admin.registration.business.store"), {
            forceFormData: true,
        });
    };

    const stepLabels = [
        { num: 1, label: "Business Info" },
        { num: 2, label: "Business Documents" },
        { num: 3, label: "Drivers (Optional)" },
        { num: 4, label: "Review & Submit" },
    ];

    const missingRequiredCount = requiredDocuments.filter(
        (key) => !data.documents[key]?.file,
    ).length;

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
                            <span>Register a Trucking Business</span>
                            <span className="text-xs bg-vivid-red text-white font-bold px-2.5 py-0.5 rounded-full">
                                Step {step} of 4
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Create a unique company profile with USDOT/MC compliance documents. Vehicles and more drivers can be added anytime later.
                        </p>
                    </div>

                    <Link
                        href={route("admin.registration.index")}
                        className="px-4 py-2 rounded-xl border border-gray-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition self-start sm:self-auto"
                    >
                        &larr; Registration Types
                    </Link>
                </div>
            }
        >
            <Head title="Register a Trucking Business - Wright Finder Trans" />

            <form onSubmit={submit} className="space-y-6">
                {/* Stepper Bar */}
                <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {stepLabels.map((s) => {
                            const done = step > s.num;
                            const active = step === s.num;
                            return (
                                <button
                                    key={s.num}
                                    type="button"
                                    onClick={() => {
                                        if (s.num < step || (s.num === 2 && canProceedStep1)) {
                                            setStep(s.num as 1 | 2 | 3 | 4);
                                        }
                                    }}
                                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition ${
                                        active
                                            ? "bg-vivid-red text-white border-vivid-red shadow-md shadow-vivid-red/20"
                                            : done
                                              ? "bg-dark-blue/5 border-dark-blue/20 text-dark-blue"
                                              : "bg-slate-50 border-gray-200 text-slate-400"
                                    }`}
                                >
                                    <span
                                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                                            active
                                                ? "bg-white text-vivid-red"
                                                : done
                                                  ? "bg-dark-blue text-white"
                                                  : "bg-slate-200 text-slate-500"
                                        }`}
                                    >
                                        {done ? "✓" : s.num}
                                    </span>
                                    <span className="text-xs font-bold truncate">
                                        {s.label}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Validation Banner if server returns errors */}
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
                    <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                        <div className="pb-4 border-b border-gray-100">
                            <h3 className="text-base font-extrabold text-slate-900">
                                Business Information
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Saved as one unique company profile with a unique Company ID. Duplicate USDOT numbers are automatically prevented.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                    Legal Business Name <span className="text-vivid-red">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={data.legal_name}
                                    onChange={(e) => setData("legal_name", e.target.value)}
                                    placeholder="e.g. Wright Finder Trans LLC"
                                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:border-purple focus:ring-2 focus:ring-purple/20"
                                />
                                <InputError message={errors.legal_name} className="mt-1" />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                    DBA Name (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={data.dba_name}
                                    onChange={(e) => setData("dba_name", e.target.value)}
                                    placeholder="Doing Business As (optional)"
                                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:border-purple focus:ring-2 focus:ring-purple/20"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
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
                                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:border-purple focus:ring-2 focus:ring-purple/20"
                                />
                                <InputError message={errors.email} className="mt-1" />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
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
                                    className={`w-full bg-white border rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 transition ${
                                        data.phone.length === 0
                                            ? "border-gray-300 focus:border-purple focus:ring-purple/20"
                                            : isPhoneValid
                                              ? "border-emerald-500 focus:border-emerald-500 focus:ring-emerald-500/20"
                                              : "border-vivid-red focus:border-vivid-red focus:ring-vivid-red/20"
                                    }`}
                                />
                                {data.phone.length > 0 && (
                                    <p
                                        className={`mt-1 text-[11px] font-semibold ${
                                            isPhoneValid ? "text-emerald-600" : "text-vivid-red"
                                        }`}
                                    >
                                        {isPhoneValid
                                            ? "✓ Valid 10-digit phone number"
                                            : `${phoneDigits.length}/10 digits — enter a valid 10-digit U.S. phone number`}
                                    </p>
                                )}
                                <InputError message={errors.phone} className="mt-1" />
                            </div>

                            <div className="sm:col-span-2">
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                    Business Address <span className="text-vivid-red">*</span>
                                </label>
                                <textarea
                                    rows={2}
                                    required
                                    value={data.address}
                                    onChange={(e) => setData("address", e.target.value)}
                                    placeholder="Street address, City, State, ZIP"
                                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:border-purple focus:ring-2 focus:ring-purple/20"
                                />
                                <InputError message={errors.address} className="mt-1" />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                    Owner&apos;s Full Name <span className="text-vivid-red">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={data.owner_full_name}
                                    onChange={(e) => setData("owner_full_name", e.target.value)}
                                    placeholder="Owner full legal name"
                                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:border-purple focus:ring-2 focus:ring-purple/20"
                                />
                                <InputError message={errors.owner_full_name} className="mt-1" />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                    USDOT Number <span className="text-vivid-red">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={data.usdot_number}
                                    onChange={(e) => setData("usdot_number", e.target.value)}
                                    onBlur={(e) => checkUsdotDuplicate(e.target.value)}
                                    placeholder="e.g. 4409707"
                                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:border-purple focus:ring-2 focus:ring-purple/20"
                                />
                                {usdotDuplicate?.exists && usdotDuplicate.company && (
                                    <div className="mt-1.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                                        Duplicate USDOT detected! Already registered to{" "}
                                        <Link
                                            href={route("admin.companies.show", usdotDuplicate.company.id)}
                                            className="font-bold underline"
                                        >
                                            {usdotDuplicate.company.legal_name} ({usdotDuplicate.company.company_uid})
                                        </Link>
                                        .
                                    </div>
                                )}
                                <InputError message={errors.usdot_number} className="mt-1" />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                    MC Number (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={data.mc_number}
                                    onChange={(e) => setData("mc_number", e.target.value)}
                                    placeholder="e.g. 1822739"
                                    className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:border-purple focus:ring-2 focus:ring-purple/20"
                                />
                            </div>
                        </div>

                        <div className="pt-4 border-t border-gray-100 flex justify-between">
                            <Link
                                href={route("admin.registration.index")}
                                className="px-5 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                                &larr; Back
                            </Link>
                            <button
                                type="button"
                                disabled={!canProceedStep1}
                                onClick={() => setStep(2)}
                                className="px-6 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition disabled:opacity-40 border-b-2 border-vivid-red"
                            >
                                Continue to Business Documents &rarr;
                            </button>
                        </div>
                    </div>
                )}

                {/* STEP 2: BUSINESS DOCUMENTS */}
                {step === 2 && (
                    <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                        <div className="pb-4 border-b border-gray-100">
                            <h3 className="text-base font-extrabold text-slate-900">
                                Business Documents
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Upload documents to Google Drive now or send a secure upload link to the business owner. Missing documents will not block submission.
                            </p>
                        </div>

                        <div className="space-y-3">
                            {Object.entries(documentTypes).map(([key, label]) => {
                                const isReq = requiredDocuments.includes(key);
                                const doc = data.documents[key];
                                const uploaded = Boolean(doc?.file);
                                return (
                                    <div
                                        key={key}
                                        className="border border-gray-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-slate-300 transition"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-bold text-slate-900">
                                                    {label}
                                                </span>
                                                {isReq ? (
                                                    <span className="text-[10px] font-bold text-vivid-red uppercase">Required</span>
                                                ) : (
                                                    <span className="text-[10px] font-semibold text-slate-400 uppercase">Optional</span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                {uploaded
                                                    ? `Selected: ${doc.file?.name}`
                                                    : "PDF, JPG, or PNG up to 10 MB"}
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3">
                                            <div>
                                                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                                                    Expiration (Opt.)
                                                </label>
                                                <input
                                                    type="date"
                                                    value={doc?.expires_at || ""}
                                                    onChange={(e) =>
                                                        updateDoc(key, { expires_at: e.target.value })
                                                    }
                                                    className="rounded-xl border border-gray-300 px-2.5 py-1.5 text-xs text-slate-700"
                                                />
                                            </div>

                                            <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dark-blue text-dark-blue hover:bg-dark-blue hover:text-white text-xs font-bold transition mt-3.5">
                                                <span>{uploaded ? "Change File" : "Upload File"}</span>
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

                                            <span
                                                className={`px-3 py-1.5 rounded-full text-[11px] font-bold border mt-3.5 ${
                                                    uploaded
                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                        : "bg-rose-50 text-vivid-red border-rose-200"
                                                }`}
                                            >
                                                {uploaded ? "Uploaded" : "Missing"}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Send Upload Link to Owner Option */}
                        <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 space-y-3">
                            <label className="flex items-start gap-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.send_owner_upload_link}
                                    onChange={(e) =>
                                        setData("send_owner_upload_link", e.target.checked)
                                    }
                                    className="mt-0.5 rounded border-gray-300 text-vivid-red focus:ring-vivid-red"
                                />
                                <div>
                                    <div className="text-xs font-bold text-slate-900">
                                        Send Secure Upload Link to Business Owner
                                    </div>
                                    <p className="text-[11px] text-slate-600 mt-0.5">
                                        Generates a secure upload link upon submission so the owner can upload any missing or updated documents directly into this company profile.
                                    </p>
                                </div>
                            </label>

                            {data.send_owner_upload_link && (
                                <div className="pl-7 max-w-md">
                                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                                        Owner Email Address
                                    </label>
                                    <input
                                        type="email"
                                        value={data.owner_link_email || data.email}
                                        onChange={(e) => setData("owner_link_email", e.target.value)}
                                        placeholder="owner@company.com"
                                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600">
                            <strong>Note:</strong>{" "}
                            {missingRequiredCount > 0
                                ? `${missingRequiredCount} required document(s) are currently missing. You can still submit — the company registration will be marked "Pending Documents".`
                                : 'All required documents are attached! Registration will be marked "Pending Review" for admin approval.'}
                        </div>

                        <div className="pt-4 border-t border-gray-100 flex justify-between">
                            <button
                                type="button"
                                onClick={() => setStep(1)}
                                className="px-5 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                                &larr; Back
                            </button>
                            <button
                                type="button"
                                onClick={() => setStep(3)}
                                className="px-6 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition border-b-2 border-vivid-red"
                            >
                                Continue to Drivers &rarr;
                            </button>
                        </div>
                    </div>
                )}

                {/* STEP 3: OPTIONAL MULTIPLE DRIVERS */}
                {step === 3 && (
                    <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-gray-100">
                            <div>
                                <h3 className="text-base font-extrabold text-slate-900">
                                    Driver Registration (Optional)
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Register one or more drivers under {data.legal_name || "this company"} now, or skip and add drivers anytime later without repeating company registration.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={addDriverRow}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-dark-purple hover:bg-purple text-white text-xs font-bold transition self-start sm:self-auto"
                            >
                                + Add Driver
                            </button>
                        </div>

                        {data.drivers.length === 0 ? (
                            <div className="rounded-2xl border-2 border-dashed border-gray-200 p-8 text-center">
                                <p className="text-sm font-bold text-slate-700">No drivers added yet</p>
                                <p className="text-xs text-slate-500 mt-1">
                                    Click <strong>+ Add Driver</strong> to register drivers now, or continue directly to Review &amp; Submit.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-5">
                                {data.drivers.map((drv, idx) => (
                                    <div key={idx} className="border border-gray-200 rounded-2xl p-5 bg-slate-50/50 space-y-4">
                                        <div className="flex items-center justify-between pb-3 border-b border-gray-200">
                                            <span className="text-xs font-extrabold uppercase tracking-wider text-dark-blue">
                                                Driver #{idx + 1}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => removeDriverRow(idx)}
                                                className="text-xs font-bold text-vivid-red hover:underline"
                                            >
                                                Remove
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div>
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Full Legal Name *</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={drv.full_legal_name}
                                                    onChange={(e) => updateDriverRow(idx, { full_legal_name: e.target.value })}
                                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Date of Birth *</label>
                                                <input
                                                    type="date"
                                                    required
                                                    value={drv.date_of_birth}
                                                    onChange={(e) => updateDriverRow(idx, { date_of_birth: e.target.value })}
                                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Phone *</label>
                                                <input
                                                    type="tel"
                                                    inputMode="numeric"
                                                    required
                                                    maxLength={14}
                                                    placeholder="(555) 123-4567"
                                                    value={drv.phone}
                                                    onChange={(e) => updateDriverRow(idx, { phone: formatPhone(e.target.value) })}
                                                    className={`w-full rounded-xl border bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 ${
                                                        drv.phone.length === 0
                                                            ? "border-gray-300"
                                                            : drv.phone.replace(/\D/g, "").length === 10
                                                              ? "border-emerald-500 focus:ring-emerald-500/20"
                                                              : "border-vivid-red focus:ring-vivid-red/20"
                                                    }`}
                                                />
                                                {drv.phone.length > 0 && (
                                                    <p className={`mt-0.5 text-[10px] font-semibold ${drv.phone.replace(/\D/g, "").length === 10 ? "text-emerald-600" : "text-vivid-red"}`}>
                                                        {drv.phone.replace(/\D/g, "").length === 10
                                                            ? "✓ Valid 10-digit phone"
                                                            : `${drv.phone.replace(/\D/g, "").length}/10 digits`}
                                                    </p>
                                                )}
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Email *</label>
                                                <input
                                                    type="email"
                                                    required
                                                    value={drv.email}
                                                    onChange={(e) => updateDriverRow(idx, { email: e.target.value })}
                                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                />
                                            </div>
                                            <div className="sm:col-span-2">
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Home Address *</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={drv.address}
                                                    onChange={(e) => updateDriverRow(idx, { address: e.target.value })}
                                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">License Category *</label>
                                                <select
                                                    value={drv.license_category}
                                                    onChange={(e) => {
                                                        const cat = e.target.value as "CDL" | "Driver License";
                                                        updateDriverRow(idx, {
                                                            license_category: cat,
                                                            license_class: cat === "CDL" ? "Class A" : "Regular",
                                                        });
                                                    }}
                                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                >
                                                    <option value="CDL">CDL</option>
                                                    <option value="Driver License">Driver License (Non-CDL)</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">License Class</label>
                                                <select
                                                    value={drv.license_class}
                                                    disabled={drv.license_category !== "CDL"}
                                                    onChange={(e) => updateDriverRow(idx, { license_class: e.target.value })}
                                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800 disabled:bg-slate-100"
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
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">License State *</label>
                                                <select
                                                    value={drv.license_state}
                                                    onChange={(e) => updateDriverRow(idx, { license_state: e.target.value })}
                                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                >
                                                    {US_STATES.map((st) => (
                                                        <option key={st} value={st}>{st}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">License Number *</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={drv.license_number}
                                                    onChange={(e) => updateDriverRow(idx, { license_number: e.target.value })}
                                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">License Expiration *</label>
                                                <input
                                                    type="date"
                                                    required
                                                    value={drv.license_expires_at}
                                                    onChange={(e) => updateDriverRow(idx, { license_expires_at: e.target.value })}
                                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Medical Card Exp.</label>
                                                <input
                                                    type="date"
                                                    value={drv.medical_card_expires_at}
                                                    onChange={(e) => updateDriverRow(idx, { medical_card_expires_at: e.target.value })}
                                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                />
                                            </div>
                                        </div>

                                        {/* Endorsements */}
                                        <div>
                                            <span className="block text-[11px] font-bold uppercase text-slate-600 mb-1.5">
                                                Endorsements (Optional)
                                            </span>
                                            <div className="flex flex-wrap gap-2">
                                                {Object.entries(endorsementOptions).map(([code, label]) => (
                                                    <label
                                                        key={code}
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-xs text-slate-700 cursor-pointer"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={drv.endorsements.includes(code)}
                                                            onChange={() => toggleDriverEndorsement(idx, code)}
                                                            className="rounded border-gray-300 text-vivid-red"
                                                        />
                                                        <span><strong>{code}</strong> - {label}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Optional Payment Setup */}
                                        <div className="pt-3 border-t border-gray-200 space-y-3">
                                            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={drv.setup_payment}
                                                    onChange={(e) => updateDriverRow(idx, { setup_payment: e.target.checked })}
                                                    className="rounded border-gray-300 text-vivid-red"
                                                />
                                                <span>Configure Driver Payment Setup Now</span>
                                            </label>

                                            {drv.setup_payment && (
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                    <select
                                                        value={drv.payment_method}
                                                        onChange={(e) => updateDriverRow(idx, { payment_method: e.target.value })}
                                                        className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                    >
                                                        <option value="percentage_of_load">Percentage of Load</option>
                                                        <option value="fixed_weekly">Fixed Weekly Pay</option>
                                                        <option value="per_load">Per-Load Pay</option>
                                                        <option value="hourly">Hourly Pay</option>
                                                    </select>
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        placeholder="Rate / Amount"
                                                        value={drv.rate_amount}
                                                        onChange={(e) => updateDriverRow(idx, { rate_amount: e.target.value })}
                                                        className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                    />
                                                    <select
                                                        value={drv.payment_frequency}
                                                        onChange={(e) => updateDriverRow(idx, { payment_frequency: e.target.value })}
                                                        className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                                    >
                                                        <option value="Weekly">Weekly</option>
                                                        <option value="Bi-Weekly">Bi-Weekly</option>
                                                        <option value="Monthly">Monthly</option>
                                                        <option value="Per Load">Per Load</option>
                                                    </select>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="pt-4 border-t border-gray-100 flex justify-between">
                            <button
                                type="button"
                                onClick={() => setStep(2)}
                                className="px-5 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                                &larr; Back
                            </button>
                            <button
                                type="button"
                                onClick={() => setStep(4)}
                                className="px-6 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition border-b-2 border-vivid-red"
                            >
                                Review &amp; Submit &rarr;
                            </button>
                        </div>
                    </div>
                )}

                {/* STEP 4: REVIEW & SUBMIT */}
                {step === 4 && (
                    <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                        <div className="pb-4 border-b border-gray-100">
                            <h3 className="text-base font-extrabold text-slate-900">
                                Review &amp; Submit Trucking Business
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Verify all details below before creating the unique company profile.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="border border-gray-200 rounded-2xl p-4 space-y-1.5 text-xs">
                                <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                                    <span className="font-bold text-dark-blue uppercase">Business Information</span>
                                    <button type="button" onClick={() => setStep(1)} className="text-vivid-red font-bold hover:underline">Edit</button>
                                </div>
                                <div><span className="text-slate-500">Legal Name:</span> <strong className="text-slate-900">{data.legal_name}</strong></div>
                                {data.dba_name && <div><span className="text-slate-500">DBA:</span> <strong className="text-slate-900">{data.dba_name}</strong></div>}
                                <div><span className="text-slate-500">Owner:</span> <strong className="text-slate-900">{data.owner_full_name}</strong></div>
                                <div><span className="text-slate-500">USDOT #:</span> <strong className="text-slate-900">{data.usdot_number}</strong></div>
                                {data.mc_number && <div><span className="text-slate-500">MC #:</span> <strong className="text-slate-900">{data.mc_number}</strong></div>}
                                <div><span className="text-slate-500">Email / Phone:</span> <strong className="text-slate-900">{data.email} &bull; {data.phone}</strong></div>
                                <div><span className="text-slate-500">Address:</span> <strong className="text-slate-900">{data.address}</strong></div>
                            </div>

                            <div className="border border-gray-200 rounded-2xl p-4 space-y-1.5 text-xs">
                                <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                                    <span className="font-bold text-dark-blue uppercase">Business Documents</span>
                                    <button type="button" onClick={() => setStep(2)} className="text-vivid-red font-bold hover:underline">Edit</button>
                                </div>
                                {Object.entries(documentTypes).map(([key, label]) => (
                                    <div key={key} className="flex justify-between">
                                        <span className="text-slate-600">{label}</span>
                                        <span className={data.documents[key]?.file ? "font-bold text-emerald-600" : "font-bold text-vivid-red"}>
                                            {data.documents[key]?.file ? "Uploaded" : "Missing"}
                                        </span>
                                    </div>
                                ))}
                                {data.send_owner_upload_link && (
                                    <div className="pt-2 text-blue-700 font-semibold">
                                        ✓ Upload link will be generated for {data.owner_link_email || data.email}
                                    </div>
                                )}
                            </div>
                        </div>

                        {data.drivers.length > 0 && (
                            <div className="border border-gray-200 rounded-2xl p-4 text-xs">
                                <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                                    <span className="font-bold text-dark-blue uppercase">Initial Drivers ({data.drivers.length})</span>
                                    <button type="button" onClick={() => setStep(3)} className="text-vivid-red font-bold hover:underline">Edit</button>
                                </div>
                                <ul className="space-y-1">
                                    {data.drivers.map((d, i) => (
                                        <li key={i} className="text-slate-700">
                                            &bull; <strong>{d.full_legal_name}</strong> ({d.license_category} {d.license_class}) — {d.email}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={confirmed}
                                onChange={(e) => setConfirmed(e.target.checked)}
                                className="rounded border-gray-300 text-vivid-red focus:ring-vivid-red"
                            />
                            <span>I confirm the business registration information above is accurate.</span>
                        </label>

                        <div className="pt-4 border-t border-gray-100 flex justify-between">
                            <button
                                type="button"
                                onClick={() => setStep(3)}
                                className="px-5 py-2.5 rounded-xl border border-gray-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                            >
                                &larr; Back
                            </button>
                            <button
                                type="submit"
                                disabled={!confirmed || processing}
                                className="px-7 py-3 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-md transition disabled:opacity-40"
                            >
                                {processing ? "Saving & Uploading..." : "Submit Business Registration →"}
                            </button>
                        </div>
                    </div>
                )}
            </form>
        </AuthenticatedLayout>
    );
}
