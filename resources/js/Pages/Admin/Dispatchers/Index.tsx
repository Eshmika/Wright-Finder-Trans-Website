import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link } from "@inertiajs/react";

interface Props {
    dispatchers: any[];
    managementLevels: Record<string, { label: string }>;
    assignmentScopes: Record<string, string>;
    paymentMethods: Record<string, string>;
    flashSuccess?: string | null;
}

export default function DispatchersIndex({
    dispatchers,
    managementLevels,
    assignmentScopes,
    paymentMethods,
    flashSuccess,
}: Props) {
    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
                            <span>Dispatchers</span>
                            <span className="text-[11px] bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full">
                                {dispatchers.length} Registered
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Manage dispatchers, Admin-controlled access permissions, fleet assignments, and separate effective-dated pay agreements.
                        </p>
                    </div>
                    <Link
                        href={route("admin.registration.dispatcher.create")}
                        className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-sm transition self-start sm:self-auto"
                    >
                        + Register Dispatcher
                    </Link>
                </div>
            }
        >
            <Head title="Dispatchers - Wright Finder Trans" />

            <div className="max-w-7xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="p-6 overflow-x-auto">
                        {dispatchers.length === 0 ? (
                            <div className="py-12 text-center">
                                <p className="text-sm font-bold text-slate-600">No dispatchers registered yet</p>
                                <p className="text-xs text-slate-400 mt-1">
                                    Click “+ Register Dispatcher” above to onboard your first dispatcher.
                                </p>
                            </div>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
                                        <th className="py-3 pr-4">Dispatcher ID</th>
                                        <th className="py-3 pr-4">Name &amp; Contact</th>
                                        <th className="py-3 pr-4">Level &amp; Scope</th>
                                        <th className="py-3 pr-4">Active Pay Rate</th>
                                        <th className="py-3 pr-4">Assignments</th>
                                        <th className="py-3 pr-4">Status</th>
                                        <th className="py-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {dispatchers.map((d) => (
                                        <tr key={d.id} className="hover:bg-slate-50/70">
                                            <td className="py-3.5 pr-4 font-extrabold text-dark-purple whitespace-nowrap">
                                                {d.dispatcher_uid}
                                            </td>
                                            <td className="py-3.5 pr-4">
                                                <div className="font-bold text-slate-900">{d.full_legal_name}</div>
                                                <div className="text-[11px] text-slate-500">{d.email} &bull; {d.phone}</div>
                                            </td>
                                            <td className="py-3.5 pr-4">
                                                <div className="font-bold text-dark-blue">
                                                    {managementLevels[d.management_level]?.label || d.management_level}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {assignmentScopes[d.assignment_scope] || d.assignment_scope}
                                                </div>
                                            </td>
                                            <td className="py-3.5 pr-4">
                                                {d.active_payment_agreement ? (
                                                    <div>
                                                        <strong>{d.active_payment_agreement.rate_amount}</strong>{" "}
                                                        <span className="text-slate-500">
                                                            ({paymentMethods[d.active_payment_agreement.payment_method] || d.active_payment_agreement.payment_method}, {d.active_payment_agreement.payment_frequency})
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400">Not set</span>
                                                )}
                                            </td>
                                            <td className="py-3.5 pr-4 text-slate-700 font-semibold">
                                                {d.active_assignments_count} active
                                            </td>
                                            <td className="py-3.5 pr-4 whitespace-nowrap">
                                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    {d.registration_status}
                                                </span>
                                            </td>
                                            <td className="py-3.5 text-right whitespace-nowrap">
                                                <Link
                                                    href={route("admin.dispatchers.show", d.id)}
                                                    className="px-3.5 py-1.5 rounded-lg bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold"
                                                >
                                                    Manage
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
