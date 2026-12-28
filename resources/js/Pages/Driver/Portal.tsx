import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";

interface Props {
    driver: any;
    account: {
        username: string;
        email: string;
        last_login_at?: string | null;
        must_change_password?: boolean;
    };
    notifications: any[];
    documentTypes: Record<string, string>;
    paymentMethods: Record<string, string>;
    expenseCategories: Record<string, string>;
    flashSuccess?: string | null;
}

type PortalSection =
    | "profile"
    | "documents"
    | "vehicle"
    | "loads"
    | "expenses"
    | "earnings"
    | "payments"
    | "notifications"
    | "inbox";

const INPUT_BASE =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15";

const LABEL_BASE =
    "block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1";

function pill(status: string) {
    const map: Record<string, string> = {
        Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Assigned: "bg-blue-50 text-dark-blue border-blue-200",
        "In Transit": "bg-blue-50 text-dark-blue border-blue-200",
        "Pending Review": "bg-amber-50 text-amber-800 border-amber-200",
        Pending: "bg-amber-50 text-amber-800 border-amber-200",
        Unpaid: "bg-amber-50 text-amber-800 border-amber-200",
        Missing: "bg-rose-50 text-vivid-red border-rose-200",
        Disputed: "bg-rose-50 text-vivid-red border-rose-200",
        Rejected: "bg-red-100 text-red-800 border-red-300",
        Cancelled: "bg-slate-200 text-slate-600 border-slate-300",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

function expiryState(expiresAt?: string | null): "expired" | "expiring" | null {
    if (!expiresAt) return null;
    const diffDays = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return "expired";
    if (diffDays <= 30) return "expiring";
    return null;
}

const QUICK_EXPENSE_CHIPS = [
    { key: "gas_fuel", label: "Gas / Fuel" },
    { key: "credit", label: "Credit" },
    { key: "load_payment", label: "Load Payment" },
    { key: "tolls", label: "Tolls" },
    { key: "repairs", label: "Repairs" },
    { key: "cash_advance", label: "Cash Advance" },
];

export default function DriverPortal({
    driver,
    account,
    notifications,
    documentTypes,
    paymentMethods,
    expenseCategories,
    flashSuccess,
}: Props) {
    const [section, setSection] = useState<PortalSection>("profile");
    const [gpsStatus, setGpsStatus] = useState<string>("");

    const credForm = useForm({
        username: account.username || "",
        password: "",
        password_confirmation: "",
    });

    const docForm = useForm<{ document_type: string; file: File | null; expires_at: string }>({
        document_type: "driver_license",
        file: null,
        expires_at: "",
    });

    const expForm = useForm<{
        category: string;
        expense_date: string;
        amount: string;
        pickup_destination: string;
        dropoff_destination: string;
        location_label: string;
        gps_latitude: string;
        gps_longitude: string;
        who_paid: string;
        notes: string;
        receipt_image: File | null;
    }>({
        category: "gas_fuel",
        expense_date: new Date().toISOString().slice(0, 10),
        amount: "",
        pickup_destination: "",
        dropoff_destination: "",
        location_label: "",
        gps_latitude: "",
        gps_longitude: "",
        who_paid: "Driver",
        notes: "",
        receipt_image: null,
    });

    const msgForm = useForm({ subject: "", body: "" });

    const captureGps = () => {
        if (!navigator.geolocation) {
            setGpsStatus("GPS is not supported by this browser.");
            return;
        }
        setGpsStatus("Locating via GPS...");
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                expForm.setData({
                    ...expForm.data,
                    gps_latitude: pos.coords.latitude.toFixed(6),
                    gps_longitude: pos.coords.longitude.toFixed(6),
                });
                setGpsStatus(`GPS Captured (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)})`);
            },
            (err) => {
                setGpsStatus(`GPS unavailable: ${err.message}`);
            },
            { enableHighAccuracy: true, timeout: 10000 },
        );
    };

    const unreadCount = notifications.filter((n) => !n.read_at).length;
    const docsByType = Object.fromEntries((driver.documents || []).map((d: any) => [d.document_type, d]));
    const expiringDocCount = Object.values(docsByType).filter((d: any) => expiryState(d?.expires_at) !== null).length;

    const totalGrossLoads = (driver.loads || [])
        .filter((l: any) => l.status === "Completed")
        .reduce((sum: number, l: any) => sum + Number(l.load_price || 0), 0);
    const totalSettledTakeHome = (driver.invoices || []).reduce(
        (sum: number, inv: any) => sum + Number(inv.final_driver_settlement || 0),
        0,
    );

    const navItems: { id: PortalSection; label: string; badge?: number }[] = [
        { id: "profile", label: "My Profile & Security" },
        { id: "documents", label: "My Documents", badge: expiringDocCount || undefined },
        { id: "vehicle", label: "My Assigned Vehicle" },
        { id: "loads", label: `My Loads (${driver.loads?.length || 0})` },
        { id: "expenses", label: "Log Expenses & GPS" },
        { id: "earnings", label: "My Earnings & Pay Rate" },
        { id: "payments", label: `My Payments (${driver.invoices?.length || 0})` },
        { id: "notifications", label: "Notifications", badge: unreadCount || undefined },
        { id: "inbox", label: `Inbox (${driver.messages?.length || 0})` },
    ];

    return (
        <div className="min-h-screen bg-slate-50 font-poppins flex flex-col">
            <Head title={`Driver Portal - ${driver.full_legal_name}`} />

            {/* Top WFT Red Banner */}
            <header className="bg-vivid-red text-white shadow-lg border-b border-red-600/40 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="p-1.5 bg-white rounded-xl shadow">
                        <img src="/storage/images/logo.webp" alt="Wright Finder Trans" className="h-8 w-auto object-contain" />
                    </div>
                    <div>
                        <div className="text-sm font-black tracking-wide uppercase">Wright Finder Trans — Driver Portal</div>
                        <div className="text-[11px] text-white/85">
                            Welcome, {driver.full_legal_name} ({driver.driver_uid}) &bull; @{account.username} &bull; Drive Safe. We&apos;re Here to Support You.
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2.5">
                    <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-bold">
                        {driver.availability_status || "Available"}
                    </span>
                    <Link
                        href={route("driver.logout")}
                        method="post"
                        as="button"
                        className="px-3.5 py-1.5 rounded-xl bg-black/25 hover:bg-black/40 text-xs font-bold border border-white/20"
                    >
                        Log Out
                    </Link>
                </div>
            </header>

            <div className="flex-1 flex flex-col lg:flex-row max-w-7xl w-full mx-auto p-4 sm:p-6 gap-6">
                {/* Left Driver Sidebar */}
                <aside className="w-full lg:w-64 shrink-0 bg-white border border-slate-200 rounded-3xl p-3 shadow-sm h-fit space-y-1">
                    {navItems.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setSection(item.id)}
                            className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-bold transition text-left ${
                                section === item.id
                                    ? "bg-vivid-red text-white shadow-md"
                                    : "text-slate-700 hover:bg-slate-100"
                            }`}
                        >
                            <span>{item.label}</span>
                            {item.badge ? (
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${section === item.id ? "bg-white text-vivid-red" : "bg-vivid-red text-white"}`}>
                                    {item.badge}
                                </span>
                            ) : null}
                        </button>
                    ))}
                </aside>

                {/* Main Driver Content */}
                <main className="flex-1 min-w-0 space-y-5">
                    {flashSuccess && (
                        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                            {flashSuccess}
                        </div>
                    )}

                    {/* 1. MY PROFILE & SECURITY */}
                    {section === "profile" && (
                        <div className="space-y-5 text-xs">
                            <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                                <div className="bg-dark-blue px-6 py-4 text-white flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h2 className="text-sm font-bold">My Driver Profile</h2>
                                        <p className="text-[11px] text-white/75">
                                            Permanent Driver ID: {driver.driver_uid} &bull; Dedicated Driver Login: @{account.username}
                                        </p>
                                    </div>
                                    <span className="px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold">
                                        {driver.status}
                                    </span>
                                </div>
                                <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5 text-slate-700">
                                    <div className="space-y-1.5">
                                        <div><span className="text-slate-400">Full Name:</span> <strong>{driver.full_legal_name}</strong></div>
                                        <div><span className="text-slate-400">Company:</span> <strong>{driver.company?.legal_name || "Wright Finder Trans LLC"}</strong></div>
                                        <div><span className="text-slate-400">Email:</span> {driver.email}</div>
                                        <div><span className="text-slate-400">Phone:</span> {driver.phone}</div>
                                        <div><span className="text-slate-400">Address:</span> {driver.address}</div>
                                    </div>
                                    <div className="space-y-1.5">
                                        <div><span className="text-slate-400">License:</span> <strong>{driver.license_category} ({driver.license_class}) #{driver.license_number}</strong></div>
                                        <div><span className="text-slate-400">License Expiration:</span> {driver.license_expires_at}</div>
                                        <div><span className="text-slate-400">Medical Card Expiration:</span> {driver.medical_card_expires_at || "—"}</div>
                                        <div><span className="text-slate-400">Emergency Contact:</span> {driver.emergency_contact_name || "—"} ({driver.emergency_contact_phone || "—"})</div>
                                        <div><span className="text-slate-400">Last Login:</span> {account.last_login_at ? new Date(account.last_login_at).toLocaleString() : "Just now"}</div>
                                    </div>
                                </div>
                            </div>

                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    credForm.post(route("driver.portal.credentials"), {
                                        onSuccess: () => credForm.reset("password", "password_confirmation"),
                                    });
                                }}
                                className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden"
                            >
                                <div className="bg-dark-blue px-6 py-4 text-white">
                                    <h3 className="text-sm font-bold">Reset My Username or Password</h3>
                                    <p className="text-[11px] text-white/75">Update your dedicated Driver Portal username or set a new password anytime.</p>
                                </div>
                                <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                                    <div>
                                        <label className={LABEL_BASE}>Driver Username</label>
                                        <input value={credForm.data.username} onChange={(e) => credForm.setData("username", e.target.value)} className={INPUT_BASE} />
                                        {credForm.errors.username && <p className="text-vivid-red font-bold mt-1">{credForm.errors.username}</p>}
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>New Password (min 8 chars)</label>
                                        <input type="password" value={credForm.data.password} onChange={(e) => credForm.setData("password", e.target.value)} className={INPUT_BASE} />
                                        {credForm.errors.password && <p className="text-vivid-red font-bold mt-1">{credForm.errors.password}</p>}
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>Confirm New Password</label>
                                        <input type="password" value={credForm.data.password_confirmation} onChange={(e) => credForm.setData("password_confirmation", e.target.value)} className={INPUT_BASE} />
                                    </div>
                                    <div className="sm:col-span-3 flex justify-end">
                                        <button type="submit" disabled={credForm.processing} className="px-6 py-2.5 rounded-xl bg-vivid-red hover:bg-red-700 text-white font-bold">
                                            {credForm.processing ? "Saving..." : "Update Login Credentials"}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* 2. MY DOCUMENTS */}
                    {section === "documents" && (
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden text-xs">
                            <div className="bg-dark-blue px-6 py-4 text-white">
                                <h2 className="text-sm font-bold">My Compliance &amp; Expiring Documents (Google Drive Upload)</h2>
                                <p className="text-[11px] text-white/75">Upload renewed CDL, Medical Certificate, MVR, or other documents directly to WFT Google Drive.</p>
                            </div>
                            <div className="p-6 space-y-5">
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        docForm.post(route("driver.portal.documents.upload"), {
                                            forceFormData: true,
                                            onSuccess: () => docForm.reset("file", "expires_at"),
                                        });
                                    }}
                                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                                >
                                    <div>
                                        <label className={LABEL_BASE}>Document Type *</label>
                                        <select value={docForm.data.document_type} onChange={(e) => docForm.setData("document_type", e.target.value)} className={INPUT_BASE}>
                                            {Object.entries(documentTypes).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                                        </select>
                                    </div>
                                    <div><label className={LABEL_BASE}>New Expiration Date</label><input type="date" value={docForm.data.expires_at} onChange={(e) => docForm.setData("expires_at", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Document File *</label><input type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => docForm.setData("file", e.target.files?.[0] || null)} className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px]" /></div>
                                    <button type="submit" disabled={docForm.processing} className="h-10 rounded-xl bg-vivid-red hover:bg-red-700 text-white font-bold">
                                        {docForm.processing ? "Uploading..." : "Upload to Drive"}
                                    </button>
                                </form>

                                <div className="divide-y divide-slate-100">
                                    {Object.entries(documentTypes).map(([k, lbl]) => {
                                        const doc = docsByType[k];
                                        const exp = expiryState(doc?.expires_at);
                                        return (
                                            <div key={k} className="py-3 flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <div className="font-bold text-slate-900 flex items-center gap-2">
                                                        <span>{lbl}</span>
                                                        {exp === "expired" && (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-300">
                                                                Expired — Re-upload Required
                                                            </span>
                                                        )}
                                                        {exp === "expiring" && (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                                                Expiring Soon
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500">Expires: {doc?.expires_at || "—"}</div>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    {doc?.google_drive_url && <a href={doc.google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue font-bold underline">View File</a>}
                                                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${pill(doc?.status || "Missing")}`}>{doc?.status || "Missing"}</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 3. MY VEHICLE */}
                    {section === "vehicle" && (
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden text-xs">
                            <div className="bg-dark-blue px-6 py-4 text-white"><h2 className="text-sm font-bold">My Assigned Vehicle &amp; Trailer</h2></div>
                            <div className="p-6">
                                {!driver.current_vehicle ? (
                                    <p className="text-slate-400 text-center py-6">No vehicle currently assigned.</p>
                                ) : (
                                    <div className="space-y-4 text-slate-700">
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div><span className="text-slate-400 block">Vehicle ID</span><strong className="text-dark-blue text-sm">{driver.current_vehicle.vehicle_uid}</strong></div>
                                            <div><span className="text-slate-400 block">Type &amp; Model</span><strong>{driver.current_vehicle.year} {driver.current_vehicle.make} {driver.current_vehicle.model} ({driver.current_vehicle.vehicle_type})</strong></div>
                                            <div><span className="text-slate-400 block">VIN / Plate</span><strong>{driver.current_vehicle.vin} &bull; {driver.current_vehicle.license_plate} ({driver.current_vehicle.registration_state})</strong></div>
                                        </div>
                                        {driver.current_vehicle.trailers?.length > 0 && (
                                            <div className="pt-4 border-t border-slate-100">
                                                <div className="font-bold text-dark-blue mb-2">Attached Trailer(s)</div>
                                                {driver.current_vehicle.trailers.map((t: any) => (
                                                    <div key={t.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                                                        <strong>{t.trailer_uid}</strong> — {t.year} {t.make} {t.model} ({t.ownership_type}{t.provider_name ? ` - ${t.provider_name}` : ""})
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* 4. MY LOADS */}
                    {section === "loads" && (
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden text-xs">
                            <div className="bg-dark-blue px-6 py-4 text-white"><h2 className="text-sm font-bold">My Loads &amp; Trip History</h2></div>
                            <div className="p-6 overflow-x-auto">
                                {driver.loads?.length === 0 ? <p className="text-slate-400 text-center py-6">No loads assigned yet.</p> : (
                                    <table className="w-full text-left">
                                        <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Load ID</th><th className="py-2 pr-3">Pickup &rarr; Drop-off</th><th className="py-2 pr-3">Truck</th><th className="py-2 pr-3">Miles</th><th className="py-2 pr-3">Gross Price</th><th className="py-2">Status</th></tr></thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {driver.loads.map((l: any) => (
                                                <tr key={l.id}>
                                                    <td className="py-2.5 pr-3 font-extrabold text-dark-blue">{l.load_uid}</td>
                                                    <td className="py-2.5 pr-3">{l.pickup_location} &rarr; {l.dropoff_location}</td>
                                                    <td className="py-2.5 pr-3">{l.vehicle?.vehicle_uid || "—"}</td>
                                                    <td className="py-2.5 pr-3">{l.net_miles || "—"}</td>
                                                    <td className="py-2.5 pr-3 font-bold">${l.load_price}</td>
                                                    <td className="py-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(l.status)}`}>{l.status}</span></td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    )}

                    {/* 5. LOG EXPENSES + RECEIPT IMAGE (GOOGLE DRIVE) + GPS TRACKING */}
                    {section === "expenses" && (
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden text-xs">
                            <div className="bg-dark-blue px-6 py-4 text-white">
                                <h2 className="text-sm font-bold">Log Trip Expenses, Credits &amp; Load Payments (GPS + Google Drive)</h2>
                                <p className="text-[11px] text-white/75">Choose Gas/Fuel, Credit, Load Payment, Repairs, Tolls — enter pickup &amp; drop-off destination, date, amount, upload receipt image, and track with GPS.</p>
                            </div>
                            <div className="p-6 space-y-6">
                                {/* Quick-Select Category Chips */}
                                <div>
                                    <div className={LABEL_BASE}>Quick Select Expense / Entry Type</div>
                                    <div className="flex flex-wrap gap-2">
                                        {QUICK_EXPENSE_CHIPS.map((chip) => (
                                            <button
                                                key={chip.key}
                                                type="button"
                                                onClick={() => expForm.setData("category", chip.key)}
                                                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                                                    expForm.data.category === chip.key
                                                        ? "bg-vivid-red text-white border-vivid-red shadow-sm"
                                                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                                                }`}
                                            >
                                                {chip.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        expForm.post(route("driver.portal.expenses.store"), {
                                            forceFormData: true,
                                            onSuccess: () => {
                                                expForm.reset("amount", "pickup_destination", "dropoff_destination", "location_label", "notes", "receipt_image");
                                                setGpsStatus("");
                                            },
                                        });
                                    }}
                                    className="p-5 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
                                >
                                    <div>
                                        <label className={LABEL_BASE}>Expense Category *</label>
                                        <select value={expForm.data.category} onChange={(e) => expForm.setData("category", e.target.value)} className={INPUT_BASE}>
                                            {Object.entries(expenseCategories).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                                        </select>
                                    </div>
                                    <div><label className={LABEL_BASE}>Date *</label><input required type="date" value={expForm.data.expense_date} onChange={(e) => expForm.setData("expense_date", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Amount ($) *</label><input required type="number" step="0.01" placeholder="120.00" value={expForm.data.amount} onChange={(e) => expForm.setData("amount", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Pickup Destination</label><input placeholder="e.g. Chicago, IL" value={expForm.data.pickup_destination} onChange={(e) => expForm.setData("pickup_destination", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Drop-off Destination</label><input placeholder="e.g. Detroit, MI" value={expForm.data.dropoff_destination} onChange={(e) => expForm.setData("dropoff_destination", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Fuel / Stop Location</label><input placeholder="e.g. Pilot Travel Center" value={expForm.data.location_label} onChange={(e) => expForm.setData("location_label", e.target.value)} className={INPUT_BASE} /></div>

                                    <div>
                                        <label className={LABEL_BASE}>Receipt Image (Google Drive)</label>
                                        <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => expForm.setData("receipt_image", e.target.files?.[0] || null)} className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px]" />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>GPS Location Tracking</label>
                                        <button type="button" onClick={captureGps} className="h-10 w-full rounded-xl bg-dark-purple hover:bg-purple text-white font-bold">
                                            Track with GPS
                                        </button>
                                        {gpsStatus && <div className="text-[10px] font-bold text-emerald-700 mt-1">{gpsStatus}</div>}
                                    </div>
                                    <button type="submit" disabled={expForm.processing} className="h-10 rounded-xl bg-vivid-red hover:bg-red-700 text-white font-bold">
                                        {expForm.processing ? "Uploading..." : "Submit Expense"}
                                    </button>
                                </form>

                                {driver.expenses?.length > 0 && (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Category</th><th className="py-2 pr-3">Pickup &rarr; Drop-off / Stop</th><th className="py-2 pr-3">Amount</th><th className="py-2 pr-3">GPS</th><th className="py-2">Receipt</th></tr></thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {driver.expenses.map((ex: any) => (
                                                    <tr key={ex.id}>
                                                        <td className="py-2.5 pr-3">{ex.expense_date}</td>
                                                        <td className="py-2.5 pr-3 font-bold">{expenseCategories[ex.category] || ex.category}</td>
                                                        <td className="py-2.5 pr-3">{ex.pickup_destination && ex.dropoff_destination ? `${ex.pickup_destination} → ${ex.dropoff_destination}` : ex.location_label || "—"}</td>
                                                        <td className="py-2.5 pr-3 font-bold">${ex.amount}</td>
                                                        <td className="py-2.5 pr-3">
                                                            {ex.gps_latitude && ex.gps_longitude ? (
                                                                <a href={`https://www.google.com/maps?q=${ex.gps_latitude},${ex.gps_longitude}`} target="_blank" rel="noreferrer" className="text-emerald-700 underline font-bold">
                                                                    {ex.gps_latitude}, {ex.gps_longitude}
                                                                </a>
                                                            ) : "—"}
                                                        </td>
                                                        <td className="py-2.5">
                                                            {ex.receipt_google_drive_url ? <a href={ex.receipt_google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue underline font-bold">View Receipt</a> : "—"}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* 6. MY EARNINGS & PAY RATE */}
                    {section === "earnings" && (
                        <div className="space-y-5 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                                    <div className="text-[10px] font-bold uppercase text-slate-400">Active Pay Rate</div>
                                    <div className="text-lg font-black text-dark-blue mt-1">
                                        {driver.active_payment_setup
                                            ? `${driver.active_payment_setup.payment_method === "percentage_of_load" ? `${driver.active_payment_setup.rate_amount}%` : `$${driver.active_payment_setup.rate_amount}`} (${driver.active_payment_setup.payment_frequency})`
                                            : "Not Set Yet"}
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                        {driver.active_payment_setup ? paymentMethods[driver.active_payment_setup.payment_method] : "Calculated on Gross Load Income"}
                                    </div>
                                </div>
                                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                                    <div className="text-[10px] font-bold uppercase text-slate-400">Completed Gross Load Income</div>
                                    <div className="text-2xl font-black text-emerald-700 mt-1">${totalGrossLoads.toFixed(2)}</div>
                                </div>
                                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                                    <div className="text-[10px] font-bold uppercase text-slate-400">Total Settled Take-Home</div>
                                    <div className="text-2xl font-black text-dark-purple mt-1">${totalSettledTakeHome.toFixed(2)}</div>
                                </div>
                            </div>

                            <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                                <div className="bg-dark-blue px-6 py-4 text-white">
                                    <h2 className="text-sm font-bold">My Payment Agreement &amp; Rate History</h2>
                                    <p className="text-[11px] text-white/75">Driver pay is always calculated from Gross Load Income before fuel or expenses are deducted.</p>
                                </div>
                                <div className="p-6 overflow-x-auto">
                                    {!driver.payment_setups?.length ? (
                                        <p className="text-slate-400 text-center py-6">No payment agreements recorded yet.</p>
                                    ) : (
                                        <table className="w-full text-left">
                                            <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Payment Type</th><th className="py-2 pr-3">Rate / Amount</th><th className="py-2 pr-3">Frequency</th><th className="py-2 pr-3">Effective Date</th><th className="py-2 pr-3">Status</th><th className="py-2">Agreement</th></tr></thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {driver.payment_setups.map((p: any) => (
                                                    <tr key={p.id}>
                                                        <td className="py-2.5 pr-3 font-bold text-slate-900">{paymentMethods[p.payment_method] || p.payment_method}</td>
                                                        <td className="py-2.5 pr-3 font-extrabold text-dark-blue">{p.payment_method === "percentage_of_load" ? `${p.rate_amount}%` : `$${p.rate_amount}`}</td>
                                                        <td className="py-2.5 pr-3">{p.payment_frequency}</td>
                                                        <td className="py-2.5 pr-3">{p.effective_date || "First Load"}</td>
                                                        <td className="py-2.5 pr-3">
                                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.is_active ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200"}`}>
                                                                {p.is_active ? "Active" : "Historical"}
                                                            </span>
                                                        </td>
                                                        <td className="py-2.5">
                                                            {p.agreement_google_drive_url ? <a href={p.agreement_google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue underline font-bold">Download</a> : "—"}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 7. MY PAYMENTS / STATEMENTS */}
                    {section === "payments" && (
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden text-xs">
                            <div className="bg-dark-blue px-6 py-4 text-white">
                                <h2 className="text-sm font-bold">My Payment Statements &amp; Invoices</h2>
                                <p className="text-[11px] text-white/75">View, print, or download PDF copies of your own weekly settlements.</p>
                            </div>
                            <div className="p-6 overflow-x-auto">
                                {driver.invoices?.length === 0 ? <p className="text-slate-400 text-center py-6">No payment statements issued yet.</p> : (
                                    <table className="w-full text-left">
                                        <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Invoice #</th><th className="py-2 pr-3">Pay Period</th><th className="py-2 pr-3">Gross Income</th><th className="py-2 pr-3">Driver Earnings</th><th className="py-2 pr-3">Take-Home Pay</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">PDF</th></tr></thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {driver.invoices.map((inv: any) => (
                                                <tr key={inv.id}>
                                                    <td className="py-3 pr-3 font-extrabold text-dark-blue">{inv.invoice_number}</td>
                                                    <td className="py-3 pr-3">{inv.period_start_date} – {inv.period_end_date}</td>
                                                    <td className="py-3 pr-3">${inv.gross_income}</td>
                                                    <td className="py-3 pr-3 font-bold text-emerald-700">${inv.driver_earnings}</td>
                                                    <td className="py-3 pr-3 font-black">${inv.final_driver_settlement}</td>
                                                    <td className="py-3 pr-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(inv.payment_status)}`}>{inv.payment_status}</span></td>
                                                    <td className="py-3 text-right">
                                                        <Link href={route("driver.portal.invoices.show", inv.id)} className="px-3 py-1 rounded-lg bg-dark-blue text-white font-bold">View / PDF</Link>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    )}

                    {/* 8. NOTIFICATIONS */}
                    {section === "notifications" && (
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden text-xs">
                            <div className="bg-dark-blue px-6 py-4 text-white flex justify-between items-center">
                                <h2 className="text-sm font-bold">Notifications</h2>
                                {unreadCount > 0 && (
                                    <button type="button" onClick={() => router.post(route("driver.portal.notifications.read"))} className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold">
                                        Mark All Read
                                    </button>
                                )}
                            </div>
                            <div className="p-6 space-y-2.5">
                                {notifications.length === 0 ? <p className="text-slate-400 text-center py-6">No notifications yet.</p> : notifications.map((n) => (
                                    <div key={n.id} className={`p-3.5 rounded-2xl border ${n.read_at ? "bg-white border-slate-200" : "bg-blue-50/70 border-blue-200"}`}>
                                        <div className="flex justify-between font-bold text-slate-900">
                                            <span>{n.title}</span>
                                            <span className="text-[10px] text-slate-400">{new Date(n.created_at).toLocaleString()}</span>
                                        </div>
                                        <p className="text-slate-600 mt-1">{n.body}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 9. INBOX / MESSAGES */}
                    {section === "inbox" && (
                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden text-xs">
                            <div className="bg-dark-blue px-6 py-4 text-white"><h2 className="text-sm font-bold">Inbox — Message WFT Dispatch &amp; Admin</h2></div>
                            <div className="p-6 space-y-4">
                                <form onSubmit={(e) => { e.preventDefault(); msgForm.post(route("driver.portal.messages.store"), { onSuccess: () => msgForm.reset() }); }} className="flex flex-col sm:flex-row gap-2">
                                    <input placeholder="Subject (optional)" value={msgForm.data.subject} onChange={(e) => msgForm.setData("subject", e.target.value)} className="h-10 sm:w-48 rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                                    <input required placeholder="Write a message to WFT..." value={msgForm.data.body} onChange={(e) => msgForm.setData("body", e.target.value)} className="h-10 flex-1 rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                                    <button type="submit" disabled={msgForm.processing} className="h-10 px-5 rounded-xl bg-vivid-red text-white font-bold">Send</button>
                                </form>

                                <div className="space-y-2.5">
                                    {driver.messages?.length === 0 ? <p className="text-slate-400 text-center py-6">No messages yet.</p> : driver.messages.map((m: any) => (
                                        <div key={m.id} className={`p-3.5 rounded-2xl border ${m.sender_role === "driver" ? "bg-blue-50/70 border-blue-200" : "bg-slate-50 border-slate-200"}`}>
                                            <div className="flex justify-between font-bold text-slate-800">
                                                <span>{m.sender_driver?.full_legal_name || m.sender?.name || m.sender_role} ({m.sender_role}){m.subject ? ` — ${m.subject}` : ""}</span>
                                                <span className="text-[10px] text-slate-400">{new Date(m.created_at).toLocaleString()}</span>
                                            </div>
                                            <p className="text-slate-700 mt-1">{m.body}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
