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

const INPUT_BASE =
    "h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition";

const LABEL_BASE =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5";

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

    const addDriverRow = () => setData("drivers", [...data.drivers, emptyDriver()]);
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

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route("admin.registration.business.store"), { forceFormData: true });
    };

    const steps = [
        { num: 1, label: "Business Information" },
        { num: 2, label: "Business Documents" },
        { num: 3, label: "Initial Drivers" },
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
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
                            <span>Register a Trucking Business</span>
                            <span className="text-[11px] bg-vivid-red text-white font-bold px-2.5 py-0.5 rounded-full">
                                Step {step} of 4
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Create a unique company profile with compliance documents. Vehicles and drivers can be added anytime later.
                        </p>
                    </div>

                    <Link
                        href={route("admin.registration.index")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition self-start sm:self-auto"
                    >
                        &larr; Registration Types
                    </Link>
                </div>
            }
        >
            <Head title="Register a Trucking Business - Wright Finder Trans" />

            <form onSubmit={submit} className="max-w-5xl mx-auto space-y-6">
                {/* Connected Visual Stepper */}
                <div className="bg-white border border-slate-200/80 rounded-2xl px-6 py-5 shadow-sm">
                    <div className="flex items-center justify-between">
                        {steps.map((s, idx) => {
                            const done = step > s.num;
                            const active = step === s.num;
                            return (
                                <div key={s.num} className="flex items-center flex-1 last:flex-none">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (s.num < step || (s.num === 2 && canProceedStep1)) {
                                                setStep(s.num as 1 | 2 | 3 | 4);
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
                                            className={`text-[11px] font-bold hidden sm:block whitespace-nowrap ${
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
                                            className={`flex-1 h-0.5 mx-3 rounded-full transition-colors ${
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
                                    Saved as one unique company profile. Duplicate USDOT numbers are automatically prevented.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-white/15 text-white">
                                Step 1 of 4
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
                                        placeholder="e.g. Wright Finder Trans LLC"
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
                                        onChange={(e) => setData("owner_full_name", e.target.value)}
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
                                Step 2 of 4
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
                                            const uploaded = Boolean(doc?.file);
                                            return (
                                                <tr key={key} className="hover:bg-slate-50/50">
                                                    <td className="py-3.5 px-4">
                                                        <div className="font-bold text-slate-900">
                                                            {label}{" "}
                                                            {isReq && <span className="text-vivid-red">*</span>}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400">
                                                            {isReq ? "Required" : "Optional if applicable"}
                                                        </div>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-slate-600 max-w-[200px] truncate">
                                                        {uploaded ? doc.file?.name : "—"}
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
                                                                    : "bg-rose-50 text-vivid-red border-rose-200"
                                                            }`}
                                                        >
                                                            {uploaded ? "Uploaded" : "Missing"}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                        <label className="cursor-pointer inline-flex items-center px-3.5 py-1.5 rounded-lg border border-dark-blue text-dark-blue hover:bg-dark-blue hover:text-white text-xs font-bold transition">
                                                            <span>{uploaded ? "Replace" : "Upload File"}</span>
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

                            {/* Send Upload Link to Owner */}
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
                                    Continue to Drivers &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 3: OPTIONAL INITIAL DRIVERS */}
                {step === 3 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">Driver Registration (Optional)</h3>
                                <p className="text-[11px] text-white/75">
                                    Add one or multiple drivers now, or skip and add them later without repeating company registration.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={addDriverRow}
                                className="px-4 py-1.5 rounded-xl bg-vivid-red hover:bg-red-600 text-white text-xs font-bold transition"
                            >
                                + Add Driver
                            </button>
                        </div>

                        <div className="p-6 sm:p-8 space-y-5">
                            {data.drivers.length === 0 ? (
                                <div className="rounded-2xl border-2 border-dashed border-slate-200 py-10 px-6 text-center">
                                    <p className="text-sm font-bold text-slate-700">No initial drivers added</p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Click <strong>+ Add Driver</strong> above if you want to register drivers now, or continue straight to Review &amp; Submit.
                                    </p>
                                </div>
                            ) : (
                                data.drivers.map((drv, idx) => (
                                    <div key={idx} className="border border-slate-200 rounded-2xl p-5 bg-slate-50/60 space-y-4">
                                        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                                            <span className="text-xs font-extrabold uppercase tracking-wider text-dark-blue">
                                                Driver #{idx + 1}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => removeDriverRow(idx)}
                                                className="text-xs font-bold text-vivid-red hover:underline"
                                            >
                                                Remove Driver
                                            </button>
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
                                                    className={`h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-800 focus:outline-none focus:ring-2 ${
                                                        drv.phone.length === 0
                                                            ? "border-slate-300"
                                                            : drv.phone.replace(/\D/g, "").length === 10
                                                              ? "border-emerald-500 focus:ring-emerald-500/20"
                                                              : "border-vivid-red focus:ring-vivid-red/20"
                                                    }`}
                                                />
                                                {drv.phone.length > 0 && (
                                                    <p className={`mt-1 text-[10px] font-semibold ${drv.phone.replace(/\D/g, "").length === 10 ? "text-emerald-600" : "text-vivid-red"}`}>
                                                        {drv.phone.replace(/\D/g, "").length === 10 ? "✓ Valid 10-digit phone" : `${drv.phone.replace(/\D/g, "").length}/10 digits`}
                                                    </p>
                                                )}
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
                                                    <option value="Driver License">Driver License (Non-CDL)</option>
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
                                        </div>

                                        <div>
                                            <span className={LABEL_BASE}>Endorsements (Optional)</span>
                                            <div className="flex flex-wrap gap-2">
                                                {Object.entries(endorsementOptions).map(([code, label]) => (
                                                    <label key={code} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer">
                                                        <input type="checkbox" checked={drv.endorsements.includes(code)} onChange={() => toggleDriverEndorsement(idx, code)} className="rounded border-slate-300 text-vivid-red" />
                                                        <span><strong>{code}</strong> - {label}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="pt-3 border-t border-slate-200 space-y-3">
                                            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                                                <input type="checkbox" checked={drv.setup_payment} onChange={(e) => updateDriverRow(idx, { setup_payment: e.target.checked })} className="rounded border-slate-300 text-vivid-red" />
                                                <span>Configure Driver Payment Setup Now</span>
                                            </label>
                                            {drv.setup_payment && (
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                    <select value={drv.payment_method} onChange={(e) => updateDriverRow(idx, { payment_method: e.target.value })} className={INPUT_BASE}>
                                                        <option value="percentage_of_load">Percentage of Load</option>
                                                        <option value="fixed_weekly">Fixed Weekly Pay</option>
                                                        <option value="per_load">Per-Load Pay</option>
                                                        <option value="hourly">Hourly Pay</option>
                                                    </select>
                                                    <input type="number" step="0.01" placeholder="Rate / Amount" value={drv.rate_amount} onChange={(e) => updateDriverRow(idx, { rate_amount: e.target.value })} className={INPUT_BASE} />
                                                    <select value={drv.payment_frequency} onChange={(e) => updateDriverRow(idx, { payment_frequency: e.target.value })} className={INPUT_BASE}>
                                                        <option value="Weekly">Weekly</option>
                                                        <option value="Bi-Weekly">Bi-Weekly</option>
                                                        <option value="Monthly">Monthly</option>
                                                        <option value="Per Load">Per Load</option>
                                                    </select>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <button type="button" onClick={() => setStep(2)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">
                                    &larr; Back
                                </button>
                                <button type="button" onClick={() => setStep(4)} className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition border-b-[3px] border-vivid-red">
                                    Review &amp; Submit &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 4: REVIEW & SUBMIT */}
                {step === 4 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">Review &amp; Submit Trucking Business</h3>
                                <p className="text-[11px] text-white/75">Verify all information before saving the unique company profile.</p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 4 of 4
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                <div className="border border-slate-200 rounded-2xl overflow-hidden text-xs">
                                    <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                                        <span className="font-extrabold text-dark-blue uppercase">Business Information</span>
                                        <button type="button" onClick={() => setStep(1)} className="text-vivid-red font-bold hover:underline">Edit</button>
                                    </div>
                                    <div className="p-4 space-y-2">
                                        <div className="flex justify-between gap-2"><span className="text-slate-500">Legal Name</span><strong className="text-slate-900 text-right">{data.legal_name}</strong></div>
                                        {data.dba_name && <div className="flex justify-between gap-2"><span className="text-slate-500">DBA</span><strong className="text-slate-900">{data.dba_name}</strong></div>}
                                        <div className="flex justify-between gap-2"><span className="text-slate-500">Owner</span><strong className="text-slate-900">{data.owner_full_name}</strong></div>
                                        <div className="flex justify-between gap-2"><span className="text-slate-500">USDOT #</span><strong className="text-slate-900">{data.usdot_number}</strong></div>
                                        {data.mc_number && <div className="flex justify-between gap-2"><span className="text-slate-500">MC #</span><strong className="text-slate-900">{data.mc_number}</strong></div>}
                                        <div className="flex justify-between gap-2"><span className="text-slate-500">Email</span><strong className="text-slate-900">{data.email}</strong></div>
                                        <div className="flex justify-between gap-2"><span className="text-slate-500">Phone</span><strong className="text-slate-900">{data.phone}</strong></div>
                                        <div className="flex justify-between gap-2"><span className="text-slate-500">Address</span><strong className="text-slate-900 text-right">{data.address}</strong></div>
                                    </div>
                                </div>

                                <div className="border border-slate-200 rounded-2xl overflow-hidden text-xs">
                                    <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                                        <span className="font-extrabold text-dark-blue uppercase">Business Documents</span>
                                        <button type="button" onClick={() => setStep(2)} className="text-vivid-red font-bold hover:underline">Edit</button>
                                    </div>
                                    <div className="p-4 space-y-2.5">
                                        {Object.entries(documentTypes).map(([key, label]) => (
                                            <div key={key} className="flex items-center justify-between">
                                                <span className="text-slate-600 font-medium">{label}</span>
                                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${data.documents[key]?.file ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-vivid-red border-rose-200"}`}>
                                                    {data.documents[key]?.file ? "Uploaded" : "Missing"}
                                                </span>
                                            </div>
                                        ))}
                                        {data.send_owner_upload_link && (
                                            <div className="pt-2 border-t border-slate-100 text-dark-blue font-semibold">
                                                ✓ Upload link will be generated for {data.owner_link_email || data.email}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {data.drivers.length > 0 && (
                                <div className="border border-slate-200 rounded-2xl overflow-hidden text-xs">
                                    <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                                        <span className="font-extrabold text-dark-blue uppercase">Initial Drivers ({data.drivers.length})</span>
                                        <button type="button" onClick={() => setStep(3)} className="text-vivid-red font-bold hover:underline">Edit</button>
                                    </div>
                                    <div className="p-4 space-y-1.5">
                                        {data.drivers.map((d, i) => (
                                            <div key={i} className="text-slate-700">
                                                &bull; <strong>{d.full_legal_name}</strong> ({d.license_category} {d.license_class}) — {d.email} &bull; {d.phone}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={confirmed}
                                    onChange={(e) => setConfirmed(e.target.checked)}
                                    className="rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                />
                                <span>I confirm the business registration information above is accurate.</span>
                            </label>

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <button type="button" onClick={() => setStep(3)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">
                                    &larr; Back
                                </button>
                                <button
                                    type="submit"
                                    disabled={!confirmed || processing}
                                    className="px-8 py-3 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-md transition disabled:opacity-40"
                                >
                                    {processing ? "Saving & Uploading..." : "Submit Business Registration →"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </form>
        </AuthenticatedLayout>
    );
}
