import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router, useForm } from "@inertiajs/react";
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

interface CompanyVehicle {
    id: number;
    vehicle_uid: string;
    unit_number?: string | null;
    vehicle_type: string;
    year: number;
    make: string;
    model: string;
    vin: string;
    license_plate: string;
    registration_state: string;
    requires_cdl: boolean;
    status: string;
}

interface CompanyDriver {
    id: number;
    driver_uid: string;
    full_legal_name: string;
    email: string;
    license_category: string;
    license_class?: string | null;
    registration_status: string;
    current_vehicle?: {
        id: number;
        vehicle_uid: string;
        unit_number?: string | null;
        vehicle_type: string;
    } | null;
}

interface Props {
    company: {
        id: number;
        company_uid: string;
        legal_name: string;
        dba_name?: string | null;
        email: string;
        phone: string;
        address: string;
        owner_full_name: string;
        usdot_number: string;
        mc_number?: string | null;
        registration_status: string;
        documents: CompanyDoc[];
        drivers: CompanyDriver[];
        vehicles: CompanyVehicle[];
    };
    documentTypes: Record<string, string>;
    documentStatuses: string[];
    vehicleTypes: string[];
    flashSuccess?: string | null;
    generatedUploadLink?: string | null;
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
    documentTypes,
    documentStatuses,
    vehicleTypes,
    flashSuccess,
    generatedUploadLink,
}: Props) {
    const [uploadType, setUploadType] = useState<string | null>(null);
    const [reviewDoc, setReviewDoc] = useState<CompanyDoc | null>(null);
    const [showVehicleModal, setShowVehicleModal] = useState(false);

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

    const linkForm = useForm<{
        recipient_email: string;
        message: string;
    }>({
        recipient_email: company.email,
        message: `Please upload the missing or corrected business documents for ${company.legal_name}.`,
    });

    const vehicleForm = useForm({
        unit_number: "",
        vehicle_type: "Semi Truck",
        year: "2024",
        make: "",
        model: "",
        vin: "",
        license_plate: "",
        registration_state: "GA",
        ownership_type: "Owned",
    });

    const docsByType = Object.fromEntries(
        company.documents.map((d) => [d.document_type, d]),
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

            <div className=" space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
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

                {/* Company Overview */}
                <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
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
                        <div className="text-[11px] font-bold uppercase text-slate-400">Address</div>
                        <div className="font-medium text-slate-800 mt-0.5">{company.address}</div>
                    </div>
                </div>

                {/* Business Documents Review Table */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="bg-dark-blue px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h3 className="text-sm font-bold text-white">Business Documents &amp; Compliance Review</h3>
                            <p className="text-[11px] text-white/75">Review uploaded files stored in Google Drive, approve/reject, or send an upload link to the owner.</p>
                        </div>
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
                                                    <div className="text-[11px] font-medium text-vivid-red mt-0.5">
                                                        Note: {doc.admin_notes}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-3.5 pr-4">
                                                {doc?.google_drive_url ? (
                                                    <a
                                                        href={doc.google_drive_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-dark-blue font-semibold underline hover:text-vivid-red"
                                                    >
                                                        {doc.file_name || "View File"}
                                                    </a>
                                                ) : (
                                                    <span className="text-slate-400">Not uploaded</span>
                                                )}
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
                                                            reviewForm.setData({
                                                                status: doc.status,
                                                                expires_at: doc.expires_at || "",
                                                                admin_notes: doc.admin_notes || "",
                                                            });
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

                    {/* Inline Upload Drawer */}
                    {uploadType && (
                        <form onSubmit={submitUpload} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                                    File for {documentTypes[uploadType]} *
                                </label>
                                <input
                                    type="file"
                                    required
                                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                                    onChange={(e) => uploadForm.setData("file", e.target.files?.[0] || null)}
                                    className="w-full text-xs text-slate-700"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Expiration Date</label>
                                <input
                                    type="date"
                                    value={uploadForm.data.expires_at}
                                    onChange={(e) => uploadForm.setData("expires_at", e.target.value)}
                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                />
                            </div>
                            <div className="flex gap-2 justify-end">
                                <button type="button" onClick={() => setUploadType(null)} className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-bold text-slate-600">Cancel</button>
                                <button type="submit" disabled={uploadForm.processing} className="px-4 py-2 rounded-xl bg-vivid-red text-white text-xs font-bold">
                                    {uploadForm.processing ? "Uploading..." : "Save to Drive"}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Inline Review Form */}
                    {reviewDoc && (
                        <form onSubmit={submitReview} className="p-4 rounded-2xl bg-purple/5 border border-purple/20 space-y-3">
                            <div className="text-xs font-extrabold text-dark-purple">
                                Review Document: {documentTypes[reviewDoc.document_type]}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <select
                                    value={reviewForm.data.status}
                                    onChange={(e) => reviewForm.setData("status", e.target.value)}
                                    className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                >
                                    {documentStatuses.map((s) => (
                                        <option key={s} value={s}>{s}</option>
                                    ))}
                                </select>
                                <input
                                    type="date"
                                    value={reviewForm.data.expires_at}
                                    onChange={(e) => reviewForm.setData("expires_at", e.target.value)}
                                    className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                />
                                <input
                                    type="text"
                                    placeholder="Admin notes / request correction..."
                                    value={reviewForm.data.admin_notes}
                                    onChange={(e) => reviewForm.setData("admin_notes", e.target.value)}
                                    className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-slate-800"
                                />
                            </div>
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setReviewDoc(null)} className="px-4 py-1.5 rounded-xl border border-gray-300 text-xs font-bold text-slate-600">Cancel</button>
                                <button type="submit" disabled={reviewForm.processing} className="px-4 py-1.5 rounded-xl bg-dark-purple text-white text-xs font-bold">Update Status</button>
                            </div>
                        </form>
                    )}

                    {/* Send Upload Link to Owner */}
                    <form onSubmit={submitLink} className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-3 items-end">
                        <div className="flex-1 w-full">
                            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                                Send Missing / Corrected Document Upload Link to Owner
                            </label>
                            <input
                                type="email"
                                required
                                value={linkForm.data.recipient_email}
                                onChange={(e) => linkForm.setData("recipient_email", e.target.value)}
                                className="h-10 w-full rounded-xl border border-gray-300 px-3.5 text-xs text-slate-800"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={linkForm.processing}
                            className="h-10 px-5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold transition whitespace-nowrap"
                        >
                            Generate &amp; Send Link
                        </button>
                    </form>
                    </div>
                </div>

                {/* Connected Drivers & Vehicles */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Drivers */}
                    <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <h3 className="text-sm font-extrabold text-slate-900">
                                Connected Drivers ({company.drivers.length})
                            </h3>
                            <Link
                                href={`${route("admin.registration.driver.create")}?company_id=${company.id}`}
                                className="text-xs font-bold text-vivid-red hover:underline"
                            >
                                + Add Another Driver
                            </Link>
                        </div>

                        {company.drivers.length === 0 ? (
                            <p className="text-xs text-slate-400 py-4 text-center">No drivers connected yet.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {company.drivers.map((d) => (
                                    <div key={d.id} className="flex items-center justify-between p-3 rounded-2xl border border-gray-200 text-xs">
                                        <div>
                                            <div className="font-bold text-slate-900">{d.full_legal_name} <span className="text-dark-blue">({d.driver_uid})</span></div>
                                            <div className="text-[11px] text-slate-500">
                                                {d.license_category} ({d.license_class}) &bull; {d.current_vehicle ? `${d.current_vehicle.unit_number || d.current_vehicle.vehicle_uid} (${d.current_vehicle.vehicle_type})` : "Unassigned"}
                                            </div>
                                        </div>
                                        <Link href={route("admin.drivers.show", d.id)} className="px-3 py-1.5 rounded-lg bg-dark-blue text-white font-bold">
                                            Profile
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Vehicles */}
                    <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <h3 className="text-sm font-extrabold text-slate-900">
                                Connected Vehicles ({company.vehicles.length})
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowVehicleModal((v) => !v)}
                                className="text-xs font-bold text-dark-blue hover:underline"
                            >
                                {showVehicleModal ? "Cancel" : "+ Add Vehicle"}
                            </button>
                        </div>

                        {showVehicleModal && (
                            <form onSubmit={submitVehicle} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-3 text-xs">
                                <input placeholder="Unit # (e.g. Truck #001)" value={vehicleForm.data.unit_number} onChange={(e) => vehicleForm.setData("unit_number", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-slate-800" />
                                <select value={vehicleForm.data.vehicle_type} onChange={(e) => vehicleForm.setData("vehicle_type", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-slate-800">
                                    {vehicleTypes.map((vt) => <option key={vt} value={vt}>{vt}</option>)}
                                </select>
                                <input required type="number" placeholder="Year" value={vehicleForm.data.year} onChange={(e) => vehicleForm.setData("year", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-slate-800" />
                                <input required placeholder="Make (e.g. Freightliner)" value={vehicleForm.data.make} onChange={(e) => vehicleForm.setData("make", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-slate-800" />
                                <input required placeholder="Model (e.g. Cascadia)" value={vehicleForm.data.model} onChange={(e) => vehicleForm.setData("model", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-slate-800" />
                                <input required placeholder="VIN *" value={vehicleForm.data.vin} onChange={(e) => vehicleForm.setData("vin", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-slate-800" />
                                <input required placeholder="License Plate *" value={vehicleForm.data.license_plate} onChange={(e) => vehicleForm.setData("license_plate", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-slate-800" />
                                <input required placeholder="State (e.g. GA)" value={vehicleForm.data.registration_state} onChange={(e) => vehicleForm.setData("registration_state", e.target.value)} className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-slate-800" />
                                <div className="col-span-2 flex justify-end">
                                    <button type="submit" disabled={vehicleForm.processing} className="px-4 py-2 rounded-xl bg-vivid-red text-white font-bold">
                                        Save Vehicle
                                    </button>
                                </div>
                            </form>
                        )}

                        {company.vehicles.length === 0 ? (
                            <p className="text-xs text-slate-400 py-4 text-center">No vehicles added yet.</p>
                        ) : (
                            <div className="space-y-2.5">
                                {company.vehicles.map((v) => (
                                    <div key={v.id} className="flex items-center justify-between p-3 rounded-2xl border border-gray-200 text-xs">
                                        <div>
                                            <div className="font-bold text-slate-900">
                                                {v.unit_number || v.vehicle_uid} — {v.vehicle_type}
                                            </div>
                                            <div className="text-[11px] text-slate-500">
                                                {v.year} {v.make} {v.model} &bull; Plate: {v.license_plate} ({v.registration_state})
                                            </div>
                                        </div>
                                        {v.requires_cdl && (
                                            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold">
                                                CDL Required
                                            </span>
                                        )}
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
