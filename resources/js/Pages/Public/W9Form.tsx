import InteractiveW9Form, {
    emptyW9Data,
    W9FormData,
} from "@/Components/W9/InteractiveW9Form";
import { Head, useForm } from "@inertiajs/react";

interface Props {
    expired: boolean;
    w9: any;
    company: any;
    flashSuccess?: string | null;
}

export default function PublicW9Form({
    expired,
    w9,
    company,
    flashSuccess,
}: Props) {
    const isLocked = w9.status === "Submitted" || w9.status === "Approved";

    const { data, setData, post, processing, errors } = useForm<W9FormData>(
        emptyW9Data({
            line1_name: w9.line1_name || company?.legal_name || "",
            line2_business_name: w9.line2_business_name || company?.dba_name || "",
            tax_classification: w9.tax_classification || "llc",
            llc_tax_code: w9.llc_tax_code || "",
            other_tax_description: w9.other_tax_description || "",
            has_foreign_partners: Boolean(w9.has_foreign_partners),
            exempt_payee_code: w9.exempt_payee_code || "",
            fatca_exemption_code: w9.fatca_exemption_code || "",
            address_line: w9.address_line || company?.address || "",
            city_state_zip: w9.city_state_zip || "",
            requester_name_address: w9.requester_name_address || "",
            account_numbers: w9.account_numbers || "",
            tin_type: w9.tin_type === "ssn" ? "ssn" : "ein",
            ssn_digits: w9.ssn_digits || "",
            ein_digits: w9.ein_digits || "",
            signature_type: w9.signature_type === "type" ? "type" : "draw",
            signature_data: w9.signature_data || "",
            signature_typed_name: w9.signature_typed_name || "",
            signed_date: w9.signed_date || new Date().toISOString().slice(0, 10),
        }),
    );

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route("public.w9.submit", w9.token), {
            preserveScroll: true,
        });
    };

    return (
        <div className="min-h-screen bg-slate-100 font-poppins py-8 px-4">
            <Head title={`Form W-9 — ${company?.legal_name || "Wright Finder Trans"}`} />

            <div className="max-w-4xl mx-auto space-y-5">
                {/* Branded WFT Header */}
                <div className="bg-vivid-red text-white rounded-3xl p-5 sm:p-6 shadow-md flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="bg-white p-1.5 rounded-xl shadow">
                            <img src="/storage/images/logo.webp" alt="Wright Finder Trans" className="h-9 w-auto object-contain" />
                        </div>
                        <div>
                            <div className="text-sm font-black uppercase tracking-wider">
                                Wright Finder Trans LLC
                            </div>
                            <div className="text-xs text-white/90">
                                Digital Form W-9 (Rev. March 2024) — Complete &amp; E-Sign
                            </div>
                        </div>
                    </div>
                    {company && (
                        <div className="text-right">
                            <div className="text-xs font-extrabold">{company.legal_name}</div>
                            <span className="inline-block text-[10px] font-bold bg-black/25 px-2.5 py-0.5 rounded-full mt-0.5">
                                {company.company_uid}
                            </span>
                        </div>
                    )}
                </div>

                {expired ? (
                    <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center shadow-sm">
                        <h1 className="text-lg font-extrabold text-slate-900">Signing Link Expired</h1>
                        <p className="text-xs text-slate-500 mt-2">
                            This Form W-9 signing link has expired. Please contact Wright Finder Trans LLC to request a new link.
                        </p>
                    </div>
                ) : (
                    <>
                        {flashSuccess && (
                            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                                ✓ {flashSuccess}
                            </div>
                        )}

                        {w9.status === "Rejected" && w9.admin_notes && (
                            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                                <strong>Correction Requested by Wright Finder Trans Admin:</strong> {w9.admin_notes}
                                <div className="text-[11px] text-rose-700 mt-1">
                                    Please update the details below, re-sign, and submit again.
                                </div>
                            </div>
                        )}

                        {w9.status === "Submitted" && (
                            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
                                Status: <strong>Submitted — Pending Admin Review</strong>. Your signed Form W-9 has been received and saved securely. Once Wright Finder Trans Admin approves it, the final A4 PDF will be archived to your company compliance records.
                            </div>
                        )}

                        {w9.status === "Approved" && (
                            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <strong>✓ Form W-9 Approved!</strong> Approved and archived as an official A4 PDF in Google Drive.
                                </div>
                                {w9.google_drive_url && (
                                    <a
                                        href={w9.google_drive_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="px-4 py-1.5 rounded-xl bg-dark-blue text-white font-bold"
                                    >
                                        View Approved A4 PDF
                                    </a>
                                )}
                            </div>
                        )}

                        <form onSubmit={submit} className="space-y-5">
                            <InteractiveW9Form
                                value={data}
                                onChange={(next) => setData(next)}
                                readOnly={isLocked}
                                errors={errors as Record<string, string>}
                            />

                            {!isLocked && (
                                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="text-xs text-slate-600">
                                        By clicking <strong>Submit Signed Form W-9</strong>, you certify under penalties of perjury that all entered taxpayer information and your electronic signature are true and accurate.
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="shrink-0 px-7 py-3 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-extrabold shadow-md transition disabled:opacity-60"
                                    >
                                        {processing ? "Submitting Signed W-9..." : "Submit Signed Form W-9 →"}
                                    </button>
                                </div>
                            )}
                        </form>
                    </>
                )}
            </div>
        </div>
    );
}
