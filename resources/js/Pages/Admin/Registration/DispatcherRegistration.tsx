import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router, useForm, usePage } from "@inertiajs/react";
import { useMemo, useState } from "react";

interface CompanyOpt {
    id: number;
    company_uid: string;
    legal_name: string;
}

interface VehicleOpt {
    id: number;
    vehicle_uid: string;
    company_id?: number | null;
    unit_number?: string | null;
    vehicle_type: string;
    year: number;
    make: string;
    model: string;
    status: string;
    company?: { id: number; company_uid: string; legal_name: string } | null;
    active_driver?: { id: number; full_legal_name: string } | null;
}

interface DriverOpt {
    id: number;
    driver_uid: string;
    company_id?: number | null;
    full_legal_name: string;
    status: string;
    company?: { id: number; company_uid: string; legal_name: string } | null;
}

interface ManagementLevelCfg {
    label: string;
    description: string;
    default_permissions: string[];
}

interface DraftRecord {
    id: number;
    draft_uid: string;
    current_step: number;
    payload: Record<string, any>;
}

interface Props {
    companies: CompanyOpt[];
    vehicles: VehicleOpt[];
    drivers: DriverOpt[];
    paymentMethods: Record<string, string>;
    assignmentScopes: Record<string, string>;
    managementLevels: Record<string, ManagementLevelCfg>;
    permissionOptions: Record<string, string>;
    googleDriveConfigured: boolean;
    draft?: DraftRecord | null;
}

const INPUT_BASE =
    "h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition";

const LABEL_BASE =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5";

type StepNum = 1 | 2 | 3 | 4;

