import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router, useForm, usePage } from "@inertiajs/react";
import { useState } from "react";

interface DispatcherCredentialsFlash {
    username: string;
    email: string;
    password?: string | null;
    must_change_password: boolean;
    login_url: string;
    email_sent: boolean;
}

interface Props {
    dispatcher: any;
    companies: { id: number; company_uid: string; legal_name: string }[];
    vehicles: { id: number; vehicle_uid: string; vehicle_type: string; year: number; make: string; model: string }[];
    drivers: { id: number; driver_uid: string; full_legal_name: string }[];
    managementLevels: Record<string, { label: string; description: string; default_permissions: string[] }>;
    assignmentScopes: Record<string, string>;
    permissionOptions: Record<string, string>;
    paymentMethods: Record<string, string>;
    auditLogs: any[];
    authLogs: any[];
    dispatcherLoginUrl: string;
    suggestedUsername?: string;
    canManagePermissions: boolean;
    flashSuccess?: string | null;
    dispatcherCredentials?: DispatcherCredentialsFlash | null;
}

type DispatcherTab =
    | "overview"
    | "assignments"
    | "payments"
    | "authorization"
    | "portal"
    | "status";

const INPUT_BASE =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition";

const LABEL_BASE =
    "block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1";

function pill(status: string) {
    const map: Record<string, string> = {
        Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
        "Pending Review": "bg-amber-50 text-amber-800 border-amber-200",
        Suspended: "bg-red-100 text-red-800 border-red-300",
        Archived: "bg-slate-200 text-slate-700 border-slate-300",
        Inactive: "bg-slate-100 text-slate-500 border-slate-200",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

export default function DispatcherShow({
    dispatcher,
    companies,
    vehicles,
    drivers,
    managementLevels,
    assignmentScopes,
    permissionOptions,
    paymentMethods,
    auditLogs,
    authLogs,
    dispatcherLoginUrl,
    suggestedUsername,
    canManagePermissions,
    flashSuccess,
    dispatcherCredentials,
}: Props) {
    const pageErrors = (usePage().props as any).errors || {};
    const [tab, setTab] = useState<DispatcherTab>(dispatcherCredentials ? "portal" : "overview");
    const [editingProfile, setEditingProfile] = useState(false);
    const [copiedLoginUrl, setCopiedLoginUrl] = useState(false);
    const [copiedCreds, setCopiedCreds] = useState(false);

    const editForm = useForm({
        full_legal_name: dispatcher.full_legal_name || "",
        phone: dispatcher.phone || "",
        email: dispatcher.email || "",
        address: dispatcher.address || "",
        hire_date: dispatcher.hire_date || "",
        emergency_contact_name: dispatcher.emergency_contact_name || "",
        emergency_contact_relationship: dispatcher.emergency_contact_relationship || "",
        emergency_contact_phone: dispatcher.emergency_contact_phone || "",
    });

    const permForm = useForm({
        management_level: dispatcher.management_level || "standard_dispatcher",
        permissions: (dispatcher.permissions || []) as string[],
        status: dispatcher.status || "Active",
    });

    const payForm = useForm<{
        company_id: string;
        vehicle_id: string;
        payment_method: string;
        rate_amount: string;
        payment_frequency: string;
        effective_date: string;
        change_reason: string;
        agreement_file: File | null;
    }>({
        company_id: dispatcher.company_id ? String(dispatcher.company_id) : "",
        vehicle_id: "",
        payment_method: dispatcher.active_payment_agreement?.payment_method || "percentage_of_load",
        rate_amount: "",
        payment_frequency: dispatcher.active_payment_agreement?.payment_frequency || "Weekly",
        effective_date: new Date().toISOString().slice(0, 10),
        change_reason: "",
        agreement_file: null,
    });

    const assignForm = useForm({
        company_id: dispatcher.company_id ? String(dispatcher.company_id) : "",
        vehicle_id: "",
        driver_id: "",
        assignment_scope: dispatcher.assignment_scope || "specific_vehicles",
        reason: "",
    });

    const accountForm = useForm({
        username: dispatcher.portal_account?.username || suggestedUsername || "",
        password: "",
    });

    const togglePerm = (perm: string) => {
        const cur = permForm.data.permissions;
        permForm.setData({
            ...permForm.data,
            management_level: "custom",
            permissions: cur.includes(perm) ? cur.filter((p) => p !== perm) : [...cur, perm],
        });
    };

    const tabs: { id: DispatcherTab; label: string }[] = [
        { id: "overview", label: "Overview" },
        { id: "assignments", label: "Vehicle & Driver Assignments" },
        { id: "payments", label: "Payments & Rate History" },
        { id: "authorization", label: "Access Requirements & Authorization" },
        { id: "portal", label: "Portal Access & Activity" },
        { id: "status", label: "Status & Audit History" },
    ];

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2 flex-wrap">
                            <span>Dispatcher Profile — {dispatcher.full_legal_name}</span>
                            <span className="text-xs bg-dark-purple/10 text-dark-purple font-bold px-2.5 py-0.5 rounded-full">
                                {dispatcher.dispatcher_uid}
                            </span>
                            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${pill(dispatcher.status)}`}>
                                {dispatcher.status}
                            </span>
                            <span className="text-xs bg-blue-50 text-dark-blue border border-blue-200 font-bold px-2.5 py-0.5 rounded-full">
                                {managementLevels[dispatcher.management_level]?.label || dispatcher.management_level}
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {dispatcher.email} &bull; {dispatcher.phone} &bull; {dispatcher.address || "—"}
                        </p>
                    </div>
                    <Link
                        href={route("admin.dispatchers.index")}
                        className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 self-start sm:self-auto"
                    >
                        &larr; All Dispatchers
                    </Link>
                </div>
            }
        >
            <Head title={`${dispatcher.full_legal_name} - Dispatcher Profile`} />

            <div className="max-w-7xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {/* Unified Profile Tab Bar (Identical layout to Driver Profile + Access Authorization tab) */}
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
                    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-white">Personal Information &amp; Emergency Contact</h3>
                                <p className="text-[11px] text-white/75">Permanent Dispatcher ID: {dispatcher.dispatcher_uid}</p>
                            </div>
                            <button type="button" onClick={() => setEditingProfile((v) => !v)} className="px-4 py-1.5 rounded-xl bg-vivid-red text-white text-xs font-bold">
                                {editingProfile ? "Cancel Edit" : "Edit Profile"}
                            </button>
                        </div>

                        {editingProfile ? (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    editForm.patch(route("admin.dispatchers.update", dispatcher.id), {
                                        onSuccess: () => setEditingProfile(false),
                                    });
                                }}
                                className="p-6 space-y-5 text-xs"
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div><label className={LABEL_BASE}>Full Legal Name *</label><input required value={editForm.data.full_legal_name} onChange={(e) => editForm.setData("full_legal_name", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Phone *</label><input required value={editForm.data.phone} onChange={(e) => editForm.setData("phone", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Email *</label><input required type="email" value={editForm.data.email} onChange={(e) => editForm.setData("email", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Date of Hire</label><input type="date" value={editForm.data.hire_date} onChange={(e) => editForm.setData("hire_date", e.target.value)} className={INPUT_BASE} /></div>
                                    <div className="sm:col-span-2"><label className={LABEL_BASE}>Address</label><input value={editForm.data.address} onChange={(e) => editForm.setData("address", e.target.value)} className={INPUT_BASE} /></div>
                                </div>
                                <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div><label className={LABEL_BASE}>Emergency Contact Name</label><input value={editForm.data.emergency_contact_name} onChange={(e) => editForm.setData("emergency_contact_name", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Relationship</label><input value={editForm.data.emergency_contact_relationship} onChange={(e) => editForm.setData("emergency_contact_relationship", e.target.value)} className={INPUT_BASE} /></div>
                                    <div><label className={LABEL_BASE}>Emergency Phone</label><input value={editForm.data.emergency_contact_phone} onChange={(e) => editForm.setData("emergency_contact_phone", e.target.value)} className={INPUT_BASE} /></div>
                                </div>
                                <div className="flex justify-end gap-2">
                                    <button type="button" onClick={() => setEditingProfile(false)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Cancel</button>
                                    <button type="submit" disabled={editForm.processing} className="px-6 py-2 rounded-xl bg-dark-blue text-white font-bold border-b-2 border-vivid-red">Save Changes</button>
                                </div>
                            </form>
                        ) : (
                            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-700">
                                <div className="space-y-2">
                                    <div className="text-[11px] font-extrabold uppercase text-dark-blue">Personal Details</div>
                                    <div><span className="text-slate-400">Name:</span> <strong>{dispatcher.full_legal_name}</strong></div>
                                    <div><span className="text-slate-400">Dispatcher ID:</span> <strong className="text-dark-purple">{dispatcher.dispatcher_uid}</strong></div>
                                    <div><span className="text-slate-400">Date of Hire:</span> {dispatcher.hire_date || "—"}</div>
                                    <div><span className="text-slate-400">Phone:</span> {dispatcher.phone}</div>
                                    <div><span className="text-slate-400">Email:</span> {dispatcher.email}</div>
                                    <div><span className="text-slate-400">Address:</span> {dispatcher.address || "—"}</div>
                                </div>
                                <div className="space-y-2">
                                    <div className="text-[11px] font-extrabold uppercase text-dark-blue">Emergency Contact</div>
                                    <div><span className="text-slate-400">Name:</span> <strong>{dispatcher.emergency_contact_name || "Not added yet"}</strong></div>
                                    <div><span className="text-slate-400">Relationship:</span> {dispatcher.emergency_contact_relationship || "—"}</div>
                                    <div><span className="text-slate-400">Phone:</span> {dispatcher.emergency_contact_phone || "—"}</div>
                                </div>
                                <div className="space-y-2 rounded-2xl bg-slate-50 border border-slate-200 p-4">
                                    <div className="text-[11px] font-extrabold uppercase text-dark-blue">Authorization Summary</div>
                                    <div><span className="text-slate-400">Level:</span> <strong>{managementLevels[dispatcher.management_level]?.label || dispatcher.management_level}</strong></div>
                                    <div><span className="text-slate-400">Scope:</span> {assignmentScopes[dispatcher.assignment_scope] || dispatcher.assignment_scope}</div>
                                    <div><span className="text-slate-400">Enabled Permissions:</span> <strong>{(dispatcher.permissions || []).length}</strong></div>
                                    <button type="button" onClick={() => setTab("authorization")} className="text-vivid-red font-bold underline">Manage Access Requirements &rarr;</button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 2: VEHICLE & DRIVER ASSIGNMENTS */}
                {tab === "assignments" && (
                    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4">
                            <h3 className="text-sm font-bold text-white">Vehicle &amp; Driver Assignments (History Preserved)</h3>
                        </div>
                        <div className="p-6 space-y-5 text-xs">
                            <form onSubmit={(e) => { e.preventDefault(); assignForm.post(route("admin.dispatchers.assignments.store", dispatcher.id), { onSuccess: () => assignForm.reset("vehicle_id", "driver_id", "reason") }); }} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <select value={assignForm.data.assignment_scope} onChange={(e) => assignForm.setData("assignment_scope", e.target.value)} className={INPUT_BASE}>
                                    {Object.entries(assignmentScopes).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                                </select>
                                <select value={assignForm.data.company_id} onChange={(e) => assignForm.setData("company_id", e.target.value)} className={INPUT_BASE}>
                                    <option value="">Select Company (Optional)</option>
                                    {companies.map((c) => <option key={c.id} value={c.id}>{c.legal_name}</option>)}
                                </select>
                                <select value={assignForm.data.vehicle_id} onChange={(e) => assignForm.setData("vehicle_id", e.target.value)} className={INPUT_BASE}>
                                    <option value="">Select Vehicle (Optional)</option>
                                    {vehicles.map((v) => <option key={v.id} value={v.id}>{v.vehicle_uid} — {v.year} {v.make} {v.model}</option>)}
                                </select>
                                <select value={assignForm.data.driver_id} onChange={(e) => assignForm.setData("driver_id", e.target.value)} className={INPUT_BASE}>
                                    <option value="">Select Driver (Optional)</option>
                                    {drivers.map((d) => <option key={d.id} value={d.id}>{d.full_legal_name} ({d.driver_uid})</option>)}
                                </select>
                                <input placeholder="Reason / Notes" value={assignForm.data.reason} onChange={(e) => assignForm.setData("reason", e.target.value)} className={INPUT_BASE} />
                                <button type="submit" disabled={assignForm.processing} className="h-10 rounded-xl bg-vivid-red text-white font-bold">+ Add Assignment</button>
                            </form>

                            {dispatcher.assignments?.length > 0 && (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                                <th className="py-2 pr-3">Scope</th>
                                                <th className="py-2 pr-3">Target</th>
                                                <th className="py-2 pr-3">Start</th>
                                                <th className="py-2 pr-3">End</th>
                                                <th className="py-2 text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {dispatcher.assignments.map((a: any) => (
                                                <tr key={a.id}>
                                                    <td className="py-2.5 pr-3 font-bold text-dark-blue">{assignmentScopes[a.assignment_scope] || a.assignment_scope}</td>
                                                    <td className="py-2.5 pr-3">{a.company?.legal_name || "—"}{a.vehicle && ` • ${a.vehicle.vehicle_uid}`}{a.driver && ` • ${a.driver.full_legal_name}`}</td>
                                                    <td className="py-2.5 pr-3">{new Date(a.assigned_at).toLocaleDateString()}</td>
                                                    <td className="py-2.5 pr-3">{a.unassigned_at ? new Date(a.unassigned_at).toLocaleDateString() : <span className="text-emerald-600 font-bold">Active</span>}</td>
                                                    <td className="py-2.5 text-right">
                                                        {!a.unassigned_at && (
                                                            <button type="button" onClick={() => router.patch(route("admin.dispatchers.assignments.end", [dispatcher.id, a.id]))} className="text-vivid-red font-bold hover:underline">End</button>
                                                        )}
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

                {/* TAB 3: PAYMENTS & RATE HISTORY */}
                {tab === "payments" && (
                    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4">
                            <h3 className="text-sm font-bold text-white">Dispatcher Payment Agreement &amp; Rate History</h3>
                            <p className="text-[11px] text-white/75">Dispatcher percentage is ALWAYS calculated from Gross Load Income before fuel or expenses. Completed invoices never change.</p>
                        </div>
                        <div className="p-6 space-y-5 text-xs">
                            <form onSubmit={(e) => { e.preventDefault(); payForm.post(route("admin.dispatchers.payment-agreements.store", dispatcher.id), { forceFormData: true, onSuccess: () => payForm.reset("rate_amount", "change_reason", "agreement_file") }); }} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                                <div><label className={LABEL_BASE}>Payment Method *</label><select value={payForm.data.payment_method} onChange={(e) => payForm.setData("payment_method", e.target.value)} className={INPUT_BASE}>{Object.entries(paymentMethods).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}</select></div>
                                <div><label className={LABEL_BASE}>New Rate / Amount *</label><input required type="number" step="0.01" placeholder="e.g. 8 or 1000" value={payForm.data.rate_amount} onChange={(e) => payForm.setData("rate_amount", e.target.value)} className={INPUT_BASE} /></div>
                                <div><label className={LABEL_BASE}>Frequency *</label><select value={payForm.data.payment_frequency} onChange={(e) => payForm.setData("payment_frequency", e.target.value)} className={INPUT_BASE}><option value="Weekly">Weekly</option><option value="Bi-Weekly">Bi-Weekly</option><option value="Monthly">Monthly</option><option value="Per Load">Per Load</option></select></div>
                                <div><label className={LABEL_BASE}>Effective Date *</label><input required type="date" value={payForm.data.effective_date} onChange={(e) => payForm.setData("effective_date", e.target.value)} className={INPUT_BASE} /></div>
                                <div><label className={LABEL_BASE}>Reason for Change *</label><input required placeholder="e.g. Fleet expansion raise" value={payForm.data.change_reason} onChange={(e) => payForm.setData("change_reason", e.target.value)} className={INPUT_BASE} /></div>
                                <div><label className={LABEL_BASE}>Agreement (Drive)</label><input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" onChange={(e) => payForm.setData("agreement_file", e.target.files?.[0] || null)} className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-[11px]" /></div>
                                <div className="sm:col-span-3 flex justify-end"><button type="submit" disabled={payForm.processing} className="px-6 py-2.5 rounded-xl bg-dark-blue text-white font-bold border-b-2 border-vivid-red">Save Effective-Dated Rate</button></div>
                            </form>

                            <div className="space-y-3">
                                {dispatcher.payment_agreements?.map((ag: any) => {
                                    const isPct = ag.payment_method === "percentage_of_load";
                                    const unit = isPct ? "%" : "$";
                                    const delta = ag.previous_rate !== null ? Number(ag.rate_amount) - Number(ag.previous_rate) : null;
                                    return (
                                        <div key={ag.id} className="p-4 rounded-2xl border border-slate-200 flex flex-wrap justify-between gap-4">
                                            <div className="flex items-center gap-3 flex-wrap">
                                                {ag.previous_rate !== null && (
                                                    <>
                                                        <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 font-black">{isPct ? `${ag.previous_rate}%` : `$${ag.previous_rate}`}<span className="block text-[9px]">Previous</span></div>
                                                        <span className="font-black text-slate-400">&rarr;</span>
                                                    </>
                                                )}
                                                <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-black">{isPct ? `${ag.rate_amount}%` : `$${ag.rate_amount}`}<span className="block text-[9px]">{ag.is_active ? "Active" : "Historical"}</span></div>
                                                {delta !== null && delta !== 0 && (
                                                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-black ${delta > 0 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-vivid-red"}`}>
                                                        {delta > 0 ? `+${delta.toFixed(2)}${unit} Increase` : `${delta.toFixed(2)}${unit} Decrease`}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-right text-slate-600">
                                                <div><strong>{paymentMethods[ag.payment_method] || ag.payment_method}</strong> ({ag.payment_frequency})</div>
                                                <div>Effective: <strong>{ag.effective_date}</strong>{ag.effective_end_date ? ` – ${ag.effective_end_date}` : ""}</div>
                                                {ag.change_reason && <div className="text-[11px] text-slate-500">Reason: {ag.change_reason} {ag.updated_by_user ? `• By: ${ag.updated_by_user.name}` : ""}</div>}
                                                {ag.agreement_google_drive_url && <a href={ag.agreement_google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue font-bold underline">Download Agreement</a>}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 4: ACCESS REQUIREMENTS & AUTHORIZATION (DISPATCHER-SPECIFIC ADDITION!) */}
                {tab === "authorization" && (
                    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4">
                            <h3 className="text-sm font-bold text-white">Access Requirements &amp; Authorization (Admin Controlled)</h3>
                            <p className="text-[11px] text-white/75">Define the dispatcher&apos;s management level and exact module permissions. Admin always retains full system access.</p>
                        </div>
                        <form onSubmit={(e) => { e.preventDefault(); permForm.patch(route("admin.dispatchers.permissions", dispatcher.id)); }} className="p-6 space-y-5 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className={LABEL_BASE}>Management Level</label>
                                    <select
                                        disabled={!canManagePermissions}
                                        value={permForm.data.management_level}
                                        onChange={(e) => {
                                            const lv = e.target.value;
                                            permForm.setData({ ...permForm.data, management_level: lv, permissions: lv === "custom" ? permForm.data.permissions : (managementLevels[lv]?.default_permissions || []) });
                                        }}
                                        className={INPUT_BASE}
                                    >
                                        {Object.entries(managementLevels).map(([k, cfg]) => <option key={k} value={k}>{cfg.label}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={LABEL_BASE}>Authorization Status</label>
                                    <select disabled={!canManagePermissions} value={permForm.data.status} onChange={(e) => permForm.setData("status", e.target.value)} className={INPUT_BASE}>
                                        <option value="Active">Active</option>
                                        <option value="Inactive">Inactive</option>
                                        <option value="Suspended">Suspended</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                {Object.entries(permissionOptions).map(([key, label]) => (
                                    <label key={key} className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer font-bold text-slate-800 hover:bg-slate-50">
                                        <input type="checkbox" disabled={!canManagePermissions} checked={permForm.data.permissions.includes(key)} onChange={() => togglePerm(key)} className="rounded border-slate-300 text-vivid-red" />
                                        <span>{label}</span>
                                    </label>
                                ))}
                            </div>

                            {canManagePermissions && (
                                <div className="flex justify-end">
                                    <button type="submit" disabled={permForm.processing} className="px-6 py-2.5 rounded-xl bg-dark-blue text-white font-bold border-b-2 border-vivid-red">
                                        Save Access Authorization
                                    </button>
                                </div>
                            )}
                        </form>
                    </div>
                )}

                {/* TAB 5: PORTAL ACCESS & LOGIN ACTIVITY (EXACT MIRROR OF DRIVER PORTAL ACCESS) */}
                {tab === "portal" && (
                    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden text-xs">
                        <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-bold text-white">Dispatcher Portal Access &amp; Login Security</h3>
                                <p className="text-[11px] text-white/75">
                                    Dedicated Dispatcher Account (completely separate from Admin &amp; Driver accounts). Create username, send email invitation, reset username/password, issue a numbers-only temporary password (forced change on first login), or suspend access.
                                </p>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${dispatcher.portal_account ? (dispatcher.portal_account.is_suspended ? "bg-rose-500 text-white" : "bg-emerald-500 text-white") : "bg-amber-400 text-slate-900"}`}>
                                {dispatcher.portal_account
                                    ? dispatcher.portal_account.is_suspended
                                        ? "Login Suspended"
                                        : `Active (@${dispatcher.portal_account.username})`
                                    : "No Dispatcher Login Yet"}
                            </span>
                        </div>
                        <div className="p-6 space-y-5">
                            {/* Dedicated Dispatcher Portal Sign-In URL */}
                            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Dedicated Dispatcher Portal Sign-In URL
                                    </div>
                                    <a href={dispatcherLoginUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-dark-blue underline break-all">
                                        {dispatcherLoginUrl}
                                    </a>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        navigator.clipboard?.writeText(dispatcherLoginUrl);
                                        setCopiedLoginUrl(true);
                                        setTimeout(() => setCopiedLoginUrl(false), 2000);
                                    }}
                                    className="px-3.5 py-1.5 rounded-xl bg-dark-blue text-white font-bold text-[11px]"
                                >
                                    {copiedLoginUrl ? "Copied!" : "Copy Login URL"}
                                </button>
                            </div>

                            {/* Flashed Newly Generated / Reset Credentials Banner */}
                            {dispatcherCredentials && (
                                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="font-extrabold text-emerald-900 flex items-center gap-2">
                                            <span>Dispatcher Portal Credentials Ready</span>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${dispatcherCredentials.email_sent ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}`}>
                                                {dispatcherCredentials.email_sent
                                                    ? `Invitation Email Sent to ${dispatcherCredentials.email}`
                                                    : "Email Not Delivered — Share Manually"}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const text = [
                                                    `WFT Dispatcher Portal Login: ${dispatcherCredentials.login_url}`,
                                                    `Username: ${dispatcherCredentials.username}`,
                                                    `Email: ${dispatcherCredentials.email}`,
                                                    dispatcherCredentials.password
                                                        ? `${dispatcherCredentials.must_change_password ? "Temporary Password" : "Password"}: ${dispatcherCredentials.password}`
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
                                            <div className="font-black text-dark-blue">{dispatcherCredentials.username}</div>
                                        </div>
                                        <div className="bg-white/80 rounded-xl px-3 py-2 border border-emerald-200">
                                            <div className="text-[10px] uppercase text-slate-400 font-bold">Dispatcher Email</div>
                                            <div className="font-bold">{dispatcherCredentials.email}</div>
                                        </div>
                                        {dispatcherCredentials.password && (
                                            <div className="bg-white/80 rounded-xl px-3 py-2 border border-emerald-200">
                                                <div className="text-[10px] uppercase text-slate-400 font-bold">
                                                    {dispatcherCredentials.must_change_password ? "Temporary Password (1st Login Change)" : "Password"}
                                                </div>
                                                <div className="font-black font-mono text-vivid-red">{dispatcherCredentials.password}</div>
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

                            {canManagePermissions && (
                                <>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div>
                                            <label className={LABEL_BASE}>Dispatcher Username (Auto: First + Last Initial)</label>
                                            <input
                                                value={accountForm.data.username}
                                                onChange={(e) => accountForm.setData("username", e.target.value)}
                                                placeholder={suggestedUsername || "taylors"}
                                                className={INPUT_BASE}
                                            />
                                            <div className="text-[10px] text-slate-400 mt-1">
                                                Auto-filled as <strong>{suggestedUsername || "first+initial"}</strong>. Invites go to <strong>{dispatcher.email}</strong>.
                                            </div>
                                        </div>
                                        <div>
                                            <label className={LABEL_BASE}>Password / Temp Numeric Code</label>
                                            <input
                                                type="text"
                                                value={accountForm.data.password}
                                                onChange={(e) => accountForm.setData("password", e.target.value)}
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
                                                <strong>{dispatcher.portal_account?.last_login_at ? new Date(dispatcher.portal_account.last_login_at).toLocaleString() : "Never"}</strong>
                                            </div>
                                            <div>
                                                <span className="text-slate-400">Last Invite Sent:</span>{" "}
                                                <strong>{dispatcher.portal_account?.invitation_sent_at ? new Date(dispatcher.portal_account.invitation_sent_at).toLocaleString() : "Not sent yet"}</strong>
                                            </div>
                                            {dispatcher.portal_account?.must_change_password && (
                                                <span className="inline-block px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                                                    Must change password on next login
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2.5">
                                        <button
                                            type="button"
                                            onClick={() => router.post(route("admin.dispatchers.account", dispatcher.id), { action: "create_or_update", username: accountForm.data.username, password: accountForm.data.password })}
                                            className="px-4 py-2 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold transition"
                                        >
                                            {dispatcher.portal_account ? "Reset Username / Password & Email" : "Create Username & Send Invitation"}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => router.post(route("admin.dispatchers.account", dispatcher.id), { action: "temp_password", username: accountForm.data.username, password: accountForm.data.password })}
                                            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition"
                                        >
                                            Issue Temporary Password (Force 1st-Login Change)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => router.post(route("admin.dispatchers.account", dispatcher.id), { action: "resend_invite", username: accountForm.data.username })}
                                            className="px-4 py-2 rounded-xl border border-dark-blue text-dark-blue hover:bg-blue-50 font-bold transition"
                                        >
                                            Resend Invitation Email
                                        </button>
                                        {dispatcher.portal_account && (
                                            dispatcher.portal_account.is_suspended
                                                ? <button type="button" onClick={() => router.post(route("admin.dispatchers.account", dispatcher.id), { action: "reactivate" })} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition">Reactivate Login</button>
                                                : <button type="button" onClick={() => router.post(route("admin.dispatchers.account", dispatcher.id), { action: "suspend" })} className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white font-bold transition">Deactivate / Suspend Login</button>
                                        )}
                                    </div>
                                </>
                            )}

                            {authLogs.length > 0 && (
                                <div className="pt-4 border-t border-slate-100 space-y-1.5">
                                    <div className="text-[11px] font-extrabold uppercase text-dark-blue">Login Activity, Resets &amp; Suspension Log</div>
                                    {authLogs.map((l: any) => (
                                        <div key={l.id} className="flex justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
                                            <div><strong className="uppercase text-dark-blue">{l.event_type.replace(/_/g, " ")}</strong> &bull; {l.notes}</div>
                                            <div className="text-slate-400">{new Date(l.created_at).toLocaleString()} ({l.ip_address || "—"})</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 6: STATUS, ARCHIVE & AUDIT HISTORY */}
                {tab === "status" && (
                    <div className="space-y-6 text-xs">
                        {canManagePermissions && (
                            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-wrap gap-3">
                                {dispatcher.archived_at ? (
                                    <button type="button" onClick={() => router.patch(route("admin.dispatchers.status", dispatcher.id), { action: "restore" })} className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold">Restore Archived Profile</button>
                                ) : (
                                    <button type="button" onClick={() => router.patch(route("admin.dispatchers.status", dispatcher.id), { action: "archive" })} className="px-5 py-2.5 rounded-xl bg-dark-purple text-white font-bold">Archive Profile (Retains History)</button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => { if (confirm(`Delete dispatcher ${dispatcher.dispatcher_uid}?`)) router.delete(route("admin.dispatchers.destroy", dispatcher.id)); }}
                                    className="px-5 py-2.5 rounded-xl bg-vivid-red text-white font-bold"
                                >
                                    Delete Profile
                                </button>
                            </div>
                        )}

                        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                            <div className="bg-dark-blue px-6 py-4"><h3 className="text-sm font-bold text-white">Audit History ({auditLogs.length})</h3></div>
                            <div className="p-6 overflow-x-auto">
                                {auditLogs.length === 0 ? <p className="text-slate-400 text-center py-4">No audit events recorded yet.</p> : (
                                    <table className="w-full text-left">
                                        <thead><tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400"><th className="py-2 pr-3">Date &amp; Time</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Changed By</th><th className="py-2">Details</th></tr></thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {auditLogs.map((a: any) => (
                                                <tr key={a.id}>
                                                    <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap">{new Date(a.created_at).toLocaleString()}</td>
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
