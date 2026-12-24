import InputError from "@/Components/InputError";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router, useForm } from "@inertiajs/react";
import { useMemo, useState } from "react";

interface VehicleOption {
    id: number;
    vehicle_uid: string;
    unit_number?: string | null;
    vehicle_type: string;
    year: number;
    make: string;
    model: string;
    requires_cdl: boolean;
    required_license_class?: string | null;
}

interface CompanyOption {
    id: number;
    company_uid: string;
    legal_name: string;
    usdot_number: string;
    mc_number?: string | null;
    vehicles: VehicleOption[];
}

interface Props {
    companies: CompanyOption[];
    preselectedCompanyId: number | null;
    documentTypes: Record<string, string>;
    endorsementOptions: Record<string, string>;
    paymentMethods: Record<string, string>;
    googleDriveConfigured: boolean;
    draft?: { id: number; draft_uid: string; current_step: number; payload: Record<string, any> } | null;
}

const US_STATES = [
    "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
    "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
    "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
    "VA","WA","WV","WI","WY",
];

const INPUT_BASE =
    "h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition";

const LABEL_BASE =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5";

export default function DriverRegistration({
    companies,
    preselectedCompanyId,
    documentTypes,
    endorsementOptions,
    paymentMethods,
    draft,
}: Props) {
    const p = draft?.payload || {};
    const [step, setStep] = useState<1 | 2 | 3 | 4>(
        draft ? (Math.min(Math.max(draft.current_step, 1), 4) as 1 | 2 | 3 | 4) : (preselectedCompanyId ? 2 : 1),
    );
    const [companySearch, setCompanySearch] = useState("");
    const [confirmed, setConfirmed] = useState(false);
    const [savingDraft, setSavingDraft] = useState(false);

    const { data, setData, post, processing, errors } = useForm<{
        draft_id: number | null;
        company_mode: "existing" | "later";
        company_id: string;
        vehicle_id: string;
        assignment_type: "permanent" | "temporary";
        assignment_reason: string;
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
        documents: Record<string, { file: File | null; expires_at: string }>;
        send_driver_upload_link: boolean;
        driver_link_email: string;
        payment_mode: "now" | "later";
        payment_method: string;
        rate_amount: string;
        payment_frequency: string;
        pay_agreement: File | null;
    }>({
        draft_id: draft?.id ?? null,
        company_mode: p.company_mode || "existing",
        company_id: p.company_id || (preselectedCompanyId ? String(preselectedCompanyId) : ""),
        vehicle_id: p.vehicle_id || "",
        assignment_type: p.assignment_type || "permanent",
        assignment_reason: p.assignment_reason || "",
        full_legal_name: p.full_legal_name || "",
        date_of_birth: p.date_of_birth || "",
        phone: p.phone || "",
        email: p.email || "",
        address: p.address || "",
        license_number: p.license_number || "",
        license_state: p.license_state || "GA",
        license_category: p.license_category || "CDL",
        license_class: p.license_class || "Class A",
        endorsements: Array.isArray(p.endorsements) ? p.endorsements : [],
        restrictions: p.restrictions || "",
        license_expires_at: p.license_expires_at || "",
        medical_card_expires_at: p.medical_card_expires_at || "",
        documents: {
            driver_license: { file: null, expires_at: "" },
            medical_certificate: { file: null, expires_at: "" },
            driver_record: { file: null, expires_at: "" },
            other: { file: null, expires_at: "" },
        },
        send_driver_upload_link: Boolean(p.send_driver_upload_link),
        driver_link_email: p.driver_link_email || "",
        payment_mode: p.payment_mode || "now",
        payment_method: p.payment_method || "percentage_of_load",
        rate_amount: p.rate_amount || "",
        payment_frequency: p.payment_frequency || "Weekly",
        pay_agreement: null,
    });

    const handleSaveDraft = () => {
        setSavingDraft(true);
        const { documents, pay_agreement, draft_id, ...rest } = data;
        router.post(
            route("admin.registration.drafts.save"),
            {
                draft_id,
                registration_type: "driver",
                title: data.full_legal_name || "Driver Registration Draft",
                current_step: step,
                payload: rest,
            },
            { onFinish: () => setSavingDraft(false) },
        );
    };

    const formatPhone = (raw: string): string => {
        const digits = raw.replace(/\D/g, "").slice(0, 10);
        if (digits.length <= 3) return digits;
        if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    };

    const phoneDigits = data.phone.replace(/\D/g, "");
    const isPhoneValid = phoneDigits.length === 10;

    const filteredCompanies = useMemo(() => {
        const q = companySearch.trim().toLowerCase();
        if (!q) return companies;
        return companies.filter(
            (c) =>
                c.legal_name.toLowerCase().includes(q) ||
                c.usdot_number.toLowerCase().includes(q) ||
                c.company_uid.toLowerCase().includes(q),
        );
    }, [companies, companySearch]);

    const selectedCompany = companies.find((c) => String(c.id) === data.company_id) || null;
    const selectedVehicle = selectedCompany?.vehicles.find((v) => String(v.id) === data.vehicle_id) || null;

    const vehicleQualificationError = useMemo(() => {
        if (!selectedVehicle) return null;
        if (selectedVehicle.vehicle_type === "Semi Truck" || selectedVehicle.requires_cdl) {
            if (data.license_category !== "CDL") {
                return `A regular U.S. Driver License cannot be assigned to a ${selectedVehicle.vehicle_type}. CDL Class A is required.`;
            }
            if (selectedVehicle.vehicle_type === "Semi Truck" && data.license_class !== "Class A") {
                return `A Semi Truck requires CDL Class A (currently selected: ${data.license_class}).`;
            }
        }
        return null;
    }, [selectedVehicle, data.license_category, data.license_class]);

    const toggleEndorsement = (code: string) => {
        const next = data.endorsements.includes(code)
            ? data.endorsements.filter((c) => c !== code)
            : [...data.endorsements, code];
        setData("endorsements", next);
    };

    const updateDoc = (
        key: string,
        patch: Partial<{ file: File | null; expires_at: string }>,
    ) => {
        setData("documents", {
            ...data.documents,
            [key]: { ...data.documents[key], ...patch },
        });
    };

    const canProceedStep1 =
        data.company_mode === "later" || (data.company_mode === "existing" && data.company_id !== "");

    const canProceedStep2 =
        data.full_legal_name.trim() !== "" &&
        data.date_of_birth !== "" &&
        isPhoneValid &&
        data.email.trim() !== "" &&
        data.address.trim() !== "" &&
        data.license_number.trim() !== "" &&
        data.license_expires_at !== "" &&
        !vehicleQualificationError;

    const canProceedStep3 =
        data.payment_mode === "later" ||
        (data.payment_mode === "now" && data.payment_method !== "" && data.rate_amount !== "");

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route("admin.registration.driver.store"), { forceFormData: true });
    };

    const steps = [
        { num: 1, label: "Company Connection" },
        { num: 2, label: "Driver Info & Docs" },
        { num: 3, label: "Driver Payment" },
        { num: 4, label: "Review & Submit" },
    ];

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
                            <span>Register as a Driver</span>
                            <span className="text-[11px] bg-vivid-red text-white font-bold px-2.5 py-0.5 rounded-full">
                                Step {step} of 4
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Create a permanent driver profile with CDL qualification checks, compliance documents, and payment setup.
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
            <Head title="Register as a Driver - Wright Finder Trans" />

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
                                            if (s.num < step) setStep(s.num as 1 | 2 | 3 | 4);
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
                                            {done ? "✓" : s.num}
                                        </span>
                                        <span
                                            className={`text-[11px] font-bold hidden sm:block whitespace-nowrap ${
                                                active ? "text-vivid-red" : done ? "text-dark-blue" : "text-slate-400"
                                            }`}
                                        >
                                            {s.label}
                                        </span>
                                    </button>
                                    {idx < steps.length - 1 && (
                                        <div className={`flex-1 h-0.5 mx-3 rounded-full ${step > s.num ? "bg-dark-blue" : "bg-slate-200"}`} />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {Object.keys(errors).length > 0 && (
                    <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-800 space-y-1">
                        <div className="font-bold">Please fix the following errors:</div>
                        {Object.entries(errors).map(([k, msg]) => (
                            <div key={k}>&bull; {msg}</div>
                        ))}
                    </div>
                )}

                {/* STEP 1: COMPANY CONNECTION */}
                {step === 1 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">Company Connection</h3>
                                <p className="text-[11px] text-white/75">
                                    Join an existing registered company or save a standalone driver profile to connect later.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-white/15 text-white">
                                Step 1 of 4
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <button
                                    type="button"
                                    onClick={() => setData("company_mode", "existing")}
                                    className={`p-5 rounded-2xl border-2 text-left transition ${
                                        data.company_mode === "existing"
                                            ? "border-vivid-red bg-rose-50/50 shadow-sm"
                                            : "border-slate-200 hover:border-slate-300"
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm font-extrabold text-slate-900">
                                            Join an Existing Company
                                        </span>
                                        <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${data.company_mode === "existing" ? "border-vivid-red bg-vivid-red" : "border-slate-300"}`}>
                                            {data.company_mode === "existing" && <span className="w-2 h-2 rounded-full bg-white" />}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                                        Select a trucking company already registered in WFT — no need to enter company info again.
                                    </p>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setData("company_mode", "later");
                                        setData("company_id", "");
                                        setData("vehicle_id", "");
                                    }}
                                    className={`p-5 rounded-2xl border-2 text-left transition ${
                                        data.company_mode === "later"
                                            ? "border-vivid-red bg-rose-50/50 shadow-sm"
                                            : "border-slate-200 hover:border-slate-300"
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm font-extrabold text-slate-900">
                                            Connect to a Company Later
                                        </span>
                                        <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${data.company_mode === "later" ? "border-vivid-red bg-vivid-red" : "border-slate-300"}`}>
                                            {data.company_mode === "later" && <span className="w-2 h-2 rounded-full bg-white" />}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                                        Register a permanent driver profile now and link it to any company later from Admin.
                                    </p>
                                </button>
                            </div>

                            {data.company_mode === "existing" && (
                                <div className="space-y-3">
                                    <input
                                        type="text"
                                        value={companySearch}
                                        onChange={(e) => setCompanySearch(e.target.value)}
                                        placeholder="Search registered company by name, Company ID, or USDOT number..."
                                        className={INPUT_BASE}
                                    />

                                    {filteredCompanies.length === 0 ? (
                                        <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                                            No registered companies found.{" "}
                                            <Link href={route("admin.registration.business.create")} className="text-vivid-red font-bold underline">
                                                Register a Trucking Business
                                            </Link>{" "}
                                            or select <strong>Connect to a Company Later</strong>.
                                        </div>
                                    ) : (
                                        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                                            {filteredCompanies.map((c) => {
                                                const active = String(c.id) === data.company_id;
                                                return (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setData("company_id", String(c.id));
                                                            setData("vehicle_id", "");
                                                        }}
                                                        className={`w-full flex items-center justify-between p-4 rounded-2xl border text-left transition ${
                                                            active
                                                                ? "border-dark-blue bg-blue-50/60"
                                                                : "border-slate-200 bg-white hover:bg-slate-50"
                                                        }`}
                                                    >
                                                        <div>
                                                            <div className="text-sm font-bold text-slate-900">
                                                                {c.legal_name}{" "}
                                                                <span className="text-xs font-bold text-dark-purple">({c.company_uid})</span>
                                                            </div>
                                                            <div className="text-xs text-slate-500 mt-0.5">
                                                                USDOT #{c.usdot_number}
                                                                {c.mc_number ? ` • MC #${c.mc_number}` : ""} &bull; {c.vehicles.length} Vehicle(s)
                                                            </div>
                                                        </div>
                                                        <span className={`px-4 py-1.5 rounded-xl text-xs font-bold ${active ? "bg-vivid-red text-white" : "bg-dark-blue text-white"}`}>
                                                            {active ? "Selected" : "Select"}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <Link href={route("admin.registration.index")} className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">
                                    &larr; Back
                                </Link>
                                <button
                                    type="button"
                                    disabled={!canProceedStep1}
                                    onClick={() => setStep(2)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition disabled:opacity-40 border-b-[3px] border-vivid-red"
                                >
                                    Continue to Driver Info &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 2: DRIVER INFO, QUALIFICATIONS & DOCUMENTS */}
                {step === 2 && (
                    <div className="space-y-6">
                        <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                            <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-bold text-white">Driver Information &amp; License Qualifications</h3>
                                    <p className="text-[11px] text-white/75">
                                        {selectedCompany
                                            ? `Registering under ${selectedCompany.legal_name} (${selectedCompany.company_uid})`
                                            : "Standalone permanent driver profile (connect to company later)"}
                                    </p>
                                </div>
                                <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-white/15 text-white">
                                    Step 2 of 4
                                </span>
                            </div>

                            <div className="p-6 sm:p-8 space-y-6">
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                                    {/* Left 2 cols: Personal & License */}
                                    <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4 items-start">
                                        <div>
                                            <label className={LABEL_BASE}>Full Legal Name <span className="text-vivid-red">*</span></label>
                                            <input type="text" required value={data.full_legal_name} onChange={(e) => setData("full_legal_name", e.target.value)} placeholder="Enter full legal name" className={INPUT_BASE} />
                                            <InputError message={errors.full_legal_name} className="mt-1" />
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>Date of Birth <span className="text-vivid-red">*</span></label>
                                            <input type="date" required value={data.date_of_birth} onChange={(e) => setData("date_of_birth", e.target.value)} className={INPUT_BASE} />
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>Phone Number <span className="text-vivid-red">*</span></label>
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

                                        <div>
                                            <label className={LABEL_BASE}>Email Address <span className="text-vivid-red">*</span></label>
                                            <input type="email" required value={data.email} onChange={(e) => setData("email", e.target.value)} placeholder="driver@example.com" className={INPUT_BASE} />
                                            <InputError message={errors.email} className="mt-1" />
                                        </div>

                                        <div className="sm:col-span-2">
                                            <label className={LABEL_BASE}>Home Address <span className="text-vivid-red">*</span></label>
                                            <input type="text" required value={data.address} onChange={(e) => setData("address", e.target.value)} placeholder="123 Main St, Atlanta, GA 30309" className={INPUT_BASE} />
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>License Category <span className="text-vivid-red">*</span></label>
                                            <div className="h-11 flex items-center gap-5 px-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
                                                {(["CDL", "Driver License"] as const).map((cat) => (
                                                    <label key={cat} className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                                                        <input
                                                            type="radio"
                                                            name="license_category"
                                                            checked={data.license_category === cat}
                                                            onChange={() => {
                                                                setData("license_category", cat);
                                                                setData("license_class", cat === "CDL" ? "Class A" : "Regular");
                                                            }}
                                                            className="text-vivid-red focus:ring-vivid-red"
                                                        />
                                                        <span>{cat}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>License Class</label>
                                            <select
                                                value={data.license_class}
                                                disabled={data.license_category !== "CDL"}
                                                onChange={(e) => setData("license_class", e.target.value)}
                                                className={`${INPUT_BASE} disabled:bg-slate-100`}
                                            >
                                                {data.license_category === "CDL" ? (
                                                    <>
                                                        <option value="Class A">Class A (Semi-Truck)</option>
                                                        <option value="Class B">Class B (Box / Straight)</option>
                                                        <option value="Class C">Class C</option>
                                                    </>
                                                ) : (
                                                    <option value="Regular">Regular U.S. Driver License</option>
                                                )}
                                            </select>
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>License State <span className="text-vivid-red">*</span></label>
                                            <select value={data.license_state} onChange={(e) => setData("license_state", e.target.value)} className={INPUT_BASE}>
                                                {US_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                                            </select>
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>License Number <span className="text-vivid-red">*</span></label>
                                            <input type="text" required value={data.license_number} onChange={(e) => setData("license_number", e.target.value)} placeholder="Enter license number" className={INPUT_BASE} />
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>License Expiration <span className="text-vivid-red">*</span></label>
                                            <input type="date" required value={data.license_expires_at} onChange={(e) => setData("license_expires_at", e.target.value)} className={INPUT_BASE} />
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>Medical Certificate Exp.</label>
                                            <input type="date" value={data.medical_card_expires_at} onChange={(e) => setData("medical_card_expires_at", e.target.value)} className={INPUT_BASE} />
                                        </div>
                                    </div>

                                    {/* Right col: Endorsements & Restrictions */}
                                    <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 space-y-4">
                                        <div>
                                            <div className="text-xs font-extrabold text-dark-blue">
                                                Endorsements (Optional)
                                            </div>
                                            <p className="text-[11px] text-slate-600 mt-0.5 mb-3">
                                                Select all CDL endorsements that apply:
                                            </p>
                                            <div className="space-y-2">
                                                {Object.entries(endorsementOptions).map(([code, label]) => (
                                                    <label key={code} className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={data.endorsements.includes(code)}
                                                            onChange={() => toggleEndorsement(code)}
                                                            className="rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                                        />
                                                        <span><strong>{code}:</strong> {label}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>

                                        <div>
                                            <label className={LABEL_BASE}>Restrictions (Optional)</label>
                                            <input
                                                type="text"
                                                value={data.restrictions}
                                                onChange={(e) => setData("restrictions", e.target.value)}
                                                placeholder="e.g. Automatic only"
                                                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800"
                                            />
                                        </div>

                                        <div className="pt-3 border-t border-blue-200 text-[11px] font-semibold text-dark-blue leading-relaxed">
                                            A regular U.S. Driver License holder cannot be assigned to a Semi Truck.
                                        </div>
                                    </div>
                                </div>

                                {selectedCompany && selectedCompany.vehicles.length > 0 && (
                                    <div className="pt-5 border-t border-slate-100 space-y-3">
                                        <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                                            Optional Vehicle Assignment (Can Also Assign Later)
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <select value={data.vehicle_id} onChange={(e) => setData("vehicle_id", e.target.value)} className={INPUT_BASE}>
                                                <option value="">Assign Later (No Vehicle Yet)</option>
                                                {selectedCompany.vehicles.map((v) => (
                                                    <option key={v.id} value={v.id}>
                                                        {v.unit_number || v.vehicle_uid} — {v.vehicle_type} ({v.year} {v.make})
                                                    </option>
                                                ))}
                                            </select>
                                            {data.vehicle_id && (
                                                <>
                                                    <select value={data.assignment_type} onChange={(e) => setData("assignment_type", e.target.value as "permanent" | "temporary")} className={INPUT_BASE}>
                                                        <option value="permanent">Permanent Assignment</option>
                                                        <option value="temporary">Temporary Assignment</option>
                                                    </select>
                                                    <input type="text" value={data.assignment_reason} onChange={(e) => setData("assignment_reason", e.target.value)} placeholder="Assignment reason (optional)" className={INPUT_BASE} />
                                                </>
                                            )}
                                        </div>
                                        {vehicleQualificationError && (
                                            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-vivid-red">
                                                Qualification Blocked: {vehicleQualificationError}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Driver Documents Table */}
                        <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                            <div className="bg-dark-blue px-6 py-3.5">
                                <h3 className="text-sm font-bold text-white">Driver Documents</h3>
                            </div>

                            <div className="p-6 sm:p-8 space-y-5">
                                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                            <tr>
                                                <th className="py-3 px-4">Document Type</th>
                                                <th className="py-3 px-4">Selected File</th>
                                                <th className="py-3 px-4">Expires On</th>
                                                <th className="py-3 px-4">Status</th>
                                                <th className="py-3 px-4 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {Object.entries(documentTypes).map(([key, label]) => {
                                                const doc = data.documents[key];
                                                const uploaded = Boolean(doc?.file);
                                                return (
                                                    <tr key={key} className="hover:bg-slate-50/50">
                                                        <td className="py-3.5 px-4 font-bold text-slate-900">{label}</td>
                                                        <td className="py-3.5 px-4 text-slate-600 max-w-[180px] truncate">{uploaded ? doc.file?.name : "—"}</td>
                                                        <td className="py-3.5 px-4">
                                                            <input type="date" value={doc?.expires_at || ""} onChange={(e) => updateDoc(key, { expires_at: e.target.value })} className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-700" />
                                                        </td>
                                                        <td className="py-3.5 px-4">
                                                            <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${uploaded ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-vivid-red border-rose-200"}`}>
                                                                {uploaded ? "Uploaded" : "Missing"}
                                                            </span>
                                                        </td>
                                                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                            <label className="cursor-pointer inline-flex items-center px-3.5 py-1.5 rounded-lg border border-dark-blue text-dark-blue hover:bg-dark-blue hover:text-white text-xs font-bold transition">
                                                                <span>{uploaded ? "Replace" : "Upload File"}</span>
                                                                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => updateDoc(key, { file: e.target.files?.[0] || null })} />
                                                            </label>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <label className="flex items-center gap-2.5 text-xs font-bold text-slate-900 cursor-pointer">
                                        <input type="checkbox" checked={data.send_driver_upload_link} onChange={(e) => setData("send_driver_upload_link", e.target.checked)} className="rounded border-slate-300 text-vivid-red" />
                                        <span>Email Secure Upload Link to Driver for Missing Documents</span>
                                    </label>
                                    {data.send_driver_upload_link && (
                                        <input type="email" value={data.driver_link_email || data.email} onChange={(e) => setData("driver_link_email", e.target.value)} placeholder="driver@example.com" className="h-10 w-full sm:w-64 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800" />
                                    )}
                                </div>

                                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                    <button type="button" onClick={() => setStep(1)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">
                                        &larr; Back
                                    </button>
                                    <button type="button" disabled={!canProceedStep2} onClick={() => setStep(3)} className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition disabled:opacity-40 border-b-[3px] border-vivid-red">
                                        Continue to Driver Payment &rarr;
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 3: DRIVER PAYMENT */}
                {step === 3 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">Driver Payment Setup</h3>
                                <p className="text-[11px] text-white/75">Earnings and payment history stay permanently with the driver profile.</p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-white/15 text-white">
                                Step 3 of 4
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <button
                                    type="button"
                                    onClick={() => setData("payment_mode", "now")}
                                    className={`p-5 rounded-2xl border-2 text-left transition ${data.payment_mode === "now" ? "border-vivid-red bg-rose-50/50" : "border-slate-200 hover:border-slate-300"}`}
                                >
                                    <div className="text-sm font-extrabold text-slate-900">Set Up Payment Now</div>
                                    <p className="text-xs text-slate-500 mt-1">Choose payment method, rate, frequency, and optional pay agreement.</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setData("payment_mode", "later")}
                                    className={`p-5 rounded-2xl border-2 text-left transition ${data.payment_mode === "later" ? "border-vivid-red bg-rose-50/50" : "border-slate-200 hover:border-slate-300"}`}
                                >
                                    <div className="text-sm font-extrabold text-slate-900">Skip for Later</div>
                                    <p className="text-xs text-slate-500 mt-1">An authorized Admin can configure driver payment anytime later.</p>
                                </button>
                            </div>

                            {data.payment_mode === "now" && (
                                <div className="space-y-5">
                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                        {Object.entries(paymentMethods).map(([key, label]) => (
                                            <button
                                                key={key}
                                                type="button"
                                                onClick={() => setData("payment_method", key)}
                                                className={`p-3.5 rounded-xl border-2 text-xs font-bold transition ${
                                                    data.payment_method === key
                                                        ? "border-dark-blue bg-blue-50 text-dark-blue"
                                                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                                                }`}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                        <div>
                                            <label className={LABEL_BASE}>
                                                Rate / Amount {data.payment_method === "percentage_of_load" ? "(%)" : "($)"} *
                                            </label>
                                            <input type="number" step="0.01" required value={data.rate_amount} onChange={(e) => setData("rate_amount", e.target.value)} placeholder={data.payment_method === "percentage_of_load" ? "e.g. 25" : "e.g. 1200"} className={INPUT_BASE} />
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>Payment Frequency *</label>
                                            <select value={data.payment_frequency} onChange={(e) => setData("payment_frequency", e.target.value)} className={INPUT_BASE}>
                                                <option value="Weekly">Weekly</option>
                                                <option value="Bi-Weekly">Bi-Weekly</option>
                                                <option value="Monthly">Monthly</option>
                                                <option value="Per Load">Per Load</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-dark-blue">
                                        <strong>Effective Date:</strong> Automatically recorded when the driver starts their first load in WFT.
                                    </div>

                                    <div>
                                        <label className={LABEL_BASE}>Pay Agreement Upload (Optional — Saved to Google Drive)</label>
                                        <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setData("pay_agreement", e.target.files?.[0] || null)} className="w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-slate-100 file:font-bold" />
                                    </div>
                                </div>
                            )}

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <button type="button" onClick={() => setStep(2)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">
                                    &larr; Back
                                </button>
                                <button type="button" disabled={!canProceedStep3} onClick={() => setStep(4)} className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition disabled:opacity-40 border-b-[3px] border-vivid-red">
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
                                <h3 className="text-sm font-bold text-white">Review &amp; Submit Driver Registration</h3>
                                <p className="text-[11px] text-white/75">Confirm all driver profile, document, and payment details.</p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 4 of 4
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                                    <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex justify-between">
                                        <span className="font-extrabold text-dark-blue uppercase">Driver Info</span>
                                        <button type="button" onClick={() => setStep(2)} className="text-vivid-red font-bold">Edit</button>
                                    </div>
                                    <div className="p-4 space-y-1.5 text-dark-blue">
                                        <div>Name: <strong>{data.full_legal_name}</strong></div>
                                        <div>DOB: <strong>{data.date_of_birth}</strong></div>
                                        <div>Phone: <strong>{data.phone}</strong></div>
                                        <div>Email: <strong>{data.email}</strong></div>
                                        <div>License: <strong>{data.license_category} ({data.license_class}) — {data.license_state} #{data.license_number}</strong></div>
                                        <div>Expires: <strong>{data.license_expires_at}</strong></div>
                                    </div>
                                </div>

                                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                                    <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex justify-between">
                                        <span className="font-extrabold text-dark-blue uppercase">Company &amp; Vehicle</span>
                                        <button type="button" onClick={() => setStep(1)} className="text-vivid-red font-bold">Edit</button>
                                    </div>
                                    <div className="p-4 space-y-1.5 text-dark-blue">
                                        <div>Company: <strong>{selectedCompany ? selectedCompany.legal_name : "Connect Later"}</strong></div>
                                        <div>Vehicle: <strong>{selectedVehicle ? `${selectedVehicle.unit_number || selectedVehicle.vehicle_uid} (${selectedVehicle.vehicle_type})` : "Not Assigned Yet"}</strong></div>
                                        <div>Endorsements: <strong>{data.endorsements.length ? data.endorsements.join(", ") : "None"}</strong></div>
                                    </div>
                                </div>

                                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                                    <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex justify-between">
                                        <span className="font-extrabold text-dark-blue uppercase">Payment &amp; Docs</span>
                                        <button type="button" onClick={() => setStep(3)} className="text-vivid-red font-bold">Edit</button>
                                    </div>
                                    <div className="p-4 space-y-1.5 text-dark-blue">
                                        <div>Payment: <strong>{data.payment_mode === "now" ? `${paymentMethods[data.payment_method]} (${data.rate_amount})` : "Skipped for Later"}</strong></div>
                                        {Object.entries(documentTypes).map(([k, lbl]) => (
                                            <div key={k} className="flex justify-between">
                                                <span>{lbl}</span>
                                                <strong className={data.documents[k]?.file ? "text-emerald-600" : "text-vivid-red"}>
                                                    {data.documents[k]?.file ? "Uploaded" : "Missing"}
                                                </strong>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="rounded border-slate-300 text-vivid-red focus:ring-vivid-red" />
                                <span>I confirm the driver registration details above are accurate.</span>
                            </label>

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <button type="button" onClick={() => setStep(3)} className="px-5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">
                                    &larr; Back
                                </button>
                                <div className="flex items-center gap-3">
                                    <button type="button" disabled={savingDraft} onClick={handleSaveDraft} className="px-5 py-2.5 rounded-xl border border-dark-blue text-dark-blue hover:bg-blue-50 text-xs font-bold transition">
                                        {savingDraft ? "Saving..." : "Save for Later"}
                                    </button>
                                    <button type="submit" disabled={!confirmed || processing} className="px-8 py-3 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-md transition disabled:opacity-40">
                                        {processing ? "Saving Driver Profile..." : "Submit Driver Registration →"}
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
