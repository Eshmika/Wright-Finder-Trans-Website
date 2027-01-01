import VehicleFormCard, {
    emptyVehicle,
    VehicleDraft,
} from "@/Components/Registration/VehicleFormCard";
import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, useForm } from "@inertiajs/react";
import { useState } from "react";

interface CompanyDoc {
    id: number;
    document_type: string;
    file_name?: string | null;
    google_drive_url?: string | null;
    uploaded_at?: string | null;
    expires_at?: string | null;
    status: string;
    admin_notes?: string | null;
    reviewer?: { id: number; name: string } | null;
}

interface Props {
    company: any;
    unlinkedDrivers: { id: number; driver_uid: string; full_legal_name: string; email: string }[];
    documentTypes: Record<string, string>;
    documentStatuses: string[];
    vehicleTypes: string[];
    truckOwnershipTypes: string[];
    trailerOwnershipTypes: string[];
    vehicleStatuses: string[];
    expenseTypeLabels: Record<string, string>;
    isAdmin?: boolean;
    flashSuccess?: string | null;
    generatedUploadLink?: string | null;
    generatedW9Link?: string | null;
}

function statusPill(status: string) {
    const map: Record<string, string> = {
        Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Uploaded: "bg-blue-50 text-blue-700 border-blue-200",
        "Pending Review": "bg-amber-50 text-amber-700 border-amber-200",
        Missing: "bg-rose-50 text-vivid-red border-rose-200",
        Rejected: "bg-red-100 text-red-800 border-red-300",
        "Pending Documents": "bg-rose-50 text-vivid-red border-rose-200",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

export default function CompanyShow({
    company,
    unlinkedDrivers,
    documentTypes,
    documentStatuses,
    vehicleTypes,
    truckOwnershipTypes,
    trailerOwnershipTypes,
    vehicleStatuses,
    expenseTypeLabels,
    isAdmin = false,
    flashSuccess,
    generatedUploadLink,
    generatedW9Link,
}: Props) {
    const [uploadType, setUploadType] = useState<string | null>(null);
    const [reviewDoc, setReviewDoc] = useState<CompanyDoc | null>(null);
    const [showVehicleModal, setShowVehicleModal] = useState(false);
    const [showSendW9Box, setShowSendW9Box] = useState(false);

    const w9SendForm = useForm({
        recipient_email: company.email || "",
        message: `Please complete and digitally sign IRS Form W-9 (Rev. March 2024) for ${company.legal_name}.`,
    });

    const latestW9 = company.latest_w9_submission || null;

    const uploadForm = useForm<{
        document_type: string;
        file: File | null;
        expires_at: string;
    }>({ document_type: "", file: null, expires_at: "" });

    const reviewForm = useForm<{
        status: string;
        expires_at: string;
        admin_notes: string;
    }>({ status: "Approved", expires_at: "", admin_notes: "" });

    const linkForm = useForm<{ recipient_email: string; message: string }>({
        recipient_email: company.email,
        message: `Please upload the missing or corrected business documents for ${company.legal_name}.`,
    });

    const vehicleForm = useForm<VehicleDraft>(emptyVehicle());
    const ownerDriverForm = useForm({ driver_id: "" });
    const logoForm = useForm<{ logo: File | null }>({ logo: null });

    const docsByType = Object.fromEntries(
        (company.documents || []).map((d: CompanyDoc) => [d.document_type, d]),
    );

    const submitUpload = (e: React.FormEvent) => {
        e.preventDefault();
        uploadForm.post(route("admin.companies.documents.upload", company.id), {
            forceFormData: true,
            onSuccess: () => {
                uploadForm.reset();
                setUploadType(null);
            },
        });
    };

    const submitReview = (e: React.FormEvent) => {
        e.preventDefault();
        if (!reviewDoc) return;
        reviewForm.patch(
            route("admin.companies.documents.review", [company.id, reviewDoc.id]),
            { onSuccess: () => setReviewDoc(null) },
        );
    };

    const submitLink = (e: React.FormEvent) => {
        e.preventDefault();
        linkForm.post(route("admin.companies.upload-link", company.id));
    };

    const submitVehicle = (e: React.FormEvent) => {
        e.preventDefault();
        vehicleForm.post(route("admin.companies.vehicles.store", company.id), {
            onSuccess: () => {
                vehicleForm.reset();
                setShowVehicleModal(false);
            },
        });
    };

    const agreement = company.active_service_agreement;

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2 flex-wrap">
                            <span>{company.legal_name}</span>
                            <span className="text-xs bg-dark-purple/10 text-dark-purple font-bold px-2.5 py-0.5 rounded-full border border-dark-purple/20">
                                {company.company_uid}
                            </span>
                            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${statusPill(company.registration_status)}`}>
                                {company.registration_status}
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            USDOT #{company.usdot_number}
                            {company.mc_number ? ` • MC #${company.mc_number}` : ""} • Owner: {company.owner_full_name}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto">
                        <Link
                            href={`${route("admin.registration.driver.create")}?company_id=${company.id}`}
                            className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold transition shadow-sm"
                        >
                            + Add Driver
                        </Link>
                        <Link
                            href={route("admin.registration.index")}
                            className="px-4 py-2 rounded-xl border border-gray-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                        >
                            &larr; Registration
                        </Link>
                    </div>
                </div>
            }
        >
            <Head title={`${company.legal_name} - Company Profile`} />

            <div className="space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {generatedW9Link && (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-950 space-y-1.5">
                        <div className="font-bold">Digital Form W-9 Signing Link Ready (emailed to owner — or copy to share):</div>
                        <div className="flex flex-wrap items-center gap-2">
                            <code className="bg-white px-3 py-1.5 rounded-lg border border-rose-200 text-[11px] break-all">
                                {generatedW9Link}
                            </code>
                            <button
                                type="button"
                                onClick={() => navigator.clipboard?.writeText(generatedW9Link)}
                                className="px-3 py-1.5 rounded-lg bg-vivid-red text-white font-bold text-[11px]"
                            >
                                Copy W-9 Link
                            </button>
                            <a
                                href={generatedW9Link}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 rounded-lg bg-dark-blue text-white font-bold text-[11px]"
                            >
                                Open Form W-9
                            </a>
                        </div>
                    </div>
                )}

                {generatedUploadLink && (
                    <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-dark-blue space-y-1.5">
                        <div className="font-bold">Secure Owner Upload Link Ready (share or copy):</div>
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

                {/* Company Overview + Owner-as-Driver Link */}
                <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                        <div>
                            <div className="text-[11px] font-bold uppercase text-slate-400">Company ID</div>
                            <div className="font-extrabold text-dark-purple mt-0.5">{company.company_uid}</div>
                        </div>
                        <div>
                            <div className="text-[11px] font-bold uppercase text-slate-400">DBA / Owner</div>
                            <div className="font-bold text-slate-900 mt-0.5">{company.dba_name || "—"} / {company.owner_full_name}</div>
                        </div>
                        <div>
                            <div className="text-[11px] font-bold uppercase text-slate-400">Contact</div>
                            <div className="font-bold text-slate-900 mt-0.5">{company.email}</div>
                            <div className="text-slate-500">{company.phone}</div>
                        </div>
                        <div>
                            <div className="text-[11px] font-bold uppercase text-slate-400">Address &amp; Carrier Logo</div>
                            <div className="font-medium text-slate-800 mt-0.5">{company.address}</div>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    logoForm.post(route("admin.companies.logo.upload", company.id), { forceFormData: true, onSuccess: () => logoForm.reset() });
                                }}
                                className="mt-2 flex items-center gap-2"
                            >
                                <input type="file" required accept=".jpg,.jpeg,.png,.webp" onChange={(e) => logoForm.setData("logo", e.target.files?.[0] || null)} className="text-[10px] w-36" />
                                <button type="submit" disabled={logoForm.processing} className="px-2.5 py-1 rounded-lg bg-dark-blue text-white text-[10px] font-bold">Upload Logo</button>
                            </form>
                        </div>
                    </div>

                    {/* Owner-as-Driver Profile Linking */}
                    <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        {company.owner_driver ? (
                            <div className="flex items-center gap-2 text-emerald-800 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl">
                                <span className="font-bold">Linked Business Owner Driver Profile:</span>
                                <Link href={route("admin.drivers.show", company.owner_driver.id)} className="underline font-extrabold text-dark-blue">
                                    {company.owner_driver.full_legal_name} ({company.owner_driver.driver_uid})
                                </Link>
                            </div>
                        ) : (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    ownerDriverForm.post(route("admin.companies.link-owner-driver", company.id));
                                }}
                                className="flex flex-wrap items-center gap-2 w-full justify-between"
                            >
                                <span className="text-slate-600">
                                    <strong>Owner-Driver Link:</strong> If the business owner becomes a driver, link their driver profile here without creating duplicate people.
                                </span>
                                <div className="flex items-center gap-2">
                                    <select
                                        required
                                        value={ownerDriverForm.data.driver_id}
                                        onChange={(e) => ownerDriverForm.setData("driver_id", e.target.value)}
                                        className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800"
                                    >
                                        <option value="">Select Driver Profile...</option>
                                        {unlinkedDrivers.map((d) => (
                                            <option key={d.id} value={d.id}>
                                                {d.full_legal_name} ({d.driver_uid})
                                            </option>
                                        ))}
                                    </select>
                                    <button type="submit" disabled={ownerDriverForm.processing} className="h-9 px-4 rounded-xl bg-dark-purple text-white font-bold text-xs">
                                        Link Owner Profile
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>

                {/* WFT Service Fees, Managed Expenses & Assigned Dispatchers (Strictly Separated) */}
                {(agreement || company.expense_preferences?.length > 0 || company.dispatcher_assignments?.length > 0) && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4">
                            <h3 className="text-sm font-bold text-white">WFT Payment Options, Managed Expenses &amp; Dispatchers</h3>
                            <p className="text-[11px] text-white/75">
                                WFT service fees, company expenses, driver earnings, and dispatcher agreements are stored separately.
                            </p>
                        </div>
                        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
                            <div className="rounded-2xl border border-slate-200 p-4 space-y-1.5 text-dark-blue">
                                <div className="text-[11px] font-extrabold uppercase">WFT Service Fees</div>
                                {agreement ? (
                                    <>
                                        <div>Dispatching: <strong>{agreement.dispatching_enabled ? `${agreement.dispatching_rate_amount || "TBD"} (${agreement.dispatching_pricing_type === "percentage" ? "%" : "$"} / ${agreement.dispatching_billing_frequency})` : "Not selected"}</strong></div>
                                        <div>Business Mgmt: <strong>{agreement.business_mgmt_enabled ? `${agreement.business_mgmt_rate_amount || "TBD"} (${agreement.business_mgmt_pricing_type === "percentage" ? "%" : "$"} / ${agreement.business_mgmt_billing_frequency})` : "Not selected"}</strong></div>
                                        <div>Payment Methods: <strong>{(agreement.payment_methods || []).join(", ") || "—"}</strong></div>
                                        {agreement.agreement_google_drive_url && (
                                            <a href={agreement.agreement_google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue underline font-bold block pt-1">
                                                View Signed Agreement (Drive)
                                            </a>
                                        )}
                                    </>
                                ) : <span className="text-slate-400">No service agreement configured.</span>}
                            </div>

                            <div className="rounded-2xl border border-slate-200 p-4 space-y-1.5">
                                <div className="text-[11px] font-extrabold uppercase text-dark-blue">WFT Managed Expenses</div>
                                {company.expense_preferences?.length > 0 ? (
                                    <div className="space-y-1">
                                        {company.expense_preferences.map((e: any) => (
                                            <div key={e.id} className="flex justify-between">
                                                <span className="font-semibold text-slate-800">{expenseTypeLabels[e.expense_type] || e.expense_type}</span>
                                                <span className="text-slate-500">{e.payment_frequency}{e.payment_due_date ? ` • ${e.payment_due_date}` : " • 1st Load"}</span>
                                            </div>
                                        ))}
                                    </div>
                                ) : <span className="text-slate-400">No managed expenses selected.</span>}
                            </div>

                            <div className="rounded-2xl border border-slate-200 p-4 space-y-1.5">
                                <div className="text-[11px] font-extrabold uppercase text-dark-blue">Assigned Dispatchers</div>
                                {company.dispatcher_assignments?.length > 0 ? (
                                    company.dispatcher_assignments.map((da: any) => (
                                        <div key={da.id} className="flex justify-between items-center">
                                            <Link href={route("admin.dispatchers.show", da.dispatcher.id)} className="font-bold text-dark-purple underline">
                                                {da.dispatcher.full_legal_name} ({da.dispatcher.dispatcher_uid})
                                            </Link>
                                            <span className="text-slate-500">{da.vehicle?.vehicle_uid || "Fleet"}</span>
                                        </div>
                                    ))
                                ) : <span className="text-slate-400">No dispatcher assigned yet.</span>}
                            </div>
                        </div>
                    </div>
                )}

                {/* Business Documents Review Table */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="bg-dark-blue px-6 py-4">
                        <h3 className="text-sm font-bold text-white">Business Documents &amp; Compliance Review</h3>
                        <p className="text-[11px] text-white/75">Review uploaded files stored in Google Drive, approve/reject, or send an upload link to the owner.</p>
                    </div>

                    <div className="p-6 sm:p-8 space-y-5">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-gray-200 text-[11px] font-bold uppercase text-slate-400">
                                        <th className="py-2.5 pr-4">Document</th>
                                        <th className="py-2.5 pr-4">File / Google Drive</th>
                                        <th className="py-2.5 pr-4">Uploaded / Expires</th>
                                        <th className="py-2.5 pr-4">Status</th>
                                        <th className="py-2.5 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {Object.entries(documentTypes).map(([key, label]) => {
                                        const doc = docsByType[key];
                                        return (
                                            <tr key={key}>
                                                <td className="py-3.5 pr-4 font-bold text-slate-900">
                                                    {label}
                                                    {doc?.admin_notes && (
                                                        <div className="text-[11px] font-medium text-vivid-red mt-0.5">Note: {doc.admin_notes}</div>
                                                    )}
                                                </td>
                                                <td className="py-3.5 pr-4">
                                                    {doc?.google_drive_url ? (
                                                        <a href={doc.google_drive_url} target="_blank" rel="noreferrer" className="text-dark-blue font-semibold underline hover:text-vivid-red">
                                                            {doc.file_name || "View File"}
                                                        </a>
                                                    ) : <span className="text-slate-400">Not uploaded</span>}
                                                </td>
                                                <td className="py-3.5 pr-4 text-slate-600 whitespace-nowrap">
                                                    <div>{doc?.uploaded_at ? new Date(doc.uploaded_at).toLocaleDateString() : "—"}</div>
                                                    {doc?.expires_at && <div className="text-[11px] text-slate-400">Exp: {doc.expires_at}</div>}
                                                </td>
                                                <td className="py-3.5 pr-4 whitespace-nowrap">
                                                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusPill(doc?.status || "Missing")}`}>
                                                        {doc?.status || "Missing"}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 text-right whitespace-nowrap space-x-2">
                                                    {key === "w9_form" && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => setShowSendW9Box((v) => !v)}
                                                                className="px-3 py-1.5 rounded-lg bg-dark-blue text-white hover:bg-dark-purple font-bold transition"
                                                            >
                                                                Send W-9 to Sign
                                                            </button>
                                                            {latestW9 && latestW9.status === "Submitted" ? (
                                                                <Link
                                                                    href={route("admin.companies.w9.show", [company.id, latestW9.id])}
                                                                    className="inline-block px-3 py-1.5 rounded-lg bg-vivid-red text-white hover:bg-red-700 font-bold transition"
                                                                >
                                                                    {isAdmin ? "Review & Approve W-9" : "View Submitted W-9"}
                                                                </Link>
                                                            ) : latestW9 && latestW9.status === "Approved" ? (
                                                                <>
                                                                    <Link
                                                                        href={route("admin.companies.w9.show", [company.id, latestW9.id])}
                                                                        className="inline-block px-3 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-bold transition"
                                                                    >
                                                                        View W-9
                                                                    </Link>
                                                                    <a
                                                                        href={`${route("admin.companies.w9.pdf", [company.id, latestW9.id])}?download=1`}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="inline-block px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 font-bold transition"
                                                                    >
                                                                        A4 PDF
                                                                    </a>
                                                                </>
                                                            ) : (
                                                                <Link
                                                                    href={
                                                                        latestW9
                                                                            ? route("admin.companies.w9.show", [company.id, latestW9.id])
                                                                            : route("admin.companies.w9.editor", company.id)
                                                                    }
                                                                    className="inline-block px-3 py-1.5 rounded-lg border border-vivid-red text-vivid-red hover:bg-vivid-red hover:text-white font-bold transition"
                                                                >
                                                                    Fill &amp; Sign W-9
                                                                </Link>
                                                            )}
                                                        </>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setUploadType(key);
                                                            uploadForm.setData({ document_type: key, file: null, expires_at: doc?.expires_at || "" });
                                                        }}
                                                        className="px-3 py-1.5 rounded-lg border border-dark-blue text-dark-blue hover:bg-dark-blue hover:text-white font-bold transition"
                                                    >
                                                        Upload
                                                    </button>
                                                    {doc && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setReviewDoc(doc);
                                                                reviewForm.setData({ status: doc.status, expires_at: doc.expires_at || "", admin_notes: doc.admin_notes || "" });
                                                            }}
                                                            className="px-3 py-1.5 rounded-lg bg-dark-purple text-white hover:bg-purple font-bold transition"
                                                        >
                                                            Review
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {showSendW9Box && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    w9SendForm.post(route("admin.companies.w9.send", company.id), {
                                        onSuccess: () => setShowSendW9Box(false),
                                    });
                                }}
                                className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200 space-y-3"
                            >
                                <div className="flex items-center justify-between">
                                    <div className="text-xs font-extrabold text-dark-blue">
                                        Email Digital IRS Form W-9 (Rev. March 2024) to Sign &amp; Complete
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowSendW9Box(false)}
                                        className="text-xs font-bold text-slate-500"
                                    >
                                        Close
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                                    <div>
                                        <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                            Recipient Email *
                                        </label>
                                        <input
                                            type="email"
                                            required
                                            value={w9SendForm.data.recipient_email}
                                            onChange={(e) => w9SendForm.setData("recipient_email", e.target.value)}
                                            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                            Message (Optional)
                                        </label>
                                        <input
                                            type="text"
                                            value={w9SendForm.data.message}
                                            onChange={(e) => w9SendForm.setData("message", e.target.value)}
                                            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800"
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={w9SendForm.processing}
                                        className="h-10 px-5 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold transition"
                                    >
                                        {w9SendForm.processing ? "Sending W-9 Email..." : "Send Digital W-9 Link"}
                                    </button>
                                </div>
                            </form>
                        )}

                        {uploadType && (
                            <form onSubmit={submitUpload} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">File for {documentTypes[uploadType]} *</label>
                                    <input type="file" required accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => uploadForm.setData("file", e.target.files?.[0] || null)} className="w-full text-xs text-slate-700" />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Expiration Date</label>
                                    <input type="date" value={uploadForm.data.expires_at} onChange={(e) => uploadForm.setData("expires_at", e.target.value)} className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800" />
                                </div>
                                <div className="flex gap-2 justify-end">
                                    <button type="button" onClick={() => setUploadType(null)} className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold text-slate-600">Cancel</button>
                                    <button type="submit" disabled={uploadForm.processing} className="px-4 py-2 rounded-xl bg-vivid-red text-white text-xs font-bold">
                                        {uploadForm.processing ? "Uploading..." : "Save to Drive"}
                                    </button>
                                </div>
                            </form>
                        )}

                        {reviewDoc && (
                            <form onSubmit={submitReview} className="p-4 rounded-2xl bg-purple/5 border border-purple/20 space-y-3">
                                <div className="text-xs font-extrabold text-dark-purple">Review Document: {documentTypes[reviewDoc.document_type]}</div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <select value={reviewForm.data.status} onChange={(e) => reviewForm.setData("status", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800">
                                        {documentStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                    <input type="date" value={reviewForm.data.expires_at} onChange={(e) => reviewForm.setData("expires_at", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800" />
                                    <input type="text" placeholder="Admin notes..." value={reviewForm.data.admin_notes} onChange={(e) => reviewForm.setData("admin_notes", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800" />
                                </div>
                                <div className="flex justify-end gap-2">
                                    <button type="button" onClick={() => setReviewDoc(null)} className="px-4 py-1.5 rounded-xl border border-gray-300 text-xs font-bold text-slate-600">Cancel</button>
                                    <button type="submit" disabled={reviewForm.processing} className="px-4 py-1.5 rounded-xl bg-dark-purple text-white text-xs font-bold">Update Status</button>
                                </div>
                            </form>
                        )}

                        <form onSubmit={submitLink} className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-3 items-end">
                            <div className="flex-1 w-full">
                                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Send Missing / Corrected Document Upload Link to Owner</label>
                                <input type="email" required value={linkForm.data.recipient_email} onChange={(e) => linkForm.setData("recipient_email", e.target.value)} className="h-10 w-full rounded-xl border border-gray-300 px-3.5 text-xs text-slate-800" />
                            </div>
                            <button type="submit" disabled={linkForm.processing} className="h-10 px-5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition whitespace-nowrap">
                                Generate &amp; Send Link
                            </button>
                        </form>
                    </div>
                </div>

                {/* Add Vehicle / Trailer Full Form Drawer */}
                {showVehicleModal && (
                    <form onSubmit={submitVehicle} className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-extrabold text-dark-blue">
                                Add Vehicle &amp; Optional Trailer to {company.legal_name}
                            </h3>
                            <button type="button" onClick={() => setShowVehicleModal(false)} className="text-xs font-bold text-slate-500">Close</button>
                        </div>
                        <VehicleFormCard
                            index={0}
                            vehicle={vehicleForm.data}
                            vehicleTypes={vehicleTypes}
                            truckOwnershipTypes={truckOwnershipTypes}
                            trailerOwnershipTypes={trailerOwnershipTypes}
                            vehicleStatuses={vehicleStatuses}
                            canRemove={false}
                            onChange={(patch) => vehicleForm.setData((prev) => ({ ...prev, ...patch }))}
                        />
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setShowVehicleModal(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">Cancel</button>
                            <button type="submit" disabled={vehicleForm.processing} className="px-6 py-2 rounded-xl bg-vivid-red text-white text-xs font-bold">
                                {vehicleForm.processing ? "Saving..." : "Save Vehicle & Trailer"}
                            </button>
                        </div>
                    </form>
                )}

                {/* Connected Drivers & Vehicles */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <h3 className="text-sm font-extrabold text-slate-900">Connected Drivers ({company.drivers?.length || 0})</h3>
                            <Link href={`${route("admin.registration.driver.create")}?company_id=${company.id}`} className="text-xs font-bold text-vivid-red hover:underline">
                                + Add Another Driver
                            </Link>
                        </div>
                        {company.drivers?.length === 0 ? (
                            <p className="text-xs text-slate-400 py-4 text-center">No drivers connected yet.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {company.drivers.map((d: any) => (
                                    <div key={d.id} className="flex items-center justify-between p-3 rounded-2xl border border-gray-200 text-xs">
                                        <div>
                                            <div className="font-bold text-slate-900">{d.full_legal_name} <span className="text-dark-blue">({d.driver_uid})</span></div>
                                            <div className="text-[11px] text-slate-500">
                                                {d.license_category} ({d.license_class}) &bull; {d.current_vehicle ? `${d.current_vehicle.unit_number || d.current_vehicle.vehicle_uid} (${d.current_vehicle.vehicle_type})` : "Unassigned"}
                                            </div>
                                        </div>
                                        <Link href={route("admin.drivers.show", d.id)} className="px-3 py-1.5 rounded-lg bg-dark-blue text-white font-bold">Profile</Link>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <h3 className="text-sm font-extrabold text-slate-900">
                                Connected Vehicles &amp; Trailers ({company.vehicles?.length || 0})
                            </h3>
                            <button type="button" onClick={() => setShowVehicleModal((v) => !v)} className="text-xs font-bold text-dark-blue hover:underline">
                                {showVehicleModal ? "Cancel" : "+ Add Vehicle / Trailer"}
                            </button>
                        </div>

                        {company.vehicles?.length === 0 ? (
                            <p className="text-xs text-slate-400 py-4 text-center">No vehicles added yet.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {company.vehicles.map((v: any) => (
                                    <div key={v.id} className="flex items-center justify-between p-3 rounded-2xl border border-gray-200 text-xs gap-2">
                                        <div>
                                            <div className="font-bold text-slate-900">
                                                {v.unit_number || v.vehicle_uid} — {v.vehicle_type}
                                            </div>
                                            <div className="text-[11px] text-slate-500">
                                                {v.year} {v.make} {v.model} &bull; {v.ownership_type}
                                                {v.trailers?.length > 0 && ` • ${v.trailers.length} Trailer(s)`}
                                            </div>
                                        </div>
                                        <Link href={route("admin.vehicles.show", v.id)} className="px-3 py-1.5 rounded-lg bg-dark-blue text-white font-bold shrink-0">
                                            Details
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
