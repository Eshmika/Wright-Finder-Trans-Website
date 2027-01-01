import InteractiveW9Form, {
    emptyW9Data,
    W9FormData,
} from "@/Components/W9/InteractiveW9Form";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router, useForm } from "@inertiajs/react";
import { useState } from "react";

interface Props {
    company: any;
    w9?: any | null;
    defaultRequester: string;
    isAdmin: boolean;
    signUrl?: string | null;
    flashSuccess?: string | null;
}

export default function W9Review({
    company,
    w9,
    defaultRequester,
    isAdmin,
    signUrl,
    flashSuccess,
}: Props) {
    const [editMode, setEditMode] = useState(!w9 || w9.status === "Sent" || w9.status === "Draft");
    const [showRejectBox, setShowRejectBox] = useState(false);
    const [approveNotes, setApproveNotes] = useState("");
    const [rejectNotes, setRejectNotes] = useState("");
    const [resendOnReject, setResendOnReject] = useState(true);
    const [approving, setApproving] = useState(false);
    const [rejecting, setRejecting] = useState(false);
    const [copied, setCopied] = useState(false);

    const form = useForm<W9FormData & { w9_id?: number | null }>({
        w9_id: w9?.id ?? null,
        ...emptyW9Data({
            line1_name: w9?.line1_name || company.legal_name || "",
            line2_business_name: w9?.line2_business_name || company.dba_name || "",
            tax_classification: w9?.tax_classification || "llc",
            llc_tax_code: w9?.llc_tax_code || "",
            other_tax_description: w9?.other_tax_description || "",
            has_foreign_partners: Boolean(w9?.has_foreign_partners),
            exempt_payee_code: w9?.exempt_payee_code || "",
            fatca_exemption_code: w9?.fatca_exemption_code || "",
            address_line: w9?.address_line || company.address || "",
            city_state_zip: w9?.city_state_zip || "",
            requester_name_address: w9?.requester_name_address || defaultRequester,
            account_numbers: w9?.account_numbers || "",
            tin_type: w9?.tin_type === "ssn" ? "ssn" : "ein",
            ssn_digits: w9?.ssn_digits || "",
            ein_digits: w9?.ein_digits || "",
            signature_type: w9?.signature_type === "type" ? "type" : "draw",
            signature_data: w9?.signature_data || "",
            signature_typed_name: w9?.signature_typed_name || "",
            signed_date: w9?.signed_date || new Date().toISOString().slice(0, 10),
        }),
    });

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(route("admin.companies.w9.save", company.id), {
            onSuccess: () => setEditMode(false),
        });
    };

    const handleApprove = () => {
        if (!w9) return;
        setApproving(true);
        router.post(
            route("admin.companies.w9.approve", [company.id, w9.id]),
            { admin_notes: approveNotes },
            { onFinish: () => setApproving(false) },
        );
    };

    const handleReject = () => {
        if (!w9 || !rejectNotes.trim()) return;
        setRejecting(true);
        router.post(
            route("admin.companies.w9.reject", [company.id, w9.id]),
            { admin_notes: rejectNotes, resend_email: resendOnReject },
            {
                onFinish: () => {
                    setRejecting(false);
                    setShowRejectBox(false);
                },
            },
        );
    };

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2 flex-wrap">
                            <span>Digital Form W-9 — {company.legal_name}</span>
                            <span className="text-xs bg-dark-blue/10 text-dark-blue font-bold px-2.5 py-0.5 rounded-full">
                                {company.company_uid}
                            </span>
                            {w9 && (
                                <span
                                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                                        w9.status === "Approved"
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                            : w9.status === "Submitted"
                                              ? "bg-amber-50 text-amber-800 border-amber-200"
                                              : w9.status === "Rejected"
                                                ? "bg-rose-50 text-vivid-red border-rose-200"
                                                : "bg-blue-50 text-dark-blue border-blue-200"
                                    }`}
                                >
                                    {w9.status}
                                </span>
                            )}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            IRS Form W-9 (Rev. March 2024) — Review filled &amp; signed data, approve to export A4 PDF and upload directly to Google Drive.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        {w9 && (w9.status === "Submitted" || w9.status === "Approved") && (
                            <a
                                href={`${route("admin.companies.w9.pdf", [company.id, w9.id])}?download=1`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-4 py-2 rounded-xl border border-dark-blue text-dark-blue hover:bg-blue-50 text-xs font-bold transition"
                            >
                                Export A4 PDF
                            </a>
                        )}
                        <Link
                            href={route("admin.companies.show", company.id)}
                            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                        >
                            &larr; Back to Company Profile
                        </Link>
                    </div>
                </div>
            }
        >
            <Head title={`Form W-9 Review — ${company.legal_name}`} />

            <div className="max-w-5xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {/* Top Review & Approval Action Bar */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden text-xs">
                    <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-bold text-white">
                                W-9 Review, Approval &amp; A4 PDF Google Drive Export
                            </h3>
                            <p className="text-[11px] text-white/75">
                                {w9?.submitted_at
                                    ? `Submitted on ${new Date(w9.submitted_at).toLocaleString()}${w9.signer_ip ? ` (IP: ${w9.signer_ip})` : ""}`
                                    : "Fill the W-9 form digitally below or share the signing link with the company owner."}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {signUrl && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        navigator.clipboard?.writeText(signUrl);
                                        setCopied(true);
                                        setTimeout(() => setCopied(false), 2000);
                                    }}
                                    className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold"
                                >
                                    {copied ? "✓ Link Copied" : "Copy Owner Signing Link"}
                                </button>
                            )}
                            {w9?.status !== "Approved" && (
                                <button
                                    type="button"
                                    onClick={() => setEditMode((v) => !v)}
                                    className="px-3.5 py-1.5 rounded-xl bg-white text-dark-blue font-bold hover:bg-slate-100"
                                >
                                    {editMode ? "Switch to Review View" : "Edit Form Details"}
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="p-5 space-y-4">
                        {w9?.google_drive_url && (
                            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-emerald-900">
                                <div>
                                    <strong>✓ Approved A4 PDF Uploaded to Google Drive:</strong> {w9.pdf_file_name}
                                </div>
                                <a
                                    href={w9.google_drive_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-4 py-1.5 rounded-xl bg-emerald-700 text-white font-bold"
                                >
                                    Open in Google Drive
                                </a>
                            </div>
                        )}

                        {isAdmin && w9 && w9.status === "Submitted" && !editMode && (
                            <div className="space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                                    <div className="sm:col-span-6">
                                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                            Approval Notes (Optional)
                                        </label>
                                        <input
                                            type="text"
                                            value={approveNotes}
                                            onChange={(e) => setApproveNotes(e.target.value)}
                                            placeholder="Optional note saved to Business Documents compliance record..."
                                            className="h-10 w-full rounded-xl border border-slate-300 px-3 text-xs text-slate-800"
                                        />
                                    </div>
                                    <div className="sm:col-span-6 flex flex-wrap justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowRejectBox((v) => !v)}
                                            className="h-10 px-4 rounded-xl border border-rose-300 text-vivid-red hover:bg-rose-50 font-bold"
                                        >
                                            Reject &amp; Request Re-Sign
                                        </button>
                                        <button
                                            type="button"
                                            disabled={approving}
                                            onClick={handleApprove}
                                            className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold shadow-sm disabled:opacity-60"
                                        >
                                            {approving
                                                ? "Exporting A4 PDF & Uploading to Drive..."
                                                : "✓ Approve, Export A4 PDF & Upload to Google Drive"}
                                        </button>
                                    </div>
                                </div>

                                {showRejectBox && (
                                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3">
                                        <div className="font-bold text-rose-900">
                                            Rejection Reason (Required):
                                        </div>
                                        <textarea
                                            rows={2}
                                            value={rejectNotes}
                                            onChange={(e) => setRejectNotes(e.target.value)}
                                            placeholder="Explain what needs to be corrected (e.g. EIN mismatch, missing LLC tax code)..."
                                            className="w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs text-slate-800"
                                        />
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <label className="inline-flex items-center gap-2 font-semibold text-rose-900 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={resendOnReject}
                                                    onChange={(e) => setResendOnReject(e.target.checked)}
                                                    className="rounded border-rose-300 text-vivid-red"
                                                />
                                                <span>Re-email signing link with correction note to owner</span>
                                            </label>
                                            <button
                                                type="button"
                                                disabled={rejecting || !rejectNotes.trim()}
                                                onClick={handleReject}
                                                className="px-5 py-2 rounded-xl bg-vivid-red text-white font-bold disabled:opacity-50"
                                            >
                                                {rejecting ? "Rejecting..." : "Confirm Rejection"}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Actual Visual IRS Form W-9 (Rev. March 2024) */}
                <form onSubmit={handleSave} className="space-y-4">
                    <InteractiveW9Form
                        value={form.data}
                        onChange={(next) => form.setData({ ...next, w9_id: w9?.id ?? null })}
                        readOnly={!editMode}
                        errors={form.errors as Record<string, string>}
                    />

                    {editMode && (
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="px-7 py-3 rounded-2xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-extrabold shadow-md border-b-2 border-vivid-red disabled:opacity-60"
                            >
                                {form.processing ? "Saving Digital W-9..." : "Save Signed W-9 for Review"}
                            </button>
                        </div>
                    )}
                </form>
            </div>
        </AuthenticatedLayout>
    );
}
