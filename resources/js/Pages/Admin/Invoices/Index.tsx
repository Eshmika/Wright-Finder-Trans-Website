import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, useForm } from "@inertiajs/react";
import { useMemo, useState } from "react";

interface Props {
    invoices: any[];
    drivers: any[];
    dispatchers: { id: number; dispatcher_uid: string; full_legal_name: string }[];
    arrangements: Record<string, string>;
    paymentStatuses: string[];
    defaultPayPeriod: {
        period_start_date: string;
        period_end_date: string;
        invoice_date: string;
        payment_due_date: string;
    };
    stats: {
        total: number;
        gross_total: number;
        paid_count: number;
        unpaid_count: number;
    };
    flashSuccess?: string | null;
}

const INPUT_BASE =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-dark-blue focus:outline-none";

function pill(status: string) {
    const map: Record<string, string> = {
        Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Unpaid: "bg-amber-50 text-amber-800 border-amber-200",
        Disputed: "bg-rose-50 text-vivid-red border-rose-200",
        Cancelled: "bg-slate-200 text-slate-600 border-slate-300",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

export default function InvoicesIndex({
    invoices,
    drivers,
    dispatchers,
    arrangements,
    paymentStatuses,
    defaultPayPeriod,
    stats,
    flashSuccess,
}: Props) {
    const [showGenerator, setShowGenerator] = useState(false);
    const [arrangementFilter, setArrangementFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [search, setSearch] = useState("");

    const form = useForm({
        driver_id: "",
        dispatcher_id: "",
        operating_arrangement: "",
        period_start_date: defaultPayPeriod.period_start_date,
        period_end_date: defaultPayPeriod.period_end_date,
        invoice_date: defaultPayPeriod.invoice_date,
        payment_due_date: defaultPayPeriod.payment_due_date,
        starting_odometer: "",
        ending_odometer: "",
        payment_method: "Direct Deposit",
        notes: "",
    });

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return invoices.filter((inv) => {
            if (arrangementFilter && inv.operating_arrangement !== arrangementFilter) return false;
            if (statusFilter && inv.payment_status !== statusFilter) return false;
            if (!q) return true;
            return (
                inv.invoice_number.toLowerCase().includes(q) ||
                (inv.driver?.full_legal_name || "").toLowerCase().includes(q) ||
                (inv.carrier_snapshot?.legal_name || "").toLowerCase().includes(q)
            );
        });
    }, [invoices, arrangementFilter, statusFilter, search]);

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
                            <span>Dynamic Invoices &amp; Settlements</span>
                            <span className="text-[11px] bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full">
                                3 Operating Arrangements
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            One unified invoice system that automatically selects carrier branding, vehicle ownership, and gross-income-first calculations.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowGenerator((v) => !v)}
                        className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-sm self-start sm:self-auto"
                    >
                        {showGenerator ? "Close Generator" : "+ Generate Invoice"}
                    </button>
                </div>
            }
        >
            <Head title="Invoices & Settlements - Wright Finder Trans" />

            <div className="max-w-7xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { label: "Total Invoices", value: stats.total, color: "text-dark-blue" },
                        { label: "Total Gross Volume", value: `$${stats.gross_total.toLocaleString()}`, color: "text-dark-purple" },
                        { label: "Paid Invoices", value: stats.paid_count, color: "text-emerald-600" },
                        { label: "Unpaid Invoices", value: stats.unpaid_count, color: "text-vivid-red" },
                    ].map((k) => (
                        <div key={k.label} className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                            <div className="text-[10px] font-bold uppercase text-slate-400">{k.label}</div>
                            <div className={`text-2xl font-black mt-1 ${k.color}`}>{k.value}</div>
                        </div>
                    ))}
                </div>

                {/* Generator Panel */}
                {showGenerator && (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(route("admin.invoices.store"));
                        }}
                        className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden"
                    >
                        <div className="bg-dark-blue px-6 py-4">
                            <h3 className="text-sm font-bold text-white">Generate Dynamic Driver / Carrier Settlement Invoice</h3>
                            <p className="text-[11px] text-white/75">
                                Pay week defaults to Monday 00:01 AM – Sunday 00:00 (Midnight). Driver &amp; Dispatcher pay are always calculated from Gross Load Income before expenses.
                            </p>
                        </div>
                        <div className="p-6 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                            <div className="sm:col-span-2">
                                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Select Driver *</label>
                                <select required value={form.data.driver_id} onChange={(e) => form.setData("driver_id", e.target.value)} className={INPUT_BASE}>
                                    <option value="">Choose Driver...</option>
                                    {drivers.map((d) => (
                                        <option key={d.id} value={d.id}>
                                            {d.full_legal_name} ({d.driver_uid}){d.company ? ` — ${d.company.legal_name}` : ""}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Operating Arrangement (Blank = Auto-Detect)</label>
                                <select value={form.data.operating_arrangement} onChange={(e) => form.setData("operating_arrangement", e.target.value)} className={INPUT_BASE}>
                                    <option value="">Auto-Detect from Driver / Vehicle / Company</option>
                                    {Object.entries(arrangements).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                                </select>
                            </div>
                            <div><label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Period Start (Mon 00:01 AM) *</label><input required type="date" value={form.data.period_start_date} onChange={(e) => form.setData("period_start_date", e.target.value)} className={INPUT_BASE} /></div>
                            <div><label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Period End (Sun 00:00 Midnight) *</label><input required type="date" value={form.data.period_end_date} onChange={(e) => form.setData("period_end_date", e.target.value)} className={INPUT_BASE} /></div>
                            <div><label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Invoice Date *</label><input required type="date" value={form.data.invoice_date} onChange={(e) => form.setData("invoice_date", e.target.value)} className={INPUT_BASE} /></div>
                            <div><label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Payment Due Date *</label><input required type="date" value={form.data.payment_due_date} onChange={(e) => form.setData("payment_due_date", e.target.value)} className={INPUT_BASE} /></div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Dispatcher (Optional)</label>
                                <select value={form.data.dispatcher_id} onChange={(e) => form.setData("dispatcher_id", e.target.value)} className={INPUT_BASE}>
                                    <option value="">Auto / None</option>
                                    {dispatchers.map((d) => <option key={d.id} value={d.id}>{d.full_legal_name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Payment Method</label>
                                <select value={form.data.payment_method} onChange={(e) => form.setData("payment_method", e.target.value)} className={INPUT_BASE}>
                                    <option value="Direct Deposit">Direct Deposit</option>
                                    <option value="Zelle">Zelle</option>
                                    <option value="Check">Check</option>
                                    <option value="Cash">Cash</option>
                                </select>
                            </div>
                            <div><label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Start Odometer</label><input type="number" value={form.data.starting_odometer} onChange={(e) => form.setData("starting_odometer", e.target.value)} className={INPUT_BASE} /></div>
                            <div><label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">End Odometer</label><input type="number" value={form.data.ending_odometer} onChange={(e) => form.setData("ending_odometer", e.target.value)} className={INPUT_BASE} /></div>
                            <div className="sm:col-span-4 flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setShowGenerator(false)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600">Cancel</button>
                                <button type="submit" disabled={form.processing} className="px-6 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white font-bold border-b-2 border-vivid-red">
                                    {form.processing ? "Generating..." : "Generate Dynamic Invoice"}
                                </button>
                            </div>
                        </div>
                    </form>
                )}

                {/* Invoices List */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="p-5 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Invoice #, Driver, or Carrier..." className={INPUT_BASE} />
                        <select value={arrangementFilter} onChange={(e) => setArrangementFilter(e.target.value)} className={INPUT_BASE}>
                            <option value="">All 3 Operating Arrangements</option>
                            {Object.entries(arrangements).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                        </select>
                        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={INPUT_BASE}>
                            <option value="">All Payment Statuses</option>
                            {paymentStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>

                    <div className="p-5 overflow-x-auto text-xs">
                        {filtered.length === 0 ? (
                            <p className="py-10 text-center text-slate-400">No invoices found.</p>
                        ) : (
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                                        <th className="py-2.5 pr-3">Invoice #</th>
                                        <th className="py-2.5 pr-3">Carrier Branding</th>
                                        <th className="py-2.5 pr-3">Driver</th>
                                        <th className="py-2.5 pr-3">Pay Period</th>
                                        <th className="py-2.5 pr-3">Gross Income</th>
                                        <th className="py-2.5 pr-3">Final Settlement</th>
                                        <th className="py-2.5 pr-3">Status</th>
                                        <th className="py-2.5 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filtered.map((inv) => (
                                        <tr key={inv.id} className="hover:bg-slate-50">
                                            <td className="py-3 pr-3 font-extrabold text-dark-blue whitespace-nowrap">{inv.invoice_number}</td>
                                            <td className="py-3 pr-3">
                                                <div className="font-bold text-slate-900">{inv.carrier_snapshot?.legal_name}</div>
                                                <div className="text-[10px] text-slate-500">{arrangements[inv.operating_arrangement]}</div>
                                            </td>
                                            <td className="py-3 pr-3 font-semibold text-slate-800">{inv.driver?.full_legal_name}</td>
                                            <td className="py-3 pr-3 whitespace-nowrap text-slate-600">{inv.period_start_date} – {inv.period_end_date}</td>
                                            <td className="py-3 pr-3 font-bold">${inv.gross_income}</td>
                                            <td className="py-3 pr-3 font-black text-emerald-700">${inv.final_driver_settlement}</td>
                                            <td className="py-3 pr-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${pill(inv.payment_status)}`}>{inv.payment_status}</span></td>
                                            <td className="py-3 text-right">
                                                <Link href={route("admin.invoices.show", inv.id)} className="px-3.5 py-1.5 rounded-lg bg-dark-blue text-white font-bold">
                                                    Open / PDF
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
