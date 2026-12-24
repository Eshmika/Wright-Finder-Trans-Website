import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, useForm } from "@inertiajs/react";
import { useState } from "react";

interface Props {
    invoice: any;
    arrangementLabels: Record<string, string>;
    paymentStatuses: string[];
    shareUrl: string;
    isPublicView?: boolean;
    backUrl?: string;
    flashSuccess?: string | null;
}

export default function InvoiceShow({
    invoice,
    arrangementLabels,
    paymentStatuses,
    shareUrl,
    isPublicView = false,
    backUrl,
    flashSuccess,
}: Props) {
    const [copied, setCopied] = useState(false);

    const payForm = useForm({
        payment_status: invoice.payment_status || "Unpaid",
        payment_method: invoice.payment_method || "Direct Deposit",
        pay_date: invoice.pay_date || new Date().toISOString().slice(0, 10),
        payment_reference: invoice.payment_reference || "",
    });

    const carrier = invoice.carrier_snapshot || {};
    const loads = invoice.loads_snapshot || [];
    const credits = invoice.credits_snapshot || [];
    const expenses = invoice.expenses_snapshot || [];
    const deductions = invoice.deductions_snapshot || [];

    const totalWeight = loads.reduce((s: number, l: any) => s + Number(l.weight_lbs || 0), 0);
    const totalMiles = loads.reduce((s: number, l: any) => s + Number(l.net_miles || 0), 0);

    const handleShare = () => {
        navigator.clipboard?.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };

    const handlePrintPdf = () => {
        window.print();
    };

    const content = (
        <div className="max-w-6xl mx-auto space-y-5 print:max-w-none print:space-y-3">
            {flashSuccess && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 print:hidden">
                    {flashSuccess}
                </div>
            )}

            {/* Printable Dynamic Invoice Sheet */}
            <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden print:border-0 print:shadow-none print:rounded-none">
                {/* Dynamic Top Carrier Branding Banner (Changes automatically per Operating Arrangement!) */}
                <div className="px-6 py-5 border-b-4 border-vivid-red flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white">
                    <div className="flex items-center gap-4">
                        {carrier.logo_url ? (
                            <img
                                src={carrier.logo_url}
                                alt={carrier.legal_name}
                                className="h-14 w-auto object-contain rounded-xl border border-slate-100 p-1"
                            />
                        ) : (
                            <div className="h-14 w-14 rounded-2xl bg-dark-blue text-white font-black text-xl flex items-center justify-center">
                                {(carrier.legal_name || "C").charAt(0)}
                            </div>
                        )}
                        <div>
                            <h1 className="text-xl font-black tracking-tight text-dark-blue uppercase">
                                {carrier.legal_name}
                            </h1>
                            {carrier.dba_name && (
                                <p className="text-xs font-bold text-vivid-red uppercase tracking-wider">
                                    {carrier.dba_name}
                                </p>
                            )}
                            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-dark-blue/10 text-dark-blue text-[10px] font-bold">
                                {arrangementLabels[invoice.operating_arrangement] || invoice.operating_arrangement}
                            </span>
                        </div>
                    </div>

                    <div className="text-xs text-slate-700 sm:text-right space-y-0.5">
                        <div>{carrier.address}</div>
                        <div className="font-semibold">{carrier.phone} &bull; {carrier.email}</div>
                        <div className="font-extrabold text-dark-blue">
                            USDOT: {carrier.usdot_number}
                            {carrier.mc_number ? ` • MC: ${carrier.mc_number}` : ""}
                        </div>
                    </div>
                </div>

                <div className="p-6 space-y-5 text-xs text-slate-800">
                    {/* 1. Carrier & Vehicle Ownership Separation Banner */}
                    <div className="rounded-2xl border border-slate-200 overflow-hidden">
                        <div className="bg-dark-blue px-4 py-2 text-xs font-extrabold text-white flex justify-between">
                            <span>Carrier &amp; Vehicle Ownership Details</span>
                            <span>Invoice #: {invoice.invoice_number}</span>
                        </div>
                        <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50/50">
                            <div>
                                <div className="text-[10px] font-bold uppercase text-slate-400">Operating Carrier Authority</div>
                                <div className="font-extrabold text-dark-blue">{carrier.legal_name}</div>
                                <div className="text-[11px] text-slate-500">USDOT #{carrier.usdot_number}{carrier.mc_number ? ` / MC #${carrier.mc_number}` : ""}</div>
                            </div>
                            <div>
                                <div className="text-[10px] font-bold uppercase text-slate-400">Vehicle Owner (Separate Record)</div>
                                <div className="font-extrabold text-dark-purple">{invoice.vehicle_owner_label}</div>
                                {invoice.vehicle && (
                                    <div className="text-[11px] text-slate-500">
                                        {invoice.vehicle.unit_number || invoice.vehicle.vehicle_uid} — {invoice.vehicle.year} {invoice.vehicle.make} {invoice.vehicle.model}
                                    </div>
                                )}
                            </div>
                            <div>
                                <div className="text-[10px] font-bold uppercase text-slate-400">Dispatch Service Provider</div>
                                <div className="font-extrabold text-slate-900">Wright Finder Trans LLC</div>
                                <div className="text-[11px] text-slate-500">
                                    Dispatch Fee: {invoice.wft_dispatching_pricing_type === "flat_fee" ? `$${invoice.wft_dispatching_rate}` : `${invoice.wft_dispatching_rate}% of Gross`}
                                    {invoice.dispatcher ? ` • Dispatcher: ${invoice.dispatcher.full_legal_name}` : ""}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 2. Driver & Invoice Information */}
                    <div className="rounded-2xl border border-slate-200 overflow-hidden">
                        <div className="bg-dark-blue px-4 py-2 text-xs font-extrabold text-white">
                            Driver &amp; Invoice Information
                        </div>
                        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                            <div>
                                <div className="font-black text-sm text-dark-blue">{invoice.driver?.full_legal_name}</div>
                                <div className="text-[11px] text-slate-600">{invoice.driver?.address}</div>
                                <div className="text-[11px] text-slate-500">{invoice.driver?.phone}</div>
                            </div>
                            <div className="space-y-1">
                                <div><span className="text-slate-400">Driver ID:</span> <strong>{invoice.driver?.driver_uid}</strong></div>
                                <div><span className="text-slate-400">Date of Hire:</span> <strong>{invoice.driver?.hire_date || "—"}</strong></div>
                            </div>
                            <div className="space-y-1">
                                <div><span className="text-slate-400">Pay Period:</span> <strong>{invoice.period_start_date} – {invoice.period_end_date}</strong></div>
                                <div className="text-[10px] text-slate-500">Mon {invoice.period_start_time} to Sun {invoice.period_end_time}</div>
                                <div><span className="text-slate-400">Invoice Date:</span> <strong>{invoice.invoice_date}</strong></div>
                                <div><span className="text-slate-400">Due Date:</span> <strong className="text-vivid-red">{invoice.payment_due_date}</strong></div>
                            </div>
                            <div className="space-y-1">
                                <div><span className="text-slate-400">Driver Agreement:</span> <strong>{invoice.driver_payment_method === "percentage_of_load" ? `${invoice.driver_rate}% of Gross` : `$${invoice.driver_rate} (${invoice.driver_payment_method})`}</strong></div>
                                <div><span className="text-slate-400">Carrier %:</span> <strong>{invoice.company_carrier_percent}%</strong></div>
                                <div><span className="text-slate-400">WFT Dispatching:</span> <strong>{invoice.wft_dispatching_pricing_type === "flat_fee" ? `$${invoice.wft_dispatching_rate}` : `${invoice.wft_dispatching_rate}%`}</strong></div>
                                {Number(invoice.dispatcher_rate) > 0 && (
                                    <div><span className="text-slate-400">Dispatcher Pay:</span> <strong>{invoice.dispatcher_rate}{invoice.dispatcher_payment_method === "percentage_of_load" ? "% of Gross" : "$"}</strong></div>
                                )}
                            </div>
                            <div className="space-y-1">
                                <div><span className="text-slate-400">Starting Odom:</span> <strong>{invoice.starting_odometer ?? "—"}</strong></div>
                                <div><span className="text-slate-400">Ending Odom:</span> <strong>{invoice.ending_odometer ?? "—"}</strong></div>
                                <div><span className="text-slate-400">Pay Date:</span> <strong>{invoice.pay_date || "Pending"}</strong></div>
                            </div>
                        </div>
                    </div>

                    {/* 3. Load & Delivery Details Table */}
                    <div className="rounded-2xl border border-slate-200 overflow-hidden">
                        <div className="bg-dark-blue px-4 py-2 text-xs font-extrabold text-white">
                            Load &amp; Delivery Details (Gross Load Income Basis)
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-[11px]">
                                <thead className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold">
                                    <tr>
                                        <th className="py-2 px-3">Load ID</th>
                                        <th className="py-2 px-3">Pickup</th>
                                        <th className="py-2 px-3">Drop-off</th>
                                        <th className="py-2 px-3">Truck / Trailer</th>
                                        <th className="py-2 px-3">Weight</th>
                                        <th className="py-2 px-3">Miles</th>
                                        <th className="py-2 px-3">Gross Load Price</th>
                                        <th className="py-2 px-3">$/Mile</th>
                                        <th className="py-2 px-3">Disp %</th>
                                        <th className="py-2 px-3">Dry-Run</th>
                                        <th className="py-2 px-3 text-right">Gross Driver Pay</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {loads.length === 0 ? (
                                        <tr><td colSpan={11} className="py-4 text-center text-slate-400">No loads in this pay period.</td></tr>
                                    ) : loads.map((l: any, i: number) => (
                                        <tr key={i}>
                                            <td className="py-2.5 px-3 font-extrabold text-dark-blue">{l.load_uid}<div className="text-[9px] text-slate-400">{l.status}</div></td>
                                            <td className="py-2.5 px-3"><div>{l.pickup_at}</div><div className="font-semibold">{l.pickup_location}</div></td>
                                            <td className="py-2.5 px-3"><div>{l.dropoff_at}</div><div className="font-semibold">{l.dropoff_location}</div></td>
                                            <td className="py-2.5 px-3">{l.truck_uid} / {l.trailer_uid}</td>
                                            <td className="py-2.5 px-3">{l.weight_lbs ? Number(l.weight_lbs).toLocaleString() : "—"}</td>
                                            <td className="py-2.5 px-3">{Number(l.net_miles || 0).toFixed(2)}</td>
                                            <td className="py-2.5 px-3 font-bold">${Number(l.load_price).toFixed(2)}</td>
                                            <td className="py-2.5 px-3">${Number(l.price_per_mile || 0).toFixed(2)}</td>
                                            <td className="py-2.5 px-3">{l.dispatching_rate_label}</td>
                                            <td className="py-2.5 px-3">${Number(l.dry_run_amount || 0).toFixed(2)}</td>
                                            <td className="py-2.5 px-3 text-right font-extrabold text-dark-blue">${Number(l.driver_gross_pay).toFixed(2)}</td>
                                        </tr>
                                    ))}
                                    <tr className="bg-blue-50/70 font-extrabold border-t-2 border-dark-blue/20">
                                        <td colSpan={4} className="py-2.5 px-3 text-dark-blue">Total Loads ({loads.length})</td>
                                        <td className="py-2.5 px-3">{totalWeight.toLocaleString()}</td>
                                        <td className="py-2.5 px-3">{totalMiles.toFixed(2)}</td>
                                        <td className="py-2.5 px-3">${Number(invoice.gross_income).toFixed(2)}</td>
                                        <td colSpan={3}></td>
                                        <td className="py-2.5 px-3 text-right text-dark-blue">${Number(invoice.driver_earnings).toFixed(2)}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* 4. Reimbursements & Credits */}
                    <div className="rounded-2xl border border-slate-200 overflow-hidden">
                        <div className="bg-dark-blue px-4 py-2 text-xs font-extrabold text-white">Reimbursements &amp; Credits</div>
                        <div className="p-3">
                            {credits.length === 0 ? <p className="text-slate-400 text-center py-2">No credits or reimbursements in this period.</p> : (
                                <table className="w-full text-left text-[11px]">
                                    <thead><tr className="text-slate-400 border-b"><th className="py-1.5">Date</th><th>Description</th><th>Category</th><th className="text-right">Amount</th></tr></thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {credits.map((c: any, i: number) => (
                                            <tr key={i}><td className="py-2">{c.date}</td><td className="font-semibold">{c.description}</td><td>{c.category}</td><td className="text-right font-bold text-emerald-700">${Number(c.amount).toFixed(2)}</td></tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>

                    {/* 5. Fuel & Other Expenses (Tracked Separately — NEVER subtracted before gross % calculation!) */}
                    <div className="rounded-2xl border border-slate-200 overflow-hidden">
                        <div className="bg-dark-blue px-4 py-2 text-xs font-extrabold text-white flex justify-between">
                            <span>Fuel &amp; Other Expenses (Tracked Separately from Gross Pay Basis)</span>
                            <span>Total Fuel: ${Number(invoice.total_fuel_expenses).toFixed(2)}</span>
                        </div>
                        <div className="p-3">
                            {expenses.length === 0 ? <p className="text-slate-400 text-center py-2">No fuel or vehicle expenses recorded in this period.</p> : (
                                <table className="w-full text-left text-[11px]">
                                    <thead><tr className="text-slate-400 border-b"><th className="py-1.5">Date</th><th>Amount</th><th>Location / GPS</th><th>Category</th><th>Who Paid</th><th className="text-right">Receipt</th></tr></thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {expenses.map((e: any, i: number) => (
                                            <tr key={i}>
                                                <td className="py-2">{e.date}</td>
                                                <td className="font-bold">${Number(e.amount).toFixed(2)}</td>
                                                <td>{e.location}{e.gps ? ` (GPS: ${e.gps})` : ""}</td>
                                                <td>{e.category}</td>
                                                <td>{e.who_paid}</td>
                                                <td className="text-right">{e.receipt_url ? <a href={e.receipt_url} target="_blank" rel="noreferrer" className="text-dark-blue underline font-bold">Drive</a> : "—"}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>

                    {/* 6. Payment & Deductions + Financial Summary */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        <div className="rounded-2xl border border-slate-200 overflow-hidden">
                            <div className="bg-dark-blue px-4 py-2 text-xs font-extrabold text-white">Payment &amp; Authorized Deductions</div>
                            <div className="p-4 grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <div><span className="text-slate-400">Payment Status:</span> <strong className={invoice.payment_status === "Paid" ? "text-emerald-700" : "text-vivid-red"}>{invoice.payment_status}</strong></div>
                                    <div><span className="text-slate-400">Method:</span> <strong>{invoice.payment_method || "—"}</strong></div>
                                    <div><span className="text-slate-400">Pay Date:</span> <strong>{invoice.pay_date || "—"}</strong></div>
                                    <div><span className="text-slate-400">Reference #:</span> <strong>{invoice.payment_reference || "—"}</strong></div>
                                </div>
                                <div className="space-y-1.5 border-l border-slate-200 pl-4">
                                    <div className="font-bold text-dark-blue">Authorized Deductions</div>
                                    {deductions.length === 0 ? <div className="text-slate-400">None</div> : deductions.map((d: any, i: number) => (
                                        <div key={i} className="flex justify-between"><span>{d.description}</span><strong>${Number(d.amount).toFixed(2)}</strong></div>
                                    ))}
                                    <div className="flex justify-between pt-1.5 border-t border-slate-200 font-extrabold"><span>Total Deductions:</span><span>${Number(invoice.total_deductions).toFixed(2)}</span></div>
                                    <div className="flex justify-between text-slate-600"><span>Cash Advances:</span><span>${Number(invoice.cash_advances).toFixed(2)}</span></div>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-slate-200 overflow-hidden">
                            <div className="bg-dark-blue px-4 py-2 text-xs font-extrabold text-white">Financial Summary (Calculated from Gross Income)</div>
                            <div className="p-4 space-y-1.5">
                                <div className="flex justify-between"><span>Total Gross Load Income (Base):</span><strong className="text-slate-900">${Number(invoice.gross_income).toFixed(2)}</strong></div>
                                <div className="flex justify-between"><span>Driver Earnings (From Gross Income):</span><strong className="text-emerald-700">${Number(invoice.driver_earnings).toFixed(2)}</strong></div>
                                {Number(invoice.dispatcher_earnings) > 0 && (
                                    <div className="flex justify-between"><span>Dispatcher Earnings (From Gross Income — Separate):</span><strong className="text-dark-purple">${Number(invoice.dispatcher_earnings).toFixed(2)}</strong></div>
                                )}
                                <div className="flex justify-between"><span>WFT Dispatching / Service Earnings (Separate):</span><strong className="text-dark-blue">${Number(invoice.wft_earnings).toFixed(2)}</strong></div>
                                {invoice.operating_arrangement === "external_carrier_own_authority" && (
                                    <div className="flex justify-between"><span>{carrier.legal_name} Carrier Earnings (Separate):</span><strong>${Number(invoice.company_earnings).toFixed(2)}</strong></div>
                                )}
                                <div className="flex justify-between text-slate-600"><span>Total Fuel Expenses (Tracked Separately):</span><span>${Number(invoice.total_fuel_expenses).toFixed(2)}</span></div>
                                {Number(invoice.total_other_expenses) > 0 && (
                                    <div className="flex justify-between text-slate-600"><span>Other Vehicle Expenses:</span><span>${Number(invoice.total_other_expenses).toFixed(2)}</span></div>
                                )}
                                <div className="flex justify-between text-emerald-700"><span>Total Reimbursements &amp; Credits:</span><strong>+${Number(invoice.total_credits).toFixed(2)}</strong></div>
                                <div className="flex justify-between text-vivid-red"><span>Total Authorized Deductions:</span><strong>-${Number(invoice.total_deductions).toFixed(2)}</strong></div>

                                <div className="mt-3 pt-2 flex items-center justify-between bg-dark-blue text-white rounded-xl overflow-hidden">
                                    <span className="px-4 py-2.5 font-extrabold text-xs">Final Driver Take-Home Pay:</span>
                                    <span className="px-5 py-2.5 bg-vivid-red font-black text-base">${Number(invoice.final_driver_settlement).toFixed(2)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Footer Action Bar */}
                    <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 print:hidden">
                        <div className="flex items-center gap-3">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${invoice.payment_status === "Paid" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-800 border-amber-200"}`}>
                                Payment Status: {invoice.payment_status}
                            </span>
                            {backUrl && (
                                <Link href={backUrl} className="text-xs font-bold text-dark-blue underline">&larr; Back to Portal</Link>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button type="button" onClick={handlePrintPdf} className="px-4 py-2 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold">
                                Download PDF
                            </button>
                            <button type="button" onClick={handleShare} className="px-4 py-2 rounded-xl bg-dark-purple hover:bg-purple text-white text-xs font-bold">
                                {copied ? "✓ Share Link Copied!" : "Share Invoice"}
                            </button>
                            <button type="button" onClick={handlePrintPdf} className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold">
                                Print Invoice
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Admin Payment Status Update Panel (Hidden on Print & Public Share) */}
            {!isPublicView && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        payForm.patch(route("admin.invoices.payment", invoice.id));
                    }}
                    className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs print:hidden"
                >
                    <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Status</label>
                        <select value={payForm.data.payment_status} onChange={(e) => payForm.setData("payment_status", e.target.value)} className="h-10 w-full rounded-xl border border-slate-300 px-3 text-xs text-slate-800">
                            {paymentStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Method</label>
                        <input value={payForm.data.payment_method} onChange={(e) => payForm.setData("payment_method", e.target.value)} className="h-10 w-full rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Pay Date</label>
                        <input type="date" value={payForm.data.pay_date} onChange={(e) => payForm.setData("pay_date", e.target.value)} className="h-10 w-full rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Reference #</label>
                        <input placeholder="TRX-2026-..." value={payForm.data.payment_reference} onChange={(e) => payForm.setData("payment_reference", e.target.value)} className="h-10 w-full rounded-xl border border-slate-300 px-3 text-xs text-slate-800" />
                    </div>
                    <button type="submit" disabled={payForm.processing} className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                        Save Payment Info
                    </button>
                </form>
            )}
        </div>
    );

    if (isPublicView) {
        return (
            <div className="min-h-screen bg-slate-100 py-6 px-4 font-poppins print:bg-white print:p-0">
                <Head title={`Invoice ${invoice.invoice_number}`} />
                {content}
            </div>
        );
    }

    return (
        <AuthenticatedLayout
            header={
                <div className="flex items-center justify-between w-full">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">Invoice {invoice.invoice_number}</h2>
                        <p className="text-xs text-slate-500">{arrangementLabels[invoice.operating_arrangement]}</p>
                    </div>
                    <Link href={route("admin.invoices.index")} className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700">
                        &larr; All Invoices
                    </Link>
                </div>
            }
        >
            <Head title={`Invoice ${invoice.invoice_number} - Wright Finder Trans`} />
            {content}
        </AuthenticatedLayout>
    );
}
