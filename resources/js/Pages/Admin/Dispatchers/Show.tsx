import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router, useForm } from "@inertiajs/react";

interface Props {
    dispatcher: any;
    companies: { id: number; company_uid: string; legal_name: string }[];
    vehicles: {
        id: number;
        vehicle_uid: string;
        vehicle_type: string;
        year: number;
        make: string;
        model: string;
    }[];
    drivers: { id: number; driver_uid: string; full_legal_name: string }[];
    managementLevels: Record<
        string,
        { label: string; description: string; default_permissions: string[] }
    >;
    assignmentScopes: Record<string, string>;
    permissionOptions: Record<string, string>;
    paymentMethods: Record<string, string>;
    canManagePermissions: boolean;
    flashSuccess?: string | null;
}

const INPUT_BASE =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-dark-blue focus:outline-none";

export default function DispatcherShow({
    dispatcher,
    companies,
    vehicles,
    drivers,
    managementLevels,
    assignmentScopes,
    permissionOptions,
    paymentMethods,
    canManagePermissions,
    flashSuccess,
}: Props) {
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
        notes: string;
        agreement_file: File | null;
    }>({
        company_id: dispatcher.company_id ? String(dispatcher.company_id) : "",
        vehicle_id: "",
        payment_method: "fixed_weekly",
        rate_amount: "",
        payment_frequency: "Weekly",
        effective_date: new Date().toISOString().slice(0, 10),
        notes: "",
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
        password: "",
    });

    const togglePerm = (perm: string) => {
        const cur = permForm.data.permissions;
        permForm.setData({
            ...permForm.data,
            management_level: "custom",
            permissions: cur.includes(perm)
                ? cur.filter((p) => p !== perm)
                : [...cur, perm],
        });
    };

    const endAssignment = (assignmentId: number) => {
        router.patch(
            route("admin.dispatchers.assignments.end", [
                dispatcher.id,
                assignmentId,
            ]),
            {},
            { preserveScroll: true },
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2 flex-wrap">
                            <span>{dispatcher.full_legal_name}</span>
                            <span className="text-xs bg-dark-purple/10 text-dark-purple font-bold px-2.5 py-0.5 rounded-full">
                                {dispatcher.dispatcher_uid}
                            </span>
                            <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold px-2.5 py-0.5 rounded-full">
                                {dispatcher.registration_status}
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {dispatcher.email} &bull; {dispatcher.phone} &bull;{" "}
                            {dispatcher.address}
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
            <Head
                title={`${dispatcher.full_legal_name} - Dispatcher Profile`}
            />

            <div className="max-w-7xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {/* Portal Login Account Management (Admin Only) */}
                {canManagePermissions && (
                    <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-extrabold text-dark-blue">
                                    Portal Login Account
                                </h3>
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${dispatcher.user ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-800 border-amber-200"}`}
                                >
                                    {dispatcher.user
                                        ? "Login Active"
                                        : "No Login Account Yet"}
                                </span>
                            </div>
                            <p className="text-slate-500 mt-0.5">
                                Email:{" "}
                                <strong className="text-slate-800">
                                    {dispatcher.email}
                                </strong>
                            </p>
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                accountForm.post(
                                    route(
                                        "admin.dispatchers.account",
                                        dispatcher.id,
                                    ),
                                    {
                                        onSuccess: () => accountForm.reset(),
                                    },
                                );
                            }}
                            className="flex flex-wrap items-center gap-2"
                        >
                            <input
                                type="text"
                                required
                                minLength={8}
                                placeholder="Set / Reset Password (min 8 chars)"
                                value={accountForm.data.password}
                                onChange={(e) =>
                                    accountForm.setData(
                                        "password",
                                        e.target.value,
                                    )
                                }
                                className="h-10 w-64 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-dark-blue focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={accountForm.processing}
                                className="h-10 px-5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold transition"
                            >
                                {dispatcher.user
                                    ? "Reset Password"
                                    : "Create Login Account"}
                            </button>
                        </form>
                    </div>
                )}

                {/* 1. Dispatcher Payment Agreements (Effective-Dated History, Separate from Driver Pay) */}
                <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                    <div className="bg-dark-blue px-6 py-4">
                        <h3 className="text-sm font-bold text-white">
                            Dispatcher Payment Agreements (Effective-Dated
                            History)
                        </h3>
                        <p className="text-[11px] text-white/75">
                            Strictly separate from driver earnings and WFT
                            service fees. Updating pay saves a new
                            effective-dated record without recalculating
                            completed settlements.
                        </p>
                    </div>
                    <div className="p-6 space-y-5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                payForm.post(
                                    route(
                                        "admin.dispatchers.payment-agreements.store",
                                        dispatcher.id,
                                    ),
                                    {
                                        forceFormData: true,
                                        onSuccess: () =>
                                            payForm.reset(
                                                "rate_amount",
                                                "notes",
                                                "agreement_file",
                                            ),
                                    },
                                );
                            }}
                            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                        >
                            <select
                                value={payForm.data.payment_method}
                                onChange={(e) =>
                                    payForm.setData(
                                        "payment_method",
                                        e.target.value,
                                    )
                                }
                                className={INPUT_BASE}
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
                                required
                                type="number"
                                step="0.01"
                                placeholder="New Rate / Amount *"
                                value={payForm.data.rate_amount}
                                onChange={(e) =>
                                    payForm.setData(
                                        "rate_amount",
                                        e.target.value,
                                    )
                                }
                                className={INPUT_BASE}
                            />
                            <select
                                value={payForm.data.payment_frequency}
                                onChange={(e) =>
                                    payForm.setData(
                                        "payment_frequency",
                                        e.target.value,
                                    )
                                }
                                className={INPUT_BASE}
                            >
                                <option value="Weekly">Weekly</option>
                                <option value="Bi-Weekly">Bi-Weekly</option>
                                <option value="Monthly">Monthly</option>
                                <option value="Per Load">Per Load</option>
                            </select>
                            <input
                                required
                                type="date"
                                value={payForm.data.effective_date}
                                onChange={(e) =>
                                    payForm.setData(
                                        "effective_date",
                                        e.target.value,
                                    )
                                }
                                className={INPUT_BASE}
                            />
                            <input
                                type="file"
                                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                                onChange={(e) =>
                                    payForm.setData(
                                        "agreement_file",
                                        e.target.files?.[0] || null,
                                    )
                                }
                                className="h-10 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-[11px] text-slate-700"
                            />
                            <button
                                type="submit"
                                disabled={payForm.processing}
                                className="h-10 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold border-b-[3px] border-vivid-red"
                            >
                                Save Effective-Dated Rate
                            </button>
                        </form>

                        {dispatcher.payment_agreements?.length > 0 && (
                            <div className="space-y-2 text-xs">
                                {dispatcher.payment_agreements.map(
                                    (ag: any) => (
                                        <div
                                            key={ag.id}
                                            className="p-3.5 rounded-2xl border border-slate-200 flex flex-wrap justify-between gap-2"
                                        >
                                            <div className="text-slate-900">
                                                <strong className="text-slate-900">
                                                    {paymentMethods[
                                                        ag.payment_method
                                                    ] || ag.payment_method}
                                                </strong>{" "}
                                                &bull;{" "}
                                                <strong>
                                                    {ag.rate_amount}
                                                </strong>{" "}
                                                ({ag.payment_frequency})
                                                {ag.effective_date && (
                                                    <span className="text-slate-500">
                                                        {" "}
                                                        &bull; Effective:{" "}
                                                        {ag.effective_date}
                                                    </span>
                                                )}
                                                {ag.effective_end_date && (
                                                    <span className="text-slate-400">
                                                        {" "}
                                                        to{" "}
                                                        {ag.effective_end_date}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {ag.agreement_google_drive_url && (
                                                    <a
                                                        href={
                                                            ag.agreement_google_drive_url
                                                        }
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-dark-blue font-bold underline"
                                                    >
                                                        Drive Agreement
                                                    </a>
                                                )}
                                                <span
                                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${ag.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                                                >
                                                    {ag.is_active
                                                        ? "Active"
                                                        : "Historical"}
                                                </span>
                                            </div>
                                        </div>
                                    ),
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* 2. Assignments (Historical — Never Deleted) */}
                <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                    <div className="bg-dark-blue px-6 py-4">
                        <h3 className="text-sm font-bold text-white">
                            Vehicle &amp; Driver Assignments (History Preserved)
                        </h3>
                    </div>
                    <div className="p-6 space-y-5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                assignForm.post(
                                    route(
                                        "admin.dispatchers.assignments.store",
                                        dispatcher.id,
                                    ),
                                    {
                                        onSuccess: () =>
                                            assignForm.reset(
                                                "vehicle_id",
                                                "driver_id",
                                                "reason",
                                            ),
                                    },
                                );
                            }}
                            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                        >
                            <select
                                value={assignForm.data.assignment_scope}
                                onChange={(e) =>
                                    assignForm.setData(
                                        "assignment_scope",
                                        e.target.value,
                                    )
                                }
                                className={INPUT_BASE}
                            >
                                {Object.entries(assignmentScopes).map(
                                    ([k, lbl]) => (
                                        <option key={k} value={k}>
                                            {lbl}
                                        </option>
                                    ),
                                )}
                            </select>
                            <select
                                value={assignForm.data.company_id}
                                onChange={(e) =>
                                    assignForm.setData(
                                        "company_id",
                                        e.target.value,
                                    )
                                }
                                className={INPUT_BASE}
                            >
                                <option value="">
                                    Select Company (Optional)
                                </option>
                                {companies.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.legal_name}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={assignForm.data.vehicle_id}
                                onChange={(e) =>
                                    assignForm.setData(
                                        "vehicle_id",
                                        e.target.value,
                                    )
                                }
                                className={INPUT_BASE}
                            >
                                <option value="">
                                    Select Vehicle (Optional)
                                </option>
                                {vehicles.map((v) => (
                                    <option key={v.id} value={v.id}>
                                        {v.vehicle_uid} — {v.year} {v.make}{" "}
                                        {v.model}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={assignForm.data.driver_id}
                                onChange={(e) =>
                                    assignForm.setData(
                                        "driver_id",
                                        e.target.value,
                                    )
                                }
                                className={INPUT_BASE}
                            >
                                <option value="">
                                    Select Driver (Optional)
                                </option>
                                {drivers.map((d) => (
                                    <option key={d.id} value={d.id}>
                                        {d.full_legal_name} ({d.driver_uid})
                                    </option>
                                ))}
                            </select>
                            <input
                                placeholder="Reason / Notes"
                                value={assignForm.data.reason}
                                onChange={(e) =>
                                    assignForm.setData("reason", e.target.value)
                                }
                                className={INPUT_BASE}
                            />
                            <button
                                type="submit"
                                disabled={assignForm.processing}
                                className="h-10 rounded-xl bg-vivid-red text-white font-bold"
                            >
                                + Add Assignment
                            </button>
                        </form>

                        {dispatcher.assignments?.length > 0 && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                            <th className="py-2 pr-3">Scope</th>
                                            <th className="py-2 pr-3">
                                                Company / Vehicle / Driver
                                            </th>
                                            <th className="py-2 pr-3">
                                                Assigned
                                            </th>
                                            <th className="py-2 pr-3">Ended</th>
                                            <th className="py-2 text-right">
                                                Action
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {dispatcher.assignments.map(
                                            (a: any) => (
                                                <tr key={a.id}>
                                                    <td className="py-2.5 pr-3 font-bold text-dark-blue">
                                                        {assignmentScopes[
                                                            a.assignment_scope
                                                        ] || a.assignment_scope}
                                                    </td>
                                                    <td className="py-2.5 pr-3 text-slate-700">
                                                        {a.company
                                                            ?.legal_name || "—"}
                                                        {a.vehicle &&
                                                            ` • Vehicle: ${a.vehicle.vehicle_uid}`}
                                                        {a.driver &&
                                                            ` • Driver: ${a.driver.full_legal_name}`}
                                                    </td>
                                                    <td className="py-2.5 pr-3">
                                                        {new Date(
                                                            a.assigned_at,
                                                        ).toLocaleDateString()}
                                                    </td>
                                                    <td className="py-2.5 pr-3">
                                                        {a.unassigned_at ? (
                                                            new Date(
                                                                a.unassigned_at,
                                                            ).toLocaleDateString()
                                                        ) : (
                                                            <span className="text-emerald-600 font-bold">
                                                                Active
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-2.5 text-right">
                                                        {!a.unassigned_at && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    endAssignment(
                                                                        a.id,
                                                                    )
                                                                }
                                                                className="text-vivid-red font-bold hover:underline"
                                                            >
                                                                End Assignment
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            ),
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>

                {/* 3. Admin-Controlled Permissions */}
                <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                    <div className="bg-dark-blue px-6 py-4">
                        <h3 className="text-sm font-bold text-white">
                            Access Management &amp; Permissions (Admin
                            Controlled)
                        </h3>
                    </div>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            permForm.patch(
                                route(
                                    "admin.dispatchers.permissions",
                                    dispatcher.id,
                                ),
                            );
                        }}
                        className="p-6 space-y-4 text-xs"
                    >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                    Management Level
                                </label>
                                <select
                                    disabled={!canManagePermissions}
                                    value={permForm.data.management_level}
                                    onChange={(e) => {
                                        const lv = e.target.value;
                                        permForm.setData({
                                            ...permForm.data,
                                            management_level: lv,
                                            permissions:
                                                lv === "custom"
                                                    ? permForm.data.permissions
                                                    : managementLevels[lv]
                                                          ?.default_permissions ||
                                                      [],
                                        });
                                    }}
                                    className={INPUT_BASE}
                                >
                                    {Object.entries(managementLevels).map(
                                        ([k, cfg]) => (
                                            <option key={k} value={k}>
                                                {cfg.label}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                    Account Status
                                </label>
                                <select
                                    disabled={!canManagePermissions}
                                    value={permForm.data.status}
                                    onChange={(e) =>
                                        permForm.setData(
                                            "status",
                                            e.target.value,
                                        )
                                    }
                                    className={INPUT_BASE}
                                >
                                    <option value="Active">Active</option>
                                    <option value="Inactive">Inactive</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {Object.entries(permissionOptions).map(
                                ([key, label]) => (
                                    <label
                                        key={key}
                                        className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 cursor-pointer font-bold text-slate-800"
                                    >
                                        <input
                                            type="checkbox"
                                            disabled={!canManagePermissions}
                                            checked={permForm.data.permissions.includes(
                                                key,
                                            )}
                                            onChange={() => togglePerm(key)}
                                            className="rounded border-slate-300 text-vivid-red"
                                        />
                                        <span>{label}</span>
                                    </label>
                                ),
                            )}
                        </div>

                        {canManagePermissions && (
                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={permForm.processing}
                                    className="px-6 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold"
                                >
                                    Update Dispatcher Permissions
                                </button>
                            </div>
                        )}
                    </form>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
