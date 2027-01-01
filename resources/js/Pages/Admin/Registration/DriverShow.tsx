import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router, useForm, usePage } from "@inertiajs/react";
import { useState } from "react";

interface DriverCredentialsFlash {
    username: string;
    email: string;
    password?: string | null;
    must_change_password: boolean;
    login_url: string;
    email_sent: boolean;
}

interface Props {
    driver: any;
    availableVehicles: any[];
    companies: { id: number; company_uid: string; legal_name: string; usdot_number: string }[];
    dispatchers: { id: number; dispatcher_uid: string; full_legal_name: string }[];
    documentTypes: Record<string, string>;
    documentStatuses: string[];
    endorsementOptions: Record<string, string>;
    paymentMethods: Record<string, string>;
    profileStatuses: string[];
    availabilityStatuses: string[];
    loadStatuses: string[];
    expenseCategories: Record<string, string>;
    expenseEntryTypes: Record<string, string>;
    invoiceArrangements: Record<string, string>;
    detectedArrangement: string;
    defaultPayPeriod: {
        period_start_date: string;
        period_end_date: string;
        invoice_date: string;
        payment_due_date: string;
    };
    auditLogs: any[];
    authLogs: any[];
    driverLoginUrl: string;
    suggestedUsername?: string;
    isAdmin: boolean;
    flashSuccess?: string | null;
    generatedUploadLink?: string | null;
    driverCredentials?: DriverCredentialsFlash | null;
}

type ProfileTab =
    | "overview"
    | "documents"
    | "vehicle"
    | "payments"
    | "loads"
    | "portal"
    | "status";

const INPUT_BASE =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition";

const LABEL_BASE =
    "block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1";