export default function DispatcherRegistration({
    companies,
    vehicles,
    drivers,
    paymentMethods,
    assignmentScopes,
    managementLevels,
    permissionOptions,
    draft,
}: Props) {
    const authUser = (usePage().props as any).auth?.user;
    const isAdmin = authUser?.is_admin ?? true;

    const p = draft?.payload || {};
    const [step, setStep] = useState<StepNum>(
        Math.min(Math.max(draft?.current_step || 1, 1), 4) as StepNum,
    );
    const [savingDraft, setSavingDraft] = useState(false);

    const { data, setData, post, processing, errors } = useForm<{
        draft_id: number | null;
        full_legal_name: string;
        phone: string;
        email: string;
        address: string;
        setup_payment: boolean;
        payment_method: string;
        rate_amount: string;
        payment_frequency: string;
        effective_date: string;
        agreement_file: File | null;
        company_id: string;
        assignment_scope: string;
        vehicle_ids: number[];
        driver_ids: number[];
        management_level: string;
        permissions: string[];
        create_user_account: boolean;
        account_password: string;
        activate_immediately: boolean;
    }>({
        draft_id: draft?.id ?? null,
        full_legal_name: p.full_legal_name || "",
        phone: p.phone || "",
        email: p.email || "",
        address: p.address || "",
        setup_payment: p.setup_payment ?? true,
        payment_method: p.payment_method || "fixed_weekly",
        rate_amount: p.rate_amount || "",
        payment_frequency: p.payment_frequency || "Weekly",
        effective_date: p.effective_date || "",
        agreement_file: null,
        company_id: p.company_id || "",
        assignment_scope: p.assignment_scope || "specific_vehicles",
        vehicle_ids: Array.isArray(p.vehicle_ids) ? p.vehicle_ids : [],
        driver_ids: Array.isArray(p.driver_ids) ? p.driver_ids : [],
        management_level: p.management_level || "standard_dispatcher",
        permissions: Array.isArray(p.permissions)
            ? p.permissions
            : managementLevels.standard_dispatcher?.default_permissions || [],
        create_user_account: p.create_user_account ?? true,
        account_password: "",
        activate_immediately: p.activate_immediately ?? isAdmin,
    });

    const formatPhone = (raw: string): string => {
        const digits = raw.replace(/\D/g, "").slice(0, 10);
        if (digits.length <= 3) return digits;
        if (digits.length <= 6)
            return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    };

    const phoneDigits = data.phone.replace(/\D/g, "");
    const isPhoneValid = phoneDigits.length === 10;

    const filteredVehicles = useMemo(() => {
        if (!data.company_id) return vehicles;
        return vehicles.filter((v) => String(v.company_id) === data.company_id);
    }, [vehicles, data.company_id]);

    const filteredDrivers = useMemo(() => {
        if (!data.company_id) return drivers;
        return drivers.filter((d) => String(d.company_id) === data.company_id);
    }, [drivers, data.company_id]);

    const toggleVehicle = (id: number) => {
        setData(
            "vehicle_ids",
            data.vehicle_ids.includes(id)
                ? data.vehicle_ids.filter((v) => v !== id)
                : [...data.vehicle_ids, id],
        );
    };

    const toggleAllVehicles = () => {
        const visibleIds = filteredVehicles.map((v) => v.id);
        const allSelected =
            visibleIds.length > 0 &&
            visibleIds.every((id) => data.vehicle_ids.includes(id));
        setData("vehicle_ids", allSelected ? [] : visibleIds);
    };

    const toggleDriver = (id: number) => {
        setData(
            "driver_ids",
            data.driver_ids.includes(id)
                ? data.driver_ids.filter((d) => d !== id)
                : [...data.driver_ids, id],
        );
    };

    const selectManagementLevel = (levelKey: string) => {
        const cfg = managementLevels[levelKey];
        setData((prev) => ({
            ...prev,
            management_level: levelKey,
            permissions:
                levelKey === "custom"
                    ? prev.permissions
                    : cfg?.default_permissions || [],
        }));
    };

    const togglePermission = (perm: string) => {
        const next = data.permissions.includes(perm)
            ? data.permissions.filter((p) => p !== perm)
            : [...data.permissions, perm];
        setData((prev) => ({
            ...prev,
            management_level: "custom",
            permissions: next,
        }));
    };

    const canProceedStep1 =
        data.full_legal_name.trim() !== "" &&
        isPhoneValid &&
        data.email.trim() !== "" &&
        data.address.trim() !== "";

    const handleSaveDraft = () => {
        setSavingDraft(true);
        router.post(
            route("admin.registration.drafts.save"),
            {
                draft_id: data.draft_id,
                registration_type: "dispatcher",
                title: data.full_legal_name || "Dispatcher Draft",
                current_step: step,
                payload: {
                    full_legal_name: data.full_legal_name,
                    phone: data.phone,
                    email: data.email,
                    address: data.address,
                    setup_payment: data.setup_payment,
                    payment_method: data.payment_method,
                    rate_amount: data.rate_amount,
                    payment_frequency: data.payment_frequency,
                    effective_date: data.effective_date,
                    company_id: data.company_id,
                    assignment_scope: data.assignment_scope,
                    vehicle_ids: data.vehicle_ids,
                    driver_ids: data.driver_ids,
                    management_level: data.management_level,
                    permissions: data.permissions,
                    create_user_account: data.create_user_account,
                },
            },
            { onFinish: () => setSavingDraft(false) },
        );
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route("admin.registration.dispatcher.store"), {
            forceFormData: true,
        });
    };

    const steps: { num: StepNum; label: string }[] = [
        { num: 1, label: "Info & Payment" },
        { num: 2, label: "Vehicle Assignment" },
        { num: 3, label: "Access Management" },
        { num: 4, label: "Review & Activate" },
    ];

    const selectedVehicleLabels = vehicles
        .filter((v) => data.vehicle_ids.includes(v.id))
        .map((v) => v.vehicle_uid);

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5 flex-wrap">
                            <span>Dispatcher Registration</span>
                            <span className="text-[11px] bg-vivid-red text-white font-bold px-2.5 py-0.5 rounded-full">
                                Step {step + 1} of 5
                            </span>
                            {draft && (
                                <span className="text-[11px] bg-amber-100 text-amber-800 font-bold px-2.5 py-0.5 rounded-full">
                                    Resuming {draft.draft_uid}
                                </span>
                            )}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Create a unique Dispatcher profile (Dsp-XXXX) with
                            separate payment agreement, fleet assignments, and
                            Admin-controlled permissions.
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
            <Head title="Register as a Dispatcher - Wright Finder Trans" />

            <form onSubmit={submit} className="max-w-6xl mx-auto space-y-6">
                {/* Stepper */}
                <div className="bg-white border border-slate-200/80 rounded-2xl px-6 py-4 shadow-sm overflow-x-auto">
                    <div className="flex items-center justify-between min-w-[480px]">
                        {steps.map((s, idx) => {
                            const done = step > s.num;
                            const active = step === s.num;
                            return (
                                <div
                                    key={s.num}
                                    className="flex items-center flex-1 last:flex-none"
                                >
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (s.num < step || canProceedStep1)
                                                setStep(s.num);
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
                                                step > s.num
                                                    ? "bg-dark-blue"
                                                    : "bg-slate-200"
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
                        <div className="font-bold">
                            Please fix the following errors:
                        </div>
                        {Object.entries(errors).map(([k, msg]) => (
                            <div key={k}>&bull; {msg}</div>
                        ))}
                    </div>
                )}

                {/* STEP 1 (Step 2 of 5): DISPATCH INFORMATION & PAYMENT */}
                {step === 1 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">
                                    Step 2: Dispatch Information &amp; Payment
                                </h3>
                                <p className="text-[11px] text-white/75">
                                    Dispatcher payment agreements are stored
                                    strictly separately from driver payments and
                                    company service fees.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 2 of 5
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {/* Personal Information */}
                                <div className="rounded-2xl border border-slate-200 p-5 space-y-4">
                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-dark-blue border-b border-slate-100 pb-2">
                                        Personal Information
                                    </h4>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Full Legal Name *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={data.full_legal_name}
                                            onChange={(e) =>
                                                setData(
                                                    "full_legal_name",
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Enter full name"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Phone Number *
                                        </label>
                                        <input
                                            type="tel"
                                            inputMode="numeric"
                                            required
                                            maxLength={14}
                                            value={data.phone}
                                            onChange={(e) =>
                                                setData(
                                                    "phone",
                                                    formatPhone(e.target.value),
                                                )
                                            }
                                            placeholder="(123) 456-7890"
                                            className={INPUT_BASE}
                                        />
                                        {data.phone.length > 0 &&
                                            !isPhoneValid && (
                                                <p className="text-[11px] text-vivid-red font-semibold mt-1">
                                                    {phoneDigits.length}/10
                                                    digits required
                                                </p>
                                            )}
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Email Address *
                                        </label>
                                        <input
                                            type="email"
                                            required
                                            value={data.email}
                                            onChange={(e) =>
                                                setData("email", e.target.value)
                                            }
                                            placeholder="dispatcher@company.com"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Home Address *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={data.address}
                                            onChange={(e) =>
                                                setData(
                                                    "address",
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Street, City, State, ZIP"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                </div>

                                {/* Dispatcher Payment Details */}
                                <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/50 space-y-4">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-dark-blue">
                                            Payment Details (Separate from
                                            Driver Pay)
                                        </h4>
                                        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={data.setup_payment}
                                                onChange={(e) =>
                                                    setData(
                                                        "setup_payment",
                                                        e.target.checked,
                                                    )
                                                }
                                                className="rounded border-slate-300 text-vivid-red"
                                            />
                                            <span>Set Up Now</span>
                                        </label>
                                    </div>

                                    {!data.setup_payment ? (
                                        <div className="rounded-xl bg-white border border-slate-200 p-4 text-xs text-slate-500">
                                            Payment setup skipped for now — you
                                            can add an effective-dated
                                            dispatcher payment agreement anytime
                                            from the Dispatcher profile.
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div>
                                                <label className={LABEL_BASE}>
                                                    Payment Method *
                                                </label>
                                                <select
                                                    value={data.payment_method}
                                                    onChange={(e) =>
                                                        setData(
                                                            "payment_method",
                                                            e.target.value,
                                                        )
                                                    }
                                                    className={INPUT_BASE}
                                                >
                                                    {Object.entries(
                                                        paymentMethods,
                                                    ).map(([k, lbl]) => (
                                                        <option
                                                            key={k}
                                                            value={k}
                                                        >
                                                            {lbl}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label
                                                        className={LABEL_BASE}
                                                    >
                                                        Rate / Amount *
                                                    </label>
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        min="0"
                                                        value={data.rate_amount}
                                                        onChange={(e) =>
                                                            setData(
                                                                "rate_amount",
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="e.g. 1000.00"
                                                        className={INPUT_BASE}
                                                    />
                                                </div>
                                                <div>
                                                    <label
                                                        className={LABEL_BASE}
                                                    >
                                                        Payment Frequency *
                                                    </label>
                                                    <select
                                                        value={
                                                            data.payment_frequency
                                                        }
                                                        onChange={(e) =>
                                                            setData(
                                                                "payment_frequency",
                                                                e.target.value,
                                                            )
                                                        }
                                                        className={INPUT_BASE}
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
                                            </div>
                                            <div>
                                                <label className={LABEL_BASE}>
                                                    Effective Date
                                                </label>
                                                <input
                                                    type="date"
                                                    value={data.effective_date}
                                                    onChange={(e) =>
                                                        setData(
                                                            "effective_date",
                                                            e.target.value,
                                                        )
                                                    }
                                                    className={INPUT_BASE}
                                                />
                                            </div>
                                            <div>
                                                <label className={LABEL_BASE}>
                                                    Upload Signed Agreement
                                                    (Optional — Google Drive)
                                                </label>
                                                <input
                                                    type="file"
                                                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                                                    onChange={(e) =>
                                                        setData(
                                                            "agreement_file",
                                                            e.target
                                                                .files?.[0] ||
                                                                null,
                                                        )
                                                    }
                                                    className="w-full rounded-xl border border-dashed border-dark-blue/40 bg-white px-3 py-2.5 text-xs text-slate-700"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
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
                                    disabled={!canProceedStep1}
                                    onClick={() => setStep(2)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold disabled:opacity-40 transition border-b-[3px] border-vivid-red"
                                >
                                    Next: Vehicle Assignment &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 2 (Step 3 of 5): VEHICLE & DRIVER ASSIGNMENT */}
                {step === 2 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">
                                    Step 3: Vehicle &amp; Driver Assignment
                                </h3>
                                <p className="text-[11px] text-white/75">
                                    Choose how the dispatcher will access
                                    vehicles and drivers. All assignment history
                                    is preserved.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 3 of 5
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            {/* Scope Cards */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                                {Object.entries(assignmentScopes).map(
                                    ([key, label]) => {
                                        const active =
                                            data.assignment_scope === key;
                                        return (
                                            <button
                                                key={key}
                                                type="button"
                                                onClick={() =>
                                                    setData(
                                                        "assignment_scope",
                                                        key,
                                                    )
                                                }
                                                className={`p-3.5 rounded-2xl border-2 text-center transition ${
                                                    active
                                                        ? "border-vivid-red bg-rose-50/50 text-dark-blue shadow-sm"
                                                        : "border-slate-200 bg-white text-slate-600 hover:border-dark-blue/40"
                                                }`}
                                            >
                                                <div className="text-xs font-extrabold leading-snug">
                                                    {label}
                                                </div>
                                            </button>
                                        );
                                    },
                                )}
                            </div>

                            {/* Optional Company Filter */}
                            <div className="max-w-md">
                                <label className={LABEL_BASE}>
                                    Company Scope / Filter (Optional)
                                </label>
                                <select
                                    value={data.company_id}
                                    onChange={(e) =>
                                        setData("company_id", e.target.value)
                                    }
                                    className={INPUT_BASE}
                                >
                                    <option value="">
                                        All Registered Companies
                                    </option>
                                    {companies.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.legal_name} ({c.company_uid})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Vehicle Selection Table + Optional Driver Selection */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                                <div className="lg:col-span-8 rounded-2xl border border-slate-200 overflow-hidden">
                                    <div className="bg-dark-blue px-4 py-2.5 flex items-center justify-between text-white">
                                        <span className="text-xs font-bold">
                                            Vehicle Selection (
                                            {data.vehicle_ids.length} selected)
                                        </span>
                                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={
                                                    filteredVehicles.length >
                                                        0 &&
                                                    filteredVehicles.every(
                                                        (v) =>
                                                            data.vehicle_ids.includes(
                                                                v.id,
                                                            ),
                                                    )
                                                }
                                                onChange={toggleAllVehicles}
                                                className="rounded border-white/40 text-vivid-red"
                                            />
                                            <span>Select All Vehicles</span>
                                        </label>
                                    </div>
                                    <div className="overflow-x-auto max-h-72">
                                        {filteredVehicles.length === 0 ? (
                                            <div className="p-6 text-center text-xs text-slate-400">
                                                No vehicles available for this
                                                filter yet. Vehicles can also be
                                                assigned later.
                                            </div>
                                        ) : (
                                            <table className="w-full text-left text-xs">
                                                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                                                    <tr>
                                                        <th className="py-2.5 px-3">
                                                            Select
                                                        </th>
                                                        <th className="py-2.5 px-3">
                                                            Vehicle ID
                                                        </th>
                                                        <th className="py-2.5 px-3">
                                                            Vehicle Details
                                                        </th>
                                                        <th className="py-2.5 px-3">
                                                            Company
                                                        </th>
                                                        <th className="py-2.5 px-3">
                                                            Status
                                                        </th>
                                                        <th className="py-2.5 px-3">
                                                            Latest Driver
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {filteredVehicles.map(
                                                        (v) => (
                                                            <tr
                                                                key={v.id}
                                                                className="hover:bg-slate-50"
                                                            >
                                                                <td className="py-2.5 px-3">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={data.vehicle_ids.includes(
                                                                            v.id,
                                                                        )}
                                                                        onChange={() =>
                                                                            toggleVehicle(
                                                                                v.id,
                                                                            )
                                                                        }
                                                                        className="rounded border-slate-300 text-vivid-red"
                                                                    />
                                                                </td>
                                                                <td className="py-2.5 px-3 font-extrabold text-dark-blue whitespace-nowrap">
                                                                    {
                                                                        v.vehicle_uid
                                                                    }
                                                                </td>
                                                                <td className="py-2.5 px-3 text-slate-800">
                                                                    {v.year}{" "}
                                                                    {v.make}{" "}
                                                                    {v.model} (
                                                                    {
                                                                        v.vehicle_type
                                                                    }
                                                                    )
                                                                </td>
                                                                <td className="py-2.5 px-3 text-slate-600">
                                                                    {v.company
                                                                        ?.legal_name ||
                                                                        "—"}
                                                                </td>
                                                                <td className="py-2.5 px-3">
                                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                                                        {
                                                                            v.status
                                                                        }
                                                                    </span>
                                                                </td>
                                                                <td className="py-2.5 px-3 text-slate-600">
                                                                    {v
                                                                        .active_driver
                                                                        ?.full_legal_name ||
                                                                        "No Driver"}
                                                                </td>
                                                            </tr>
                                                        ),
                                                    )}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                </div>

                                <div className="lg:col-span-4 rounded-2xl border border-slate-200 overflow-hidden">
                                    <div className="bg-dark-blue px-4 py-2.5 text-xs font-bold text-white">
                                        Driver Selection (Optional)
                                    </div>
                                    <div className="p-3 space-y-2 max-h-72 overflow-y-auto">
                                        {filteredDrivers.length === 0 ? (
                                            <div className="p-4 text-center text-xs text-slate-400">
                                                No drivers registered yet.
                                            </div>
                                        ) : (
                                            filteredDrivers.map((d) => (
                                                <label
                                                    key={d.id}
                                                    className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 cursor-pointer text-xs text-slate-800"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={data.driver_ids.includes(
                                                            d.id,
                                                        )}
                                                        onChange={() =>
                                                            toggleDriver(d.id)
                                                        }
                                                        className="rounded border-slate-300 text-vivid-red"
                                                    />
                                                    <div>
                                                        <div className="font-bold">
                                                            {d.full_legal_name}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400">
                                                            {d.driver_uid}
                                                        </div>
                                                    </div>
                                                </label>
                                            ))
                                        )}
                                    </div>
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
                                    onClick={() => setStep(3)}
                                    className="px-7 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition border-b-[3px] border-vivid-red"
                                >
                                    Next: Access Management &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 3 (Step 4 of 5): ACCESS MANAGEMENT */}
                {step === 3 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">
                                    Step 4: Access Management
                                </h3>
                                <p className="text-[11px] text-white/75">
                                    Set the dispatcher&apos;s management level
                                    and granular permissions controlled by
                                    Admin.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 4 of 5
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {/* Management Level */}
                                <div className="rounded-2xl border border-slate-200 p-5 space-y-3">
                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-dark-blue">
                                        Management Level
                                    </h4>
                                    {Object.entries(managementLevels).map(
                                        ([key, cfg]) => {
                                            const active =
                                                data.management_level === key;
                                            return (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    onClick={() =>
                                                        selectManagementLevel(
                                                            key,
                                                        )
                                                    }
                                                    className={`w-full text-left p-4 rounded-xl border-2 transition flex items-start justify-between gap-3 ${
                                                        active
                                                            ? "border-vivid-red bg-rose-50/40"
                                                            : "border-slate-200 hover:border-dark-blue/40"
                                                    }`}
                                                >
                                                    <div>
                                                        <div className="text-xs font-extrabold text-slate-900">
                                                            {cfg.label}
                                                        </div>
                                                        <div className="text-[11px] text-slate-500 mt-0.5">
                                                            {cfg.description}
                                                        </div>
                                                    </div>
                                                    <span
                                                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                                                            active
                                                                ? "border-vivid-red bg-vivid-red"
                                                                : "border-slate-300"
                                                        }`}
                                                    >
                                                        {active && (
                                                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                                        )}
                                                    </span>
                                                </button>
                                            );
                                        },
                                    )}
                                </div>

                                {/* Granular Permissions */}
                                <div className="rounded-2xl border border-slate-200 p-5 space-y-3">
                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-dark-blue">
                                        Permissions ({data.permissions.length}{" "}
                                        enabled)
                                    </h4>
                                    <div className="space-y-2">
                                        {Object.entries(permissionOptions).map(
                                            ([key, label]) => (
                                                <label
                                                    key={key}
                                                    className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs font-bold text-slate-800"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={data.permissions.includes(
                                                            key,
                                                        )}
                                                        onChange={() =>
                                                            togglePermission(
                                                                key,
                                                            )
                                                        }
                                                        className="w-4 h-4 rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                                                    />
                                                    <span>{label}</span>
                                                </label>
                                            ),
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-dark-blue font-medium">
                                <strong>Role Boundary:</strong> Admin always
                                retains full access to company information,
                                approvals, and financial records. Dispatcher
                                access is strictly limited to the permissions
                                above.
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
                                    Next: Review &amp; Submit &rarr;
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* STEP 4 (Step 5 of 5): ACCOUNT SETUP, REVIEW, SUBMIT & ACTIVATE */}
                {step === 4 && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">
                                    Step 5: Account Setup, Review, Submit &amp;
                                    Activate
                                </h3>
                                <p className="text-[11px] text-white/75">
                                    Review all dispatcher details, optionally
                                    create their portal login account, and
                                    submit.
                                </p>
                            </div>
                            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-vivid-red text-white">
                                Step 5 of 5
                            </span>
                        </div>

                        <div className="p-6 sm:p-8 space-y-5">
                            {/* Summary Table with Edit buttons */}
                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">
                                        1. Personal Info &amp; Payment Agreement
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setStep(1)}
                                        className="text-xs font-bold text-vivid-red hover:underline"
                                    >
                                        Edit
                                    </button>
                                </div>
                                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                            Dispatcher Name
                                        </span>
                                        <strong>{data.full_legal_name}</strong>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                            Phone &amp; Email
                                        </span>
                                        {data.phone} &bull; {data.email}
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                            Home Address
                                        </span>
                                        {data.address}
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                            Dispatcher Payment
                                        </span>
                                        {data.setup_payment && data.rate_amount
                                            ? `${paymentMethods[data.payment_method] || data.payment_method} — ${data.rate_amount} (${data.payment_frequency})`
                                            : "Skipped (add later)"}
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">
                                        2. Fleet &amp; Driver Assignment
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setStep(2)}
                                        className="text-xs font-bold text-vivid-red hover:underline"
                                    >
                                        Edit
                                    </button>
                                </div>
                                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                            Assignment Scope
                                        </span>
                                        <strong>
                                            {
                                                assignmentScopes[
                                                    data.assignment_scope
                                                ]
                                            }
                                        </strong>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                            Vehicles Assigned
                                        </span>
                                        {selectedVehicleLabels.length > 0
                                            ? `${selectedVehicleLabels.length} Vehicles (${selectedVehicleLabels.join(", ")})`
                                            : "None selected yet"}
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                <div className="bg-slate-100 px-4 py-2.5 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-dark-blue">
                                        3. Access Management &amp; Permissions
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setStep(3)}
                                        className="text-xs font-bold text-vivid-red hover:underline"
                                    >
                                        Edit
                                    </button>
                                </div>
                                <div className="p-4 space-y-2 text-xs text-slate-700">
                                    <div>
                                        Management Level:{" "}
                                        <strong>
                                            {
                                                managementLevels[
                                                    data.management_level
                                                ]?.label
                                            }
                                        </strong>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {data.permissions.map((perm) => (
                                            <span
                                                key={perm}
                                                className="px-2.5 py-0.5 rounded-full bg-dark-blue/10 text-dark-blue text-[11px] font-bold"
                                            >
                                                {permissionOptions[perm] ||
                                                    perm}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                                <button
                                    type="button"
                                    onClick={() => setStep(3)}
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
                                        {savingDraft
                                            ? "Saving..."
                                            : "Save for Later"}
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="px-8 py-3 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold shadow-md disabled:opacity-40 transition border-b-[3px] border-vivid-red"
                                    >
                                        {processing
                                            ? "Submitting..."
                                            : "✓ Submit Registration"}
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
