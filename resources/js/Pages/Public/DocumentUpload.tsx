import { Head, useForm } from "@inertiajs/react";
import { useState } from "react";

interface DocRecord {
    id: number;
    document_type: string;
    file_name?: string | null;
    google_drive_url?: string | null;
    uploaded_at?: string | null;
    expires_at?: string | null;
    status: string;
    admin_notes?: string | null;
}

interface Props {
    expired: boolean;
    link: {
        token: string;
        target_type: "company" | "driver";
        recipient_email: string;
        requested_documents?: string[] | null;
        message?: string | null;
        expires_at: string;
    };
    targetName?: string;
    targetUid?: string;
    documents?: DocRecord[];
    documentTypes?: Record<string, string>;
    w9SignUrl?: string | null;
    latestW9?: any | null;
    flashSuccess?: string | null;
}

export default function PublicDocumentUpload({
    expired,
    link,
    targetName,
    targetUid,
    documents = [],
    documentTypes = {},
    w9SignUrl,
    latestW9,
    flashSuccess,
}: Props) {
    const [activeType, setActiveType] = useState<string | null>(null);
    const { data, setData, post, processing, errors, reset } = useForm<{
        document_type: string;
        file: File | null;
        expires_at: string;
    }>({
        document_type: "",
        file: null,
        expires_at: "",
    });

    const docsByType = Object.fromEntries(documents.map((d) => [d.document_type, d]));

    const submitUpload = (e: React.FormEvent) => {
        e.preventDefault();
        post(route("public.document-upload.upload", link.token), {
            forceFormData: true,
            onSuccess: () => {
                reset();
                setActiveType(null);
            },
        });
    };

    return (
        <div className="min-h-screen bg-slate-100 font-poppins py-10 px-4">
            <Head title="Secure Document Upload - Wright Finder Trans" />

            <div className="max-w-3xl mx-auto">
                <div className="bg-vivid-red text-white rounded-t-3xl p-6 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="bg-white p-1.5 rounded-xl">
                            <img src="/storage/images/logo.webp" alt="WFT" className="h-9 w-auto object-contain" />
                        </div>
                        <div>
                            <div className="text-sm font-black uppercase tracking-wider">Wright Finder Trans</div>
                            <div className="text-[11px] text-white/85">Secure Compliance Document Portal</div>
                        </div>
                    </div>
                    {targetUid && (
                        <span className="text-xs font-bold bg-black/20 px-3 py-1 rounded-full">
                            {targetUid}
                        </span>
                    )}
                </div>

                <div className="bg-white border border-gray-200 rounded-b-3xl p-6 sm:p-8 shadow-sm">
                    {expired ? (
                        <div className="text-center py-8">
                            <h1 className="text-lg font-bold text-slate-900">Upload Link Expired</h1>
                            <p className="text-xs text-slate-500 mt-2">
                                This secure upload link has expired. Please contact Wright Finder Trans to request a fresh link.
                            </p>
                        </div>
                    ) : (
                        <>
                            <h1 className="text-xl font-extrabold text-slate-900">
                                Upload Documents for {targetName}
                            </h1>
                            {link.message && (
                                <p className="text-xs text-slate-600 mt-1.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
                                    {link.message}
                                </p>
                            )}

                            {flashSuccess && (
                                <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700">
                                    {flashSuccess}
                                </div>
                            )}

                            <div className="mt-6 space-y-3">
                                {Object.entries(documentTypes).map(([key, label]) => {
                                    const doc = docsByType[key];
                                    const isOpen = activeType === key;
                                    return (
                                        <div key={key} className="border border-gray-200 rounded-2xl p-4">
                                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                                <div>
                                                    <div className="text-sm font-bold text-slate-900">{label}</div>
                                                    <div className="text-xs text-slate-500 mt-0.5">
                                                        Status:{" "}
                                                        <span className="font-bold text-slate-800">
                                                            {doc?.status || "Missing"}
                                                        </span>
                                                        {doc?.file_name && ` • ${doc.file_name}`}
                                                    </div>
                                                    {doc?.admin_notes && (
                                                        <div className="text-[11px] text-vivid-red mt-1 font-medium">
                                                            Note from Admin: {doc.admin_notes}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                                                    {key === "w9_form" && w9SignUrl && (
                                                        <a
                                                            href={w9SignUrl}
                                                            className="px-4 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold transition shadow-sm"
                                                        >
                                                            {latestW9?.status === "Submitted"
                                                                ? "View Signed W-9"
                                                                : latestW9?.status === "Approved"
                                                                  ? "View Approved W-9"
                                                                  : "Fill & Sign Form W-9 Digitally →"}
                                                        </a>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setActiveType(isOpen ? null : key);
                                                            setData({ document_type: key, file: null, expires_at: doc?.expires_at || "" });
                                                        }}
                                                        className="px-4 py-2 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition"
                                                    >
                                                        {isOpen ? "Cancel" : doc?.file_name ? "Replace File" : "Upload File"}
                                                    </button>
                                                </div>
                                            </div>

                                            {isOpen && (
                                                <form onSubmit={submitUpload} className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div>
                                                        <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                                                            Select Document (PDF, JPG, PNG) *
                                                        </label>
                                                        <input
                                                            type="file"
                                                            required
                                                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                                                            onChange={(e) => setData("file", e.target.files?.[0] || null)}
                                                            className="w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:font-semibold"
                                                        />
                                                        {errors.file && <p className="text-xs text-vivid-red mt-1">{errors.file}</p>}
                                                    </div>
                                                    <div>
                                                        <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                                                            Expiration Date (If Applicable)
                                                        </label>
                                                        <input
                                                            type="date"
                                                            value={data.expires_at}
                                                            onChange={(e) => setData("expires_at", e.target.value)}
                                                            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-slate-800"
                                                        />
                                                    </div>
                                                    <div className="sm:col-span-2 flex justify-end">
                                                        <button
                                                            type="submit"
                                                            disabled={processing}
                                                            className="px-5 py-2 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50"
                                                        >
                                                            {processing ? "Uploading to Drive..." : "Submit Document"}
                                                        </button>
                                                    </div>
                                                </form>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