function pill(status: string) {
    const map: Record<string, string> = {
        Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Available: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Uploaded: "bg-blue-50 text-blue-700 border-blue-200",
        "On Load": "bg-blue-50 text-dark-blue border-blue-200",
        Assigned: "bg-blue-50 text-dark-blue border-blue-200",
        "Pending Review": "bg-amber-50 text-amber-800 border-amber-200",
        Unpaid: "bg-amber-50 text-amber-800 border-amber-200",
        "On Leave": "bg-amber-50 text-amber-800 border-amber-200",
        Missing: "bg-rose-50 text-vivid-red border-rose-200",
        Disputed: "bg-rose-50 text-vivid-red border-rose-200",
        Unavailable: "bg-rose-50 text-vivid-red border-rose-200",
        Rejected: "bg-red-100 text-red-800 border-red-300",
        Cancelled: "bg-slate-200 text-slate-600 border-slate-300",
        Archived: "bg-slate-200 text-slate-700 border-slate-300",
        Suspended: "bg-red-100 text-red-800 border-red-300",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

export default function DriverShow({
    driver,
    availableVehicles,
    companies,
    dispatchers,
    documentTypes,
    documentStatuses,
    paymentMethods,
    profileStatuses,
    availabilityStatuses,
    loadStatuses,
    expenseCategories,
    expenseEntryTypes,
    invoiceArrangements,
    detectedArrangement,
    defaultPayPeriod,
    auditLogs,
    authLogs,
    driverLoginUrl,
    suggestedUsername,
    isAdmin,
    flashSuccess,
    generatedUploadLink,
    driverCredentials,
}: Props) {
    const pageErrors = (usePage().props as any).errors || {};
    const [tab, setTab] = useState<ProfileTab>(driverCredentials ? "portal" : "overview");
    const [editingProfile, setEditingProfile] = useState(false);
    const [uploadType, setUploadType] = useState<string | null>(null);
    const [reviewDoc, setReviewDoc] = useState<any | null>(null);
    const [showInvoiceModal, setShowInvoiceModal] = useState(false);
    const [copiedLoginUrl, setCopiedLoginUrl] = useState(false);
    const [copiedCreds, setCopiedCreds] = useState(false);

    // Edit Driver Profile + Emergency Contact form
    const editForm = useForm({
        full_legal_name: driver.full_legal_name || "",
        date_of_birth: driver.date_of_birth || "",
        hire_date: driver.hire_date || "",
        phone: driver.phone || "",
        email: driver.email || "",
        address: driver.address || "",
        emergency_contact_name: driver.emergency_contact_name || "",
        emergency_contact_relationship: driver.emergency_contact_relationship || "",
        emergency_contact_phone: driver.emergency_contact_phone || "",
        license_number: driver.license_number || "",
        license_state: driver.license_state || "GA",
        license_category: driver.license_category || "CDL",
        license_class: driver.license_class || "Class A",
        restrictions: driver.restrictions || "",
        license_expires_at: driver.license_expires_at || "",
        medical_card_expires_at: driver.medical_card_expires_at || "",
    });

    const availForm = useForm({
        availability_status: driver.availability_status || "Available",
        reason: "",
        effective_until: "",
    });

    const companyForm = useForm({ company_id: "" });

    const assignForm = useForm({
        vehicle_id: "",
        assignment_type: "permanent",
        reason: "",
        update_payment: false,
        payment_method: "percentage_of_load",
        rate_amount: "",
        payment_frequency: "Weekly",
        effective_date: new Date().toISOString().slice(0, 10),
    });

    const paymentForm = useForm<{
        vehicle_type: string;
        payment_method: string;
        rate_amount: string;
        payment_frequency: string;
        effective_date: string;
        change_reason: string;
        pay_agreement: File | null;
    }>({
        vehicle_type: driver.current_vehicle?.vehicle_type || "",
        payment_method: driver.active_payment_setup?.payment_method || "percentage_of_load",
        rate_amount: "",
        payment_frequency: driver.active_payment_setup?.payment_frequency || "Weekly",
        effective_date: new Date().toISOString().slice(0, 10),
        change_reason: "",
        pay_agreement: null,
    });

    const uploadForm = useForm<{ document_type: string; file: File | null; expires_at: string }>({
        document_type: "",
        file: null,
        expires_at: "",
    });

    const reviewForm = useForm({ status: "Approved", expires_at: "", admin_notes: "" });
    const linkForm = useForm({ recipient_email: driver.email });

    const loadForm = useForm({
        vehicle_id: driver.current_vehicle_id ? String(driver.current_vehicle_id) : "",
        trailer_id: "",
        dispatcher_id: "",
        pickup_at: "",
        pickup_location: "",
        dropoff_at: "",
        dropoff_location: "",
        weight_lbs: "",
        net_miles: "",
        load_price: "",
        dry_run_amount: "0",
        status: "Completed",
        payment_status: "Unpaid",
        notes: "",
    });

    const expenseForm = useForm<{
        entry_type: string;
        category: string;
        expense_date: string;
        amount: string;
        who_paid: string;
        location_label: string;
        notes: string;
        receipt_image: File | null;
    }>({
        entry_type: "expense",
        category: "gas_fuel",
        expense_date: new Date().toISOString().slice(0, 10),
        amount: "",
        who_paid: "Driver",
        location_label: "",
        notes: "",
        receipt_image: null,
    });

    const invoiceForm = useForm({
        driver_id: driver.id,
        dispatcher_id: "",
        operating_arrangement: detectedArrangement,
        period_start_date: defaultPayPeriod.period_start_date,
        period_end_date: defaultPayPeriod.period_end_date,
        invoice_date: defaultPayPeriod.invoice_date,
        payment_due_date: defaultPayPeriod.payment_due_date,
        starting_odometer: "",
        ending_odometer: "",
        payment_method: "Direct Deposit",
        payment_status: "Unpaid",
        notes: "",
    });

    const portalForm = useForm({
        action: "create_or_update",
        username: driver.portal_account?.username || suggestedUsername || "",
        password: "",
    });

    const msgForm = useForm<{ subject: string; body: string; attachment: File | null }>({
        subject: "",
        body: "",
        attachment: null,
    });
    const statusForm = useForm({ action: "change_status", status: driver.status || "Active", reason: "" });

    const formatPhone = (raw: string): string => {
        const digits = raw.replace(/\D/g, "").slice(0, 10);
        if (digits.length <= 3) return digits;
        if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    };

    const selectedVehicleObj = availableVehicles.find((v) => String(v.id) === assignForm.data.vehicle_id);
    const docsByType = Object.fromEntries((driver.documents || []).map((d: any) => [d.document_type, d]));

    const tabs: { id: ProfileTab; label: string }[] = [
        { id: "overview", label: "Overview" },
        { id: "documents", label: "Documents" },
        { id: "vehicle", label: "Vehicle Assignment" },
        { id: "payments", label: "Payments & Rate History" },
        { id: "loads", label: `Loads & Expenses (${driver.loads?.length || 0})` },
        { id: "portal", label: "Portal Access & Inbox" },
        { id: "status", label: "Status & Audit History" },
    ];

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2 flex-wrap">
                            <span>Driver Profile — {driver.full_legal_name}</span>
                            <span className="text-xs bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full">
                                {driver.driver_uid}
                            </span>
                            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${pill(driver.status)}`}>
                                {driver.status}
                            </span>
                            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${pill(driver.availability_status || "Available")}`}>
                                {driver.availability_status || "Available"}
                            </span>
                            {driver.is_business_owner && (
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-dark-purple/10 text-dark-purple border border-dark-purple/20">
                                    Linked Owner
                                </span>
                            )}
                            {driver.is_owner_operator && (
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-dark-blue border border-blue-200">
                                    Owner-Operator (WFT)
                                </span>
                            )}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {driver.license_category} ({driver.license_class}) &bull; {driver.license_state} #{driver.license_number} &bull; Exp: {driver.license_expires_at}
                            {driver.company ? ` • Company: ${driver.company.legal_name}` : ""}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        <button
                            type="button"
                            onClick={() => {
                                setTab("payments");
                                setShowInvoiceModal(true);
                            }}
                            className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-sm transition"
                        >
                            + Generate Invoice
                        </button>
                        <Link
                            href={route("admin.drivers.index")}
                            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            &larr; All Drivers
                        </Link>
                    </div>
                </div>
            }
        >
            <Head title={`${driver.full_legal_name} - Driver Profile`} />

            <div className="max-w-7xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {generatedUploadLink && (
                    <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-dark-blue space-y-1.5">
                        <div className="font-bold">Secure Driver Upload Link Ready:</div>
                        <div className="flex flex-wrap items-center gap-2">
                            <code className="bg-white px-3 py-1.5 rounded-lg border border-blue-200 text-[11px] break-all">
                                {generatedUploadLink}
                            </code>
                            <button
                                type="button"
                                onClick={() => navigator.clipboard?.writeText(generatedUploadLink)}
                                className="px-3 py-1.5 rounded-lg bg-dark-blue text-white font-bold text-[11px]"
                            >
                                Copy Link
                            </button>
                        </div>
                    </div>
                )}

                {/* Unified Profile Tab Bar (Identical layout to Dispatcher Profile) */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-2 shadow-sm flex flex-wrap gap-1.5">
                    {tabs.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setTab(t.id)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                                tab === t.id
                                    ? "bg-dark-blue text-white shadow-sm border-b-2 border-vivid-red"
                                    : "text-slate-600 hover:bg-slate-100"
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* TAB 1: OVERVIEW & EDIT PROFILE */}
                {tab === "overview" && (
                    <div className="space-y-6">
                        {!driver.company && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    companyForm.patch(route("admin.drivers.link-company", driver.id));
                                }}
                                className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                            >
                                <div className="font-bold text-amber-900">
                                    Driver not linked to a company yet — link to any registered carrier without losing earnings history:
                                </div>
                                <div className="flex items-center gap-2">
                                    <select required value={companyForm.data.company_id} onChange={(e) => companyForm.setData("company_id", e.target.value)} className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800">
                                        <option value="">Select Company...</option>
                                        {companies.map((c) => <option key={c.id} value={c.id}>{c.legal_name} ({c.company_uid})</option>)}
                                    </select>
                                    <button type="submit" disabled={companyForm.processing} className="h-9 px-4 rounded-xl bg-dark-blue text-white font-bold">Link</button>
                                </div>
                            </form>
                        )}

                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                            <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-bold text-white">Personal Information &amp; Emergency Contact</h3>
                                    <p className="text-[11px] text-white/75">Permanent Driver ID: {driver.driver_uid}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setEditingProfile((v) => !v)}
                                    className="px-4 py-1.5 rounded-xl bg-vivid-red hover:bg-red-600 text-white text-xs font-bold transition"
                                >
                                    {editingProfile ? "Cancel Edit" : "Edit Profile"}
                                </button>
                            </div>

                            {editingProfile ? (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        editForm.patch(route("admin.drivers.update", driver.id), {
                                            onSuccess: () => setEditingProfile(false),
                                        });
                                    }}
                                    className="p-6 space-y-5 text-xs"
                                >
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div><label className={LABEL_BASE}>Full Legal Name *</label><input required value={editForm.data.full_legal_name} onChange={(e) => editForm.setData("full_legal_name", e.target.value)} className={INPUT_BASE} /></div>
                                        <div><label className={LABEL_BASE}>Date of Birth *</label><input required type="date" value={editForm.data.date_of_birth} onChange={(e) => editForm.setData("date_of_birth", e.target.value)} className={INPUT_BASE} /></div>
                                        <div><label className={LABEL_BASE}>Date of Hire</label><input type="date" value={editForm.data.hire_date} onChange={(e) => editForm.setData("hire_date", e.target.value)} className={INPUT_BASE} /></div>
                                        <div>
                                            <label className={LABEL_BASE}>Phone *</label>
                                            <input required value={editForm.data.phone} onChange={(e) => editForm.setData("phone", formatPhone(e.target.value))} placeholder="(555) 123-4567" className={INPUT_BASE} />
                                            {editForm.errors.phone && <p className="text-vivid-red font-bold mt-1">{editForm.errors.phone}</p>}
                                        </div>
                                        <div><label className={LABEL_BASE}>Email *</label><input required type="email" value={editForm.data.email} onChange={(e) => editForm.setData("email", e.target.value)} className={INPUT_BASE} /></div>
                                        <div><label className={LABEL_BASE}>Address *</label><input required value={editForm.data.address} onChange={(e) => editForm.setData("address", e.target.value)} className={INPUT_BASE} /></div>
                                        <div><label className={LABEL_BASE}>License # *</label><input required value={editForm.data.license_number} onChange={(e) => editForm.setData("license_number", e.target.value)} className={INPUT_BASE} /></div>
                                        <div><label className={LABEL_BASE}>License State *</label><input required value={editForm.data.license_state} onChange={(e) => editForm.setData("license_state", e.target.value)} className={INPUT_BASE} /></div>
                                        <div><label className={LABEL_BASE}>License Expiration *</label><input required type="date" value={editForm.data.license_expires_at} onChange={(e) => editForm.setData("license_expires_at", e.target.value)} className={INPUT_BASE} /></div>
                                    </div>

                                    <div className="pt-4 border-t border-slate-200">
                                        <div className="text-xs font-extrabold uppercase text-dark-blue mb-3">Emergency Contact</div>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div><label className={LABEL_BASE}>Emergency Contact Name</label><input value={editForm.data.emergency_contact_name} onChange={(e) => editForm.setData("emergency_contact_name", e.target.value)} placeholder="e.g. Jane Doe" className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Relationship</label><input value={editForm.data.emergency_contact_relationship} onChange={(e) => editForm.setData("emergency_contact_relationship", e.target.value)} placeholder="e.g. Spouse, Sibling" className={INPUT_BASE} /></div>
                                            <div>
                                                <label className={LABEL_BASE}>Emergency Phone (10 digits)</label>
                                                <input value={editForm.data.emergency_contact_phone} onChange={(e) => editForm.setData("emergency_contact_phone", formatPhone(e.target.value))} placeholder="(555) 987-6543" className={INPUT_BASE} />
                                                {editForm.errors.emergency_contact_phone && <p className="text-vivid-red font-bold mt-1">{editForm.errors.emergency_contact_phone}</p>}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex justify-end gap-2">
                                        <button type="button" onClick={() => setEditingProfile(false)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Cancel</button>
                                        <button type="submit" disabled={editForm.processing} className="px-6 py-2 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold border-b-2 border-vivid-red">Save Changes</button>
                                    </div>
                                </form>
                            ) : (
                                <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
                                    <div className="space-y-2 text-slate-700">
                                        <div className="text-[11px] font-extrabold uppercase text-dark-blue">Personal Details</div>
                                        <div><span className="text-slate-400">Name:</span> <strong>{driver.full_legal_name}</strong></div>
                                        <div><span className="text-slate-400">Driver ID:</span> <strong className="text-dark-blue">{driver.driver_uid}</strong></div>
                                        <div><span className="text-slate-400">DOB:</span> {driver.date_of_birth}</div>
                                        <div><span className="text-slate-400">Date of Hire:</span> {driver.hire_date || "—"}</div>
                                        <div><span className="text-slate-400">Phone:</span> {driver.phone}</div>
                                        <div><span className="text-slate-400">Email:</span> {driver.email}</div>
                                        <div><span className="text-slate-400">Address:</span> {driver.address}</div>
                                    </div>

                                    <div className="space-y-2 text-slate-700">
                                        <div className="text-[11px] font-extrabold uppercase text-dark-blue">Emergency Contact</div>
                                        <div><span className="text-slate-400">Name:</span> <strong>{driver.emergency_contact_name || "Not added yet"}</strong></div>
                                        <div><span className="text-slate-400">Relationship:</span> {driver.emergency_contact_relationship || "—"}</div>
                                        <div><span className="text-slate-400">Phone:</span> {driver.emergency_contact_phone || "—"}</div>
                                        <div className="pt-2 text-[11px] font-extrabold uppercase text-dark-blue">License &amp; Compliance</div>
                                        <div><span className="text-slate-400">License:</span> {driver.license_category} ({driver.license_class}) — {driver.license_state} #{driver.license_number}</div>
                                        <div><span className="text-slate-400">License Exp:</span> {driver.license_expires_at}</div>
                                        <div><span className="text-slate-400">Medical Card Exp:</span> {driver.medical_card_expires_at || "—"}</div>
                                    </div>

                                    {/* Availability Switcher */}
                                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                                        <div className="text-[11px] font-extrabold uppercase text-dark-blue">Driver Availability</div>
                                        <p className="text-[11px] text-slate-500">
                                            Drivers marked Off Duty, On Leave, or Unavailable are blocked from overlapping vehicle/load assignments.
                                        </p>
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                availForm.patch(route("admin.drivers.availability", driver.id), {
                                                    onSuccess: () => availForm.reset("reason", "effective_until"),
                                                });
                                            }}
                                            className="space-y-2.5"
                                        >
                                            <select value={availForm.data.availability_status} onChange={(e) => availForm.setData("availability_status", e.target.value)} className={INPUT_BASE}>
                                                {availabilityStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                            <input placeholder="Reason / note (optional)" value={availForm.data.reason} onChange={(e) => availForm.setData("reason", e.target.value)} className={INPUT_BASE} />
                                            <button type="submit" disabled={availForm.processing} className="w-full h-9 rounded-xl bg-dark-blue text-white font-bold text-xs">
                                                Update Availability
                                            </button>
                                        </form>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 2: DOCUMENTS */}
                {tab === "documents" && (
                    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4">
                            <h3 className="text-sm font-bold text-white">Driver Documents &amp; Expiration Tracking (Google Drive)</h3>
                        </div>
                        <div className="p-6 space-y-5 text-xs">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                            <th className="py-2 pr-3">Document</th>
                                            <th className="py-2 pr-3">File / Google Drive</th>
                                            <th className="py-2 pr-3">Expiration</th>
                                            <th className="py-2 pr-3">Status</th>
                                            <th className="py-2 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {Object.entries(documentTypes).map(([key, label]) => {
                                            const doc = docsByType[key];
                                            return (
                                                <tr key={key}>
                                                    <td className="py-3 pr-3 font-bold text-slate-900">{label}</td>
                                                    <td className="py-3 pr-3">
                                                        {doc?.google_drive_url ? (
                                                            <a href={doc.google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue font-semibold underline">
                                                                {doc.file_name || "View / Download"}
                                                            </a>
                                                        ) : <span className="text-slate-400">Not uploaded</span>}
                                                    </td>
                                                    <td className="py-3 pr-3 text-slate-600">{doc?.expires_at || "—"}</td>
                                                    <td className="py-3 pr-3">
                                                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${pill(doc?.status || "Missing")}`}>
                                                            {doc?.status || "Missing"}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 text-right space-x-2">
                                                        <button type="button" onClick={() => { setUploadType(key); uploadForm.setData({ document_type: key, file: null, expires_at: doc?.expires_at || "" }); }} className="px-3 py-1 rounded-lg border border-dark-blue text-dark-blue font-bold">Upload</button>
                                                        {doc && (
                                                            <button type="button" onClick={() => { setReviewDoc(doc); reviewForm.setData({ status: doc.status, expires_at: doc.expires_at || "", admin_notes: doc.admin_notes || "" }); }} className="px-3 py-1 rounded-lg bg-dark-purple text-white font-bold">Review</button>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {uploadType && (
                                <form onSubmit={(e) => { e.preventDefault(); uploadForm.post(route("admin.drivers.documents.upload", driver.id), { forceFormData: true, onSuccess: () => { uploadForm.reset(); setUploadType(null); } }); }} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap gap-3 items-center">
                                    <input type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => uploadForm.setData("file", e.target.files?.[0] || null)} className="text-xs text-slate-700" />
                                    <input type="date" value={uploadForm.data.expires_at} onChange={(e) => uploadForm.setData("expires_at", e.target.value)} className="h-10 rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                                    <button type="submit" disabled={uploadForm.processing} className="h-10 px-5 rounded-xl bg-vivid-red text-white font-bold">Save to Drive</button>
                                    <button type="button" onClick={() => setUploadType(null)} className="text-slate-500 font-bold">Cancel</button>
                                </form>
                            )}

                            {reviewDoc && (
                                <form onSubmit={(e) => { e.preventDefault(); reviewForm.patch(route("admin.drivers.documents.review", [driver.id, reviewDoc.id]), { onSuccess: () => setReviewDoc(null) }); }} className="p-4 rounded-2xl bg-purple/5 border border-purple/20 flex flex-wrap gap-3 items-center">
                                    <select value={reviewForm.data.status} onChange={(e) => reviewForm.setData("status", e.target.value)} className="h-10 rounded-xl border border-slate-300 px-3 text-xs text-slate-800">
                                        {documentStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                    <input placeholder="Admin notes..." value={reviewForm.data.admin_notes} onChange={(e) => reviewForm.setData("admin_notes", e.target.value)} className="h-10 flex-1 rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                                    <button type="submit" disabled={reviewForm.processing} className="h-10 px-5 rounded-xl bg-dark-purple text-white font-bold">Save Review</button>
                                    <button type="button" onClick={() => setReviewDoc(null)} className="text-slate-500 font-bold">Cancel</button>
                                </form>
                            )}

                            <form onSubmit={(e) => { e.preventDefault(); linkForm.post(route("admin.drivers.upload-link", driver.id)); }} className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3 items-end">
                                <div className="flex-1 w-full">
                                    <label className={LABEL_BASE}>Resend Secure Document Upload Link to Driver</label>
                                    <input type="email" required value={linkForm.data.recipient_email} onChange={(e) => linkForm.setData("recipient_email", e.target.value)} className={INPUT_BASE} />
                                </div>
                                <button type="submit" disabled={linkForm.processing} className="h-10 px-5 rounded-xl bg-dark-blue text-white font-bold whitespace-nowrap">Send Upload Link</button>
                            </form>
                        </div>
                    </div>
                )}

                {/* TAB 3: VEHICLE ASSIGNMENT */}
                {tab === "vehicle" && (
                    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-bold text-white">Vehicle Assignment &amp; History</h3>
                                <p className="text-[11px] text-white/75">Driver earnings remain permanently under this Driver ID even when vehicles or companies change.</p>
                            </div>
                            <div className="text-xs font-bold text-white bg-white/15 px-3 py-1 rounded-xl">
                                Current: {driver.current_vehicle ? `${driver.current_vehicle.unit_number || driver.current_vehicle.vehicle_uid} (${driver.current_vehicle.vehicle_type})` : "Unassigned"}
                            </div>
                        </div>
                        <div className="p-6 space-y-5 text-xs">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    assignForm.post(route("admin.drivers.assign-vehicle", driver.id), {
                                        onSuccess: () => assignForm.reset("vehicle_id", "reason"),
                                    });
                                }}
                                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className={LABEL_BASE}>Select Vehicle *</label>
                                        <select required value={assignForm.data.vehicle_id} onChange={(e) => assignForm.setData("vehicle_id", e.target.value)} className={INPUT_BASE}>
                                            <option value="">Choose vehicle...</option>
                                            {availableVehicles.map((v) => (
                                                <option key={v.id} value={v.id}>
                                                    {v.unit_number || v.vehicle_uid} — {v.vehicle_type} ({v.year} {v.make}) {v.qualification.qualified ? "✓" : "✗ Unqualified"}
                                                </option>
                                            ))}
                                        </select>
                                        {assignForm.errors.vehicle_id && <p className="text-vivid-red font-bold mt-1">{assignForm.errors.vehicle_id}</p>}
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>Assignment Type *</label>
                                        <select value={assignForm.data.assignment_type} onChange={(e) => assignForm.setData("assignment_type", e.target.value)} className={INPUT_BASE}>
                                            <option value="permanent">Permanent</option>
                                            <option value="temporary">Temporary</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>Reason *</label>
                                        <input required placeholder="e.g. New route / truck repair" value={assignForm.data.reason} onChange={(e) => assignForm.setData("reason", e.target.value)} className={INPUT_BASE} />
                                    </div>
                                </div>

                                {selectedVehicleObj && !selectedVehicleObj.qualification.qualified && (
                                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-vivid-red font-bold">
                                        Blocked: {selectedVehicleObj.qualification.errors.join(" ")}
                                    </div>
                                )}

                                <div className="flex flex-wrap justify-between items-center gap-2">
                                    {driver.current_vehicle && (
                                        <button
                                            type="button"
                                            onClick={() => router.post(route("admin.drivers.unassign-vehicle", driver.id), { reason: "Unassigned by Admin" })}
                                            className="px-4 py-2 rounded-xl border border-rose-200 text-vivid-red font-bold hover:bg-rose-50"
                                        >
                                            Unassign Current Vehicle
                                        </button>
                                    )}
                                    <button
                                        type="submit"
                                        disabled={assignForm.processing || Boolean(selectedVehicleObj && !selectedVehicleObj.qualification.qualified)}
                                        className="px-6 py-2 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold ml-auto"
                                    >
                                        Assign / Change Vehicle
                                    </button>
                                </div>
                            </form>

                            {driver.assignments?.length > 0 && (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                                <th className="py-2 pr-3">Vehicle</th>
                                                <th className="py-2 pr-3">Type</th>
                                                <th className="py-2 pr-3">Start Date</th>
                                                <th className="py-2 pr-3">End Date</th>
                                                <th className="py-2">Reason</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-slate-900">
                                            {driver.assignments.map((a: any) => (
                                                <tr key={a.id}>
                                                    <td className="py-2.5 pr-3 font-bold">{a.vehicle ? `${a.vehicle.unit_number || a.vehicle.vehicle_uid} (${a.vehicle.vehicle_type})` : "—"}</td>
                                                    <td className="py-2.5 pr-3 capitalize">{a.assignment_type}</td>
                                                    <td className="py-2.5 pr-3">{new Date(a.assigned_at).toLocaleDateString()}</td>
                                                    <td className="py-2.5 pr-3">{a.unassigned_at ? new Date(a.unassigned_at).toLocaleDateString() : <span className="text-emerald-600 font-bold">Present</span>}</td>
                                                    <td className="py-2.5 text-slate-600">{a.reason || "—"}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 4: PAYMENT AGREEMENT, RATE HISTORY & EARNINGS/INVOICES */}
                {tab === "payments" && (
                    <div className="space-y-6">
                        {/* Payment Agreement Update Form */}
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                            <div className="bg-dark-blue px-6 py-4">
                                <h3 className="text-sm font-bold text-white">Payment Agreement &amp; Rate History</h3>
                                <p className="text-[11px] text-white/75">
                                    Driver earnings are ALWAYS calculated from Gross Load Income before fuel or expenses. Updating rates never alters completed invoices.
                                </p>
                            </div>

                            <div className="p-6 space-y-6 text-xs">
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        paymentForm.post(route("admin.drivers.payment.store", driver.id), {
                                            forceFormData: true,
                                            onSuccess: () => paymentForm.reset("rate_amount", "change_reason", "pay_agreement"),
                                        });
                                    }}
                                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
                                >
                                    <div>
                                        <label className={LABEL_BASE}>Payment Type *</label>
                                        <select value={paymentForm.data.payment_method} onChange={(e) => paymentForm.setData("payment_method", e.target.value)} className={INPUT_BASE}>
                                            {Object.entries(paymentMethods).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>New Rate / Amount *</label>
                                        <input required type="number" step="0.01" placeholder="e.g. 30 or 1200" value={paymentForm.data.rate_amount} onChange={(e) => paymentForm.setData("rate_amount", e.target.value)} className={INPUT_BASE} />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>Frequency *</label>
                                        <select value={paymentForm.data.payment_frequency} onChange={(e) => paymentForm.setData("payment_frequency", e.target.value)} className={INPUT_BASE}>
                                            <option value="Weekly">Weekly</option>
                                            <option value="Bi-Weekly">Bi-Weekly</option>
                                            <option value="Monthly">Monthly</option>
                                            <option value="Per Load">Per Load</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>Effective Date *</label>
                                        <input required type="date" value={paymentForm.data.effective_date} onChange={(e) => paymentForm.setData("effective_date", e.target.value)} className={INPUT_BASE} />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>Reason for Rate Change *</label>
                                        <input required placeholder="e.g. Annual performance raise" value={paymentForm.data.change_reason} onChange={(e) => paymentForm.setData("change_reason", e.target.value)} className={INPUT_BASE} />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>Signed Agreement (Google Drive)</label>
                                        <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" onChange={(e) => paymentForm.setData("pay_agreement", e.target.files?.[0] || null)} className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px] text-slate-700" />
                                    </div>
                                    <div className="sm:col-span-3 flex justify-end">
                                        <button type="submit" disabled={paymentForm.processing} className="px-6 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold border-b-2 border-vivid-red">
                                            Update Agreement &amp; Log Rate History
                                        </button>
                                    </div>
                                </form>

                                {/* Payment Rate History Visual Cards (Previous -> New + Delta Badge!) */}
                                <div className="space-y-3">
                                    <div className="text-[11px] font-extrabold uppercase text-dark-blue">
                                        Payment Rate History ({driver.payment_setups?.length || 0} Records)
                                    </div>
                                    {driver.payment_setups?.map((p: any) => {
                                        const isPct = p.payment_method === "percentage_of_load";
                                        const unit = isPct ? "%" : "$";
                                        const delta = p.previous_rate !== null ? Number(p.rate_amount) - Number(p.previous_rate) : null;
                                        return (
                                            <div key={p.id} className="p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                                                <div className="flex items-center gap-3 flex-wrap">
                                                    {p.previous_rate !== null && (
                                                        <>
                                                            <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 font-black">
                                                                {isPct ? `${p.previous_rate}%` : `$${p.previous_rate}`}
                                                                <span className="block text-[9px] font-semibold">Previous</span>
                                                            </div>
                                                            <span className="font-black text-slate-400">&rarr;</span>
                                                        </>
                                                    )}
                                                    <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-black">
                                                        {isPct ? `${p.rate_amount}%` : `$${p.rate_amount}`}
                                                        <span className="block text-[9px] font-semibold">{p.is_active ? "Active Rate" : "Historical"}</span>
                                                    </div>
                                                    {delta !== null && delta !== 0 && (
                                                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-black ${delta > 0 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-vivid-red"}`}>
                                                            {delta > 0 ? `+${delta.toFixed(2)}${unit} Increase` : `${delta.toFixed(2)}${unit} Decrease`}
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="text-right space-y-0.5 text-slate-600">
                                                    <div><strong>{paymentMethods[p.payment_method] || p.payment_method}</strong> ({p.payment_frequency})</div>
                                                    <div>Effective: <strong>{p.effective_date || "First Load"}</strong>{p.effective_end_date ? ` – ${p.effective_end_date}` : ""}</div>
                                                    {p.change_reason && <div className="text-[11px] text-slate-500">Reason: {p.change_reason} {p.updated_by_user ? `• By: ${p.updated_by_user.name}` : ""}</div>}
                                                    {p.agreement_google_drive_url && (
                                                        <a href={p.agreement_google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue font-bold underline">Download Agreement</a>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Generate Dynamic 3-Arrangement Invoice Drawer + Payment & Earnings History */}
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                            <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-bold text-white">Payment &amp; Earnings Statements (Dynamic 3-Arrangement Invoices)</h3>
                                    <p className="text-[11px] text-white/75">Auto-detected arrangement: {invoiceArrangements[detectedArrangement]}</p>
                                </div>
                                <button type="button" onClick={() => setShowInvoiceModal((v) => !v)} className="px-4 py-1.5 rounded-xl bg-vivid-red text-white text-xs font-bold">
                                    {showInvoiceModal ? "Close Generator" : "+ Generate Statement / Invoice"}
                                </button>
                            </div>

                            <div className="p-6 space-y-5 text-xs">
                                {showInvoiceModal && (
                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            invoiceForm.post(route("admin.invoices.store"));
                                        }}
                                        className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4"
                                    >
                                        <div className="text-xs font-extrabold text-dark-blue">
                                            Generate Dynamic Weekly Settlement (Default Pay Week: Mon 00:01 AM – Sun 00:00 Midnight)
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                            <div className="sm:col-span-2">
                                                <label className={LABEL_BASE}>Operating Arrangement (Auto-Selected)</label>
                                                <select value={invoiceForm.data.operating_arrangement} onChange={(e) => invoiceForm.setData("operating_arrangement", e.target.value)} className={INPUT_BASE}>
                                                    {Object.entries(invoiceArrangements).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                                                </select>
                                            </div>
                                            <div>
                                                <label className={LABEL_BASE}>Dispatcher (Optional)</label>
                                                <select value={invoiceForm.data.dispatcher_id} onChange={(e) => invoiceForm.setData("dispatcher_id", e.target.value)} className={INPUT_BASE}>
                                                    <option value="">None / Auto</option>
                                                    {dispatchers.map((d) => <option key={d.id} value={d.id}>{d.full_legal_name}</option>)}
                                                </select>
                                            </div>
                                            <div>
                                                <label className={LABEL_BASE}>Payment Method</label>
                                                <select value={invoiceForm.data.payment_method} onChange={(e) => invoiceForm.setData("payment_method", e.target.value)} className={INPUT_BASE}>
                                                    <option value="Direct Deposit">Direct Deposit</option>
                                                    <option value="Zelle">Zelle</option>
                                                    <option value="Check">Check</option>
                                                    <option value="Cash">Cash</option>
                                                </select>
                                            </div>
                                            <div><label className={LABEL_BASE}>Period Start (Mon 00:01 AM) *</label><input required type="date" value={invoiceForm.data.period_start_date} onChange={(e) => invoiceForm.setData("period_start_date", e.target.value)} className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Period End (Sun 00:00 Midnight) *</label><input required type="date" value={invoiceForm.data.period_end_date} onChange={(e) => invoiceForm.setData("period_end_date", e.target.value)} className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Invoice Date *</label><input required type="date" value={invoiceForm.data.invoice_date} onChange={(e) => invoiceForm.setData("invoice_date", e.target.value)} className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Payment Due Date *</label><input required type="date" value={invoiceForm.data.payment_due_date} onChange={(e) => invoiceForm.setData("payment_due_date", e.target.value)} className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Starting Odometer</label><input type="number" value={invoiceForm.data.starting_odometer} onChange={(e) => invoiceForm.setData("starting_odometer", e.target.value)} placeholder="100000" className={INPUT_BASE} /></div>
                                            <div><label className={LABEL_BASE}>Ending Odometer</label><input type="number" value={invoiceForm.data.ending_odometer} onChange={(e) => invoiceForm.setData("ending_odometer", e.target.value)} placeholder="100500" className={INPUT_BASE} /></div>
                                        </div>
                                        <div className="flex justify-end">
                                            <button type="submit" disabled={invoiceForm.processing} className="px-6 py-2.5 rounded-xl bg-vivid-red text-white font-bold">
                                                {invoiceForm.processing ? "Calculating..." : "Generate Invoice Statement"}
                                            </button>
                                        </div>
                                    </form>
                                )}

                                {driver.invoices?.length === 0 ? (
                                    <p className="text-slate-400 py-6 text-center">No invoices or statements generated yet for this driver.</p>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead>
                                                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                                    <th className="py-2 pr-3">Invoice #</th>
                                                    <th className="py-2 pr-3">Pay Period</th>
                                                    <th className="py-2 pr-3">Gross Income</th>
                                                    <th className="py-2 pr-3">Driver Gross Pay</th>
                                                    <th className="py-2 pr-3">Deductions</th>
                                                    <th className="py-2 pr-3">Final Settlement</th>
                                                    <th className="py-2 pr-3">Status</th>
                                                    <th className="py-2 text-right">Statement</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {driver.invoices.map((inv: any) => (
                                                    <tr key={inv.id}>
                                                        <td className="py-3 pr-3 font-extrabold text-dark-blue">{inv.invoice_number}</td>
                                                        <td className="py-3 pr-3">{inv.period_start_date} – {inv.period_end_date}</td>
                                                        <td className="py-3 pr-3 font-bold">${inv.gross_income}</td>
                                                        <td className="py-3 pr-3 text-emerald-700 font-bold">${inv.driver_earnings}</td>
                                                        <td className="py-3 pr-3 text-vivid-red">${inv.total_deductions}</td>
                                                        <td className="py-3 pr-3 font-black text-slate-900">${inv.final_driver_settlement}</td>
                                                        <td className="py-3 pr-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(inv.payment_status)}`}>{inv.payment_status}</span></td>
                                                        <td className="py-3 text-right">
                                                            <Link href={route("admin.invoices.show", inv.id)} className="px-3 py-1 rounded-lg bg-dark-blue text-white font-bold">
                                                                View / PDF
                                                            </Link>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 5: LOADS & EXPENSES */}
                {tab === "loads" && (
                    <div className="space-y-6 text-xs">
                        {/* Add Load Form (with overlap prevention) */}
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                            <div className="bg-dark-blue px-6 py-4">
                                <h3 className="text-sm font-bold text-white">Driver Loads &amp; Trips (Overlap Protected)</h3>
                            </div>
                            <div className="p-6 space-y-5">
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        loadForm.post(route("admin.drivers.loads.store", driver.id), {
                                            onSuccess: () => loadForm.reset("pickup_location", "dropoff_location", "load_price", "net_miles", "weight_lbs", "notes"),
                                        });
                                    }}
                                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                                >
                                    <div><label className={LABEL_BASE}>Pickup Date/Time *</label><input required type="datetime-local" value={loadForm.data.pickup_at} onChange={(e) => loadForm.setData("pickup_at", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Pickup Location *</label><input required placeholder="Chicago, IL" value={loadForm.data.pickup_location} onChange={(e) => loadForm.setData("pickup_location", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Drop-off Date/Time *</label><input required type="datetime-local" value={loadForm.data.dropoff_at} onChange={(e) => loadForm.setData("dropoff_at", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Drop-off Location *</label><input required placeholder="Detroit, MI" value={loadForm.data.dropoff_location} onChange={(e) => loadForm.setData("dropoff_location", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Gross Load Price ($) *</label><input required type="number" step="0.01" placeholder="1250.00" value={loadForm.data.load_price} onChange={(e) => loadForm.setData("load_price", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Net Miles</label><input type="number" step="0.01" placeholder="280" value={loadForm.data.net_miles} onChange={(e) => loadForm.setData("net_miles", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Weight (Lbs)</label><input type="number" placeholder="26000" value={loadForm.data.weight_lbs} onChange={(e) => loadForm.setData("weight_lbs", e.target.value)} className={INPUT_BASE} /></div>
                                    <div>
                                        <label className={LABEL_BASE}>Load Status *</label>
                                        <select value={loadForm.data.status} onChange={(e) => loadForm.setData("status", e.target.value)} className={INPUT_BASE}>
                                            {loadStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                                        </select>
                                    </div>
                                    {loadForm.errors.pickup_at && <div className="sm:col-span-4 text-vivid-red font-bold">{loadForm.errors.pickup_at}</div>}
                                    <div className="sm:col-span-4 flex justify-end">
                                        <button type="submit" disabled={loadForm.processing} className="px-6 py-2 rounded-xl bg-dark-blue text-white font-bold">+ Record Load</button>
                                    </div>
                                </form>

                                {driver.loads?.length > 0 && (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead>
                                                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                                    <th className="py-2 pr-3">Load ID</th>
                                                    <th className="py-2 pr-3">Route</th>
                                                    <th className="py-2 pr-3">Truck</th>
                                                    <th className="py-2 pr-3">Gross Price</th>
                                                    <th className="py-2 pr-3">Status</th>
                                                    <th className="py-2 text-right">Update Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {driver.loads.map((l: any) => (
                                                    <tr key={l.id}>
                                                        <td className="py-2.5 pr-3 font-extrabold text-dark-blue">{l.load_uid}</td>
                                                        <td className="py-2.5 pr-3">{l.pickup_location} &rarr; {l.dropoff_location}</td>
                                                        <td className="py-2.5 pr-3">{l.vehicle?.vehicle_uid || "—"}</td>
                                                        <td className="py-2.5 pr-3 font-bold">${l.load_price}</td>
                                                        <td className="py-2.5 pr-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(l.status)}`}>{l.status}</span></td>
                                                        <td className="py-2.5 text-right">
                                                            <select
                                                                value={l.status}
                                                                onChange={(e) => router.patch(route("admin.loads.status", l.id), { status: e.target.value })}
                                                                className="h-8 rounded-lg border border-slate-300 text-[11px] px-2"
                                                            >
                                                                {loadStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                                                            </select>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Expenses / Credits / Deductions (including Driver GPS-tagged Receipts!) */}
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                            <div className="bg-dark-blue px-6 py-4">
                                <h3 className="text-sm font-bold text-white">Expenses, Reimbursements/Credits &amp; Deductions</h3>
                            </div>
                            <div className="p-6 space-y-5">
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        expenseForm.post(route("admin.drivers.expenses.store", driver.id), {
                                            forceFormData: true,
                                            onSuccess: () => expenseForm.reset("amount", "location_label", "notes", "receipt_image"),
                                        });
                                    }}
                                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                                >
                                    <div>
                                        <label className={LABEL_BASE}>Entry Type *</label>
                                        <select value={expenseForm.data.entry_type} onChange={(e) => expenseForm.setData("entry_type", e.target.value)} className={INPUT_BASE}>
                                            {Object.entries(expenseEntryTypes).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>Category *</label>
                                        <select value={expenseForm.data.category} onChange={(e) => expenseForm.setData("category", e.target.value)} className={INPUT_BASE}>
                                            {Object.entries(expenseCategories).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                                        </select>
                                    </div>
                                    <div><label className={LABEL_BASE}>Date *</label><input required type="date" value={expenseForm.data.expense_date} onChange={(e) => expenseForm.setData("expense_date", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Amount ($) *</label><input required type="number" step="0.01" value={expenseForm.data.amount} onChange={(e) => expenseForm.setData("amount", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Location / Description</label><input placeholder="Pilot Chicago, IL" value={expenseForm.data.location_label} onChange={(e) => expenseForm.setData("location_label", e.target.value)} className={INPUT_BASE} /></div>
                                    <div>
                                        <label className={LABEL_BASE}>Who Paid</label>
                                        <select value={expenseForm.data.who_paid} onChange={(e) => expenseForm.setData("who_paid", e.target.value)} className={INPUT_BASE}>
                                            <option value="Driver">Driver</option>
                                            <option value="Company">Company</option>
                                            <option value="WFT">WFT</option>
                                        </select>
                                    </div>
                                    <div><label className={LABEL_BASE}>Receipt (Drive)</label><input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => expenseForm.setData("receipt_image", e.target.files?.[0] || null)} className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px]" /></div>
                                    <button type="submit" disabled={expenseForm.processing} className="h-10 rounded-xl bg-vivid-red text-white font-bold">+ Save Entry</button>
                                </form>

                                {driver.expenses?.length > 0 && (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead>
                                                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                                    <th className="py-2 pr-3">Date</th>
                                                    <th className="py-2 pr-3">Type / Category</th>
                                                    <th className="py-2 pr-3">Amount</th>
                                                    <th className="py-2 pr-3">Location &amp; GPS</th>
                                                    <th className="py-2 pr-3">Receipt</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 text-slate-600">
                                                {driver.expenses.map((ex: any) => (
                                                    <tr key={ex.id}>
                                                        <td className="py-2.5 pr-3">{ex.expense_date}</td>
                                                        <td className="py-2.5 pr-3"><strong className="capitalize">{ex.entry_type}</strong> &bull; {expenseCategories[ex.category] || ex.category}</td>
                                                        <td className="py-2.5 pr-3 font-bold">${ex.amount} ({ex.who_paid})</td>
                                                        <td className="py-2.5 pr-3">
                                                            {ex.location_label || ex.pickup_destination || "—"}
                                                            {ex.gps_latitude && ex.gps_longitude && (
                                                                <span className="ml-1.5 text-[10px] font-bold text-emerald-700">GPS: {ex.gps_latitude}, {ex.gps_longitude}</span>
                                                            )}
                                                        </td>
                                                        <td className="py-2.5 pr-3">
                                                            {ex.receipt_google_drive_url ? (
                                                                <a href={ex.receipt_google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue underline font-bold">Drive Image</a>
                                                            ) : "—"}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 6: DRIVER PORTAL ACCESS, LOGIN ACTIVITY & INBOX */}
                {tab === "portal" && (
                    <div className="space-y-6 text-xs">
                        {isAdmin && (
                            <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                                <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-sm font-bold text-white">Driver Portal Access &amp; Login Security</h3>
                                        <p className="text-[11px] text-white/75">
                                            Dedicated Driver Account (completely separate from Admin accounts). Create username, send email invitation to driver, reset username/password, issue a temporary password (must be changed at first login), or suspend access.
                                        </p>
                                    </div>
                                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${driver.portal_account ? (driver.portal_account.is_suspended ? "bg-rose-500 text-white" : "bg-emerald-500 text-white") : "bg-amber-400 text-slate-900"}`}>
                                        {driver.portal_account
                                            ? driver.portal_account.is_suspended
                                                ? "Login Suspended"
                                                : `Active (@${driver.portal_account.username})`
                                            : "No Driver Login Yet"}
                                    </span>
                                </div>
                                <div className="p-6 space-y-5">
                                    {/* Dedicated Driver Portal URL strip */}
                                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                Dedicated Driver Portal Sign-In URL
                                            </div>
                                            <a href={driverLoginUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-dark-blue underline break-all">
                                                {driverLoginUrl}
                                            </a>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                navigator.clipboard?.writeText(driverLoginUrl);
                                                setCopiedLoginUrl(true);
                                                setTimeout(() => setCopiedLoginUrl(false), 2000);
                                            }}
                                            className="px-3.5 py-1.5 rounded-xl bg-dark-blue text-white font-bold text-[11px]"
                                        >
                                            {copiedLoginUrl ? "Copied!" : "Copy Login URL"}
                                        </button>
                                    </div>

                                    {/* Flashed Newly Generated / Reset Credentials Card */}
                                    {driverCredentials && (
                                        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-2.5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="font-extrabold text-emerald-900 flex items-center gap-2">
                                                    <span>Driver Portal Credentials Ready</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${driverCredentials.email_sent ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}`}>
                                                        {driverCredentials.email_sent
                                                            ? `Invitation Email Sent to ${driverCredentials.email}`
                                                            : "Email Not Delivered — Share Manually"}
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const text = [
                                                            `WFT Driver Portal Login: ${driverCredentials.login_url}`,
                                                            `Username: ${driverCredentials.username}`,
                                                            `Email: ${driverCredentials.email}`,
                                                            driverCredentials.password
                                                                ? `${driverCredentials.must_change_password ? "Temporary Password" : "Password"}: ${driverCredentials.password}`
                                                                : "",
                                                        ]
                                                            .filter(Boolean)
                                                            .join("\n");
                                                        navigator.clipboard?.writeText(text);
                                                        setCopiedCreds(true);
                                                        setTimeout(() => setCopiedCreds(false), 2000);
                                                    }}
                                                    className="px-3 py-1 rounded-lg bg-emerald-700 text-white font-bold text-[11px]"
                                                >
                                                    {copiedCreds ? "Copied!" : "Copy Credentials"}
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-emerald-950">
                                                <div className="bg-white/80 rounded-xl px-3 py-2 border border-emerald-200">
                                                    <div className="text-[10px] uppercase text-slate-400 font-bold">Username</div>
                                                    <div className="font-black text-dark-blue">{driverCredentials.username}</div>
                                                </div>
                                                <div className="bg-white/80 rounded-xl px-3 py-2 border border-emerald-200">
                                                    <div className="text-[10px] uppercase text-slate-400 font-bold">Driver Email</div>
                                                    <div className="font-bold">{driverCredentials.email}</div>
                                                </div>
                                                {driverCredentials.password && (
                                                    <div className="bg-white/80 rounded-xl px-3 py-2 border border-emerald-200">
                                                        <div className="text-[10px] uppercase text-slate-400 font-bold">
                                                            {driverCredentials.must_change_password ? "Temporary Password (1st Login Change)" : "Password"}
                                                        </div>
                                                        <div className="font-black font-mono text-vivid-red">{driverCredentials.password}</div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {(pageErrors.username || pageErrors.password) && (
                                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-vivid-red font-bold">
                                            {pageErrors.username || pageErrors.password}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div>
                                            <label className={LABEL_BASE}>Driver Username (Auto: First + Last Initial)</label>
                                            <input
                                                value={portalForm.data.username}
                                                onChange={(e) => portalForm.setData("username", e.target.value)}
                                                placeholder={suggestedUsername || "johnd"}
                                                className={INPUT_BASE}
                                            />
                                            <div className="text-[10px] text-slate-400 mt-1">
                                                Auto-filled as <strong>{suggestedUsername || "first+initial"}</strong> (editable by Admin or Driver). Invites go to <strong>{driver.email}</strong>.
                                            </div>
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>Password / Temp Numeric Code</label>
                                            <input
                                                type="text"
                                                value={portalForm.data.password}
                                                onChange={(e) => portalForm.setData("password", e.target.value)}
                                                placeholder="Leave blank for auto 8-digit numbers-only temp code"
                                                className={INPUT_BASE}
                                            />
                                            <div className="text-[10px] text-slate-400 mt-1">
                                                Temporary passwords are <strong>numbers only</strong> (auto 8-digit code or 6+ digits).
                                            </div>
                                        </div>
                                        <div className="space-y-1 text-slate-600 pt-1">
                                            <div>
                                                <span className="text-slate-400">Last Login:</span>{" "}
                                                <strong>{driver.portal_account?.last_login_at ? new Date(driver.portal_account.last_login_at).toLocaleString() : "Never"}</strong>
                                            </div>
                                            <div>
                                                <span className="text-slate-400">Last Invite Sent:</span>{" "}
                                                <strong>{driver.portal_account?.invitation_sent_at ? new Date(driver.portal_account.invitation_sent_at).toLocaleString() : "Not sent yet"}</strong>
                                            </div>
                                            {driver.portal_account?.must_change_password && (
                                                <span className="inline-block px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                                                    Must change password on next login
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap gap-2.5">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.post(route("admin.drivers.portal-account", driver.id), {
                                                    action: "create_or_update",
                                                    username: portalForm.data.username,
                                                    password: portalForm.data.password,
                                                })
                                            }
                                            className="px-4 py-2 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold transition"
                                        >
                                            {driver.portal_account ? "Reset Username / Password & Email" : "Create Username & Send Invitation"}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.post(route("admin.drivers.portal-account", driver.id), {
                                                    action: "temp_password",
                                                    username: portalForm.data.username,
                                                    password: portalForm.data.password,
                                                })
                                            }
                                            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition"
                                        >
                                            Issue Temporary Password (Force 1st-Login Change)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.post(route("admin.drivers.portal-account", driver.id), {
                                                    action: "resend_invite",
                                                    username: portalForm.data.username,
                                                })
                                            }
                                            className="px-4 py-2 rounded-xl border border-dark-blue text-dark-blue hover:bg-blue-50 font-bold transition"
                                        >
                                            Resend Invitation Email
                                        </button>
                                        {driver.portal_account && (
                                            driver.portal_account.is_suspended ? (
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(route("admin.drivers.portal-account", driver.id), { action: "reactivate" })}
                                                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition"
                                                >
                                                    Reactivate Driver Login
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(route("admin.drivers.portal-account", driver.id), { action: "suspend" })}
                                                    className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white font-bold transition"
                                                >
                                                    Deactivate / Suspend Login
                                                </button>
                                            )
                                        )}
                                    </div>

                                    {authLogs.length > 0 && (
                                        <div className="pt-4 border-t border-slate-100">
                                            <div className="text-[11px] font-extrabold uppercase text-dark-blue mb-2">Login Activity, Resets &amp; Suspension Log</div>
                                            <div className="space-y-1.5 max-h-48 overflow-y-auto">
                                                {authLogs.map((log: any) => (
                                                    <div key={log.id} className="flex justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
                                                        <div><strong className="uppercase text-dark-blue">{log.event_type.replace(/_/g, " ")}</strong> &bull; {log.notes || log.email_or_username}</div>
                                                        <div className="text-slate-400">{new Date(log.created_at).toLocaleString()} ({log.ip_address || "—"})</div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Driver Inbox / Messages */}
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                            <div className="bg-dark-blue px-6 py-4">
                                <h3 className="text-sm font-bold text-white">Driver Inbox Messages</h3>
                                <p className="text-[11px] text-white/75">Send messages and file attachments (stored in Google Drive) directly with this driver.</p>
                            </div>
                            <div className="p-6 space-y-4">
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        msgForm.post(route("admin.drivers.messages.store", driver.id), {
                                            forceFormData: true,
                                            onSuccess: () => msgForm.reset(),
                                        });
                                    }}
                                    className="space-y-2.5"
                                >
                                    <div className="flex flex-col sm:flex-row gap-2">
                                        <input placeholder="Subject (optional)" value={msgForm.data.subject} onChange={(e) => msgForm.setData("subject", e.target.value)} className="h-10 sm:w-48 rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                                        <input required={!msgForm.data.attachment} placeholder="Write a message to driver..." value={msgForm.data.body} onChange={(e) => msgForm.setData("body", e.target.value)} className="h-10 flex-1 rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                                        <label className="cursor-pointer h-10 px-3.5 rounded-xl border border-dark-blue/40 bg-slate-50 hover:bg-blue-50 text-dark-blue font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                                            </svg>
                                            <span>Attach File</span>
                                            <input
                                                type="file"
                                                accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt"
                                                className="hidden"
                                                onChange={(e) => msgForm.setData("attachment", e.target.files?.[0] || null)}
                                            />
                                        </label>
                                        <button type="submit" disabled={msgForm.processing} className="h-10 px-5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold whitespace-nowrap">
                                            {msgForm.processing ? "Sending..." : "Send Message"}
                                        </button>
                                    </div>
                                    {msgForm.data.attachment && (
                                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-dark-blue text-[11px] font-bold">
                                            <span>Selected file: {msgForm.data.attachment.name}</span>
                                            <button type="button" onClick={() => msgForm.setData("attachment", null)} className="text-vivid-red hover:underline ml-1">Remove</button>
                                        </div>
                                    )}
                                    {msgForm.errors.attachment && <p className="text-vivid-red font-bold">{msgForm.errors.attachment}</p>}
                                </form>

                                <div className="space-y-2 max-h-72 overflow-y-auto">
                                    {driver.messages?.length === 0 ? (
                                        <p className="text-slate-400 text-center py-4">No messages yet.</p>
                                    ) : driver.messages.map((m: any) => (
                                        <div key={m.id} className={`p-3 rounded-2xl border ${m.sender_role === "driver" ? "bg-blue-50/60 border-blue-200" : "bg-slate-50 border-slate-200"}`}>
                                            <div className="flex justify-between font-bold text-slate-800">
                                                <span>{m.sender_driver?.full_legal_name || m.sender?.name || m.sender_role} ({m.sender_role}) {m.subject ? `— ${m.subject}` : ""}</span>
                                                <span className="text-[10px] text-slate-400">{new Date(m.created_at).toLocaleString()}</span>
                                            </div>
                                            <p className="text-slate-700 mt-1">{m.body}</p>
                                            {m.attachment_google_drive_url && (
                                                <div className="mt-2">
                                                    <a
                                                        href={m.attachment_google_drive_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-dark-blue/30 text-dark-blue hover:bg-dark-blue hover:text-white text-[11px] font-bold transition"
                                                    >
                                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                                                        </svg>
                                                        <span>{m.attachment_file_name || "View Attachment"}</span>
                                                    </a>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 7: DRIVER STATUS, ARCHIVE/RESTORE & AUDIT HISTORY */}
                {tab === "status" && (
                    <div className="space-y-6 text-xs">
                        {isAdmin && (
                            <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                                <div className="bg-dark-blue px-6 py-4">
                                    <h3 className="text-sm font-bold text-white">Driver Status, Archive &amp; Delete</h3>
                                </div>
                                <div className="p-6 space-y-4">
                                    <form onSubmit={(e) => { e.preventDefault(); statusForm.patch(route("admin.drivers.status", driver.id)); }} className="flex flex-wrap gap-3 items-end">
                                        <div className="w-52">
                                            <label className={LABEL_BASE}>Change Profile Status</label>
                                            <select value={statusForm.data.status} onChange={(e) => statusForm.setData("status", e.target.value)} className={INPUT_BASE}>
                                                {profileStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>
                                        <div className="flex-1 min-w-[200px]">
                                            <label className={LABEL_BASE}>Reason</label>
                                            <input value={statusForm.data.reason} onChange={(e) => statusForm.setData("reason", e.target.value)} placeholder="Optional note..." className={INPUT_BASE} />
                                        </div>
                                        <button type="submit" className="h-10 px-5 rounded-xl bg-dark-blue text-white font-bold">Update Status</button>
                                    </form>

                                    <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-3">
                                        {driver.archived_at ? (
                                            <button type="button" onClick={() => router.patch(route("admin.drivers.status", driver.id), { action: "restore" })} className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold">
                                                Restore Archived Profile
                                            </button>
                                        ) : (
                                            <button type="button" onClick={() => router.patch(route("admin.drivers.status", driver.id), { action: "archive" })} className="px-5 py-2.5 rounded-xl bg-dark-purple text-white font-bold">
                                                Archive Profile (Retains All History)
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (confirm(`Delete driver profile ${driver.driver_uid}? Financial & audit history will remain preserved.`)) {
                                                    router.delete(route("admin.drivers.destroy", driver.id));
                                                }
                                            }}
                                            className="px-5 py-2.5 rounded-xl bg-vivid-red text-white font-bold"
                                        >
                                            Delete Profile
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                            <div className="bg-dark-blue px-6 py-4">
                                <h3 className="text-sm font-bold text-white">Audit History ({auditLogs.length})</h3>
                            </div>
                            <div className="p-6 overflow-x-auto">
                                {auditLogs.length === 0 ? (
                                    <p className="text-slate-400 text-center py-4">No audit events recorded yet.</p>
                                ) : (
                                    <table className="w-full text-left">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                                <th className="py-2 pr-3">Date &amp; Time</th>
                                                <th className="py-2 pr-3">Action</th>
                                                <th className="py-2 pr-3">Changed By</th>
                                                <th className="py-2">Details</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-slate-900">
                                            {auditLogs.map((a: any) => (
                                                <tr key={a.id}>
                                                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">{new Date(a.created_at).toLocaleString()}</td>
                                                    <td className="py-2.5 pr-3 font-bold text-dark-blue whitespace-nowrap">{a.action}</td>
                                                    <td className="py-2.5 pr-3 font-semibold">{a.performer?.name || "System"}</td>
                                                    <td className="py-2.5 text-slate-700">{a.details}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
