import AuthenticatedLayout from "@/Layouts/AuthenticatedLayout";
import { Head, Link, router } from "@inertiajs/react";
import { useMemo, useState } from "react";

interface SubmissionItem {
    id: number;
    submission_uid: string;
    registration_type: string;
    applicant_name: string;
    documents_status: string;
    payment_status: string;
    status: string;
    admin_notes?: string | null;
    created_at: string;
    reviewed_at?: string | null;
    reviewer?: { id: number; name: string } | null;
    company?: any;
    driver?: any;
    vehicle?: any;
    dispatcher?: any;
}

interface Props {
    submissions: SubmissionItem[];
    registrationTypeLabels: Record<string, string>;
    counts: {
        all: number;
        pending_review: number;
        pending_documents: number;
        approved: number;
        rejected: number;
    };
    canApprove: boolean;
    flashSuccess?: string | null;
    generatedUploadLink?: string | null;
}

function registrationTypePill(type: string) {
    const map: Record<string, string> = {
        trucking_business: "bg-indigo-50 text-indigo-800 border-indigo-200",
        driver: "bg-emerald-50 text-emerald-800 border-emerald-200",
        dispatcher: "bg-violet-50 text-violet-800 border-violet-200",
        wft_own_vehicle: "bg-sky-50 text-sky-800 border-sky-200",
        wft_vehicle_driver: "bg-amber-50 text-amber-800 border-amber-200",
        wft_vehicle_only: "bg-rose-50 text-rose-800 border-rose-200",
    };
    return map[type] || "bg-slate-100 text-slate-700 border-slate-200";
}

function pill(status: string) {
    const map: Record<string, string> = {
        Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
        "Documents Complete":
            "bg-emerald-50 text-emerald-700 border-emerald-200",
        "Vehicle Complete": "bg-emerald-50 text-emerald-700 border-emerald-200",
        "Payment Set": "bg-emerald-50 text-emerald-700 border-emerald-200",
        "Pending Review": "bg-blue-50 text-dark-blue border-blue-200",
        "Pending Documents": "bg-amber-50 text-amber-800 border-amber-200",
        "Documents Pending": "bg-amber-50 text-amber-800 border-amber-200",
        Skipped: "bg-slate-100 text-slate-600 border-slate-200",
        "N/A": "bg-slate-100 text-slate-500 border-slate-200",
        Rejected: "bg-rose-100 text-rose-800 border-rose-300",
    };
    return map[status] || "bg-slate-100 text-slate-700 border-slate-200";
}

export default function ReviewQueue({
    submissions,
    registrationTypeLabels,
    counts,
    canApprove,
    flashSuccess,
    generatedUploadLink,
}: Props) {
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [search, setSearch] = useState("");
    const [selectedId, setSelectedId] = useState<number | null>(
        submissions[0]?.id ?? null,
    );
    const [actionMode, setActionMode] = useState<"none" | "reject" | "request">(
        "none",
    );
    const [actionNote, setActionNote] = useState("");
    const [processingAction, setProcessingAction] = useState(false);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return submissions.filter((s) => {
            if (statusFilter !== "all" && s.status !== statusFilter)
                return false;
            if (!q) return true;
            const typeLabel = (
                registrationTypeLabels[s.registration_type] ||
                s.registration_type
            ).toLowerCase();
            return (
                s.applicant_name.toLowerCase().includes(q) ||
                s.submission_uid.toLowerCase().includes(q) ||
                typeLabel.includes(q)
            );
        });
    }, [submissions, statusFilter, search, registrationTypeLabels]);

    const selected =
        submissions.find((s) => s.id === selectedId) || filtered[0] || null;

    const handleApprove = (sub: SubmissionItem) => {
        setProcessingAction(true);
        router.post(
            route("admin.registration.reviews.approve", sub.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setProcessingAction(false),
            },
        );
    };

    const handleReject = (sub: SubmissionItem) => {
        if (!actionNote.trim()) return;
        setProcessingAction(true);
        router.post(
            route("admin.registration.reviews.reject", sub.id),
            { reason: actionNote },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setActionMode("none");
                    setActionNote("");
                },
                onFinish: () => setProcessingAction(false),
            },
        );
    };

    const handleRequestInfo = (sub: SubmissionItem) => {
        setProcessingAction(true);
        router.post(
            route("admin.registration.reviews.request-info", sub.id),
            {
                message:
                    actionNote ||
                    "Please upload the missing registration documents.",
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setActionMode("none");
                    setActionNote("");
                },
                onFinish: () => setProcessingAction(false),
            },
        );
    };

    const serviceAgreement =
        selected?.company?.active_service_agreement ||
        selected?.vehicle?.service_agreements?.[0] ||
        null;

    const primaryVehicle =
        selected?.vehicle || selected?.company?.vehicles?.[0] || null;

    const docsList: {
        label: string;
        status: string;
        url?: string | null;
        file_name?: string | null;
    }[] = [];
    if (selected?.company?.documents && !selected.company.is_wft_company) {
        selected.company.documents.forEach((d: any) =>
            docsList.push({
                label: d.document_type.replace(/_/g, " "),
                status: d.status,
                url: d.google_drive_url,
                file_name: d.file_name,
            }),
        );
    }
    if (selected?.driver?.documents) {
        selected.driver.documents.forEach((d: any) =>
            docsList.push({
                label: d.document_type.replace(/_/g, " "),
                status: d.status,
                url: d.google_drive_url,
                file_name: d.file_name,
            }),
        );
    }

    return (
        <AuthenticatedLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 w-full">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
                            <span>Registration Review &amp; Approval</span>
                            <span className="text-[11px] bg-vivid-red text-white font-bold px-2.5 py-0.5 rounded-full">
                                Admin Queue
                            </span>
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Inspect submitted registrations across all types.
                            Only an authorized Admin can approve or reject
                            submissions.
                        </p>
                    </div>
                    <Link
                        href={route("admin.registration.index")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 self-start sm:self-auto"
                    >
                        &larr; Registration Center
                    </Link>
                </div>
            }
        >
            <Head title="Registration Review & Approval - Wright Finder Trans" />

            <div className="max-w-7xl mx-auto space-y-6">
                {flashSuccess && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                        {flashSuccess}
                    </div>
                )}

                {generatedUploadLink && (
                    <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-dark-blue space-y-1.5">
                        <div className="font-bold">
                            Secure Missing-Document Upload Link Created:
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <code className="bg-white px-3 py-1.5 rounded-lg border border-blue-200 text-[11px] break-all">
                                {generatedUploadLink}
                            </code>
                            <button
                                type="button"
                                onClick={() =>
                                    navigator.clipboard?.writeText(
                                        generatedUploadLink,
                                    )
                                }
                                className="px-3 py-1.5 rounded-lg bg-dark-blue text-white font-bold text-[11px]"
                            >
                                Copy Link
                            </button>
                        </div>
                    </div>
                )}

                {/* Filter Tabs + Search */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex flex-wrap gap-2">
                            {[
                                { id: "all", label: `All (${counts.all})` },
                                {
                                    id: "Pending Review",
                                    label: `Pending Review (${counts.pending_review})`,
                                },
                                {
                                    id: "Pending Documents",
                                    label: `Missing Documents (${counts.pending_documents})`,
                                },
                                {
                                    id: "Approved",
                                    label: `Approved (${counts.approved})`,
                                },
                                {
                                    id: "Rejected",
                                    label: `Rejected (${counts.rejected})`,
                                },
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setStatusFilter(tab.id)}
                                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                                        statusFilter === tab.id
                                            ? "bg-dark-blue text-white border-dark-blue shadow-sm"
                                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by Name, ID, or Type..."
                            className="h-10 w-full lg:w-72 rounded-xl border border-slate-300 bg-white px-3.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none"
                        />
                    </div>

                    {/* Submissions Table */}
                    <div className="overflow-x-auto">
                        {filtered.length === 0 ? (
                            <div className="py-12 text-center text-xs text-slate-400">
                                No registration submissions match your current
                                filter.
                            </div>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead className="bg-dark-blue text-white text-[11px] font-bold uppercase tracking-wider">
                                    <tr>
                                        <th className="py-3 px-4">
                                            Applicant / Business
                                        </th>
                                        <th className="py-3 px-4">
                                            Registration Type
                                        </th>
                                        <th className="py-3 px-4">
                                            Submitted Date
                                        </th>
                                        <th className="py-3 px-4">Documents</th>
                                        <th className="py-3 px-4">
                                            Payment Setup
                                        </th>
                                        <th className="py-3 px-4">Status</th>
                                        <th className="py-3 px-4 text-right">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filtered.map((s) => {
                                        const isSelected =
                                            selected?.id === s.id;
                                        return (
                                            <tr
                                                key={s.id}
                                                onClick={() => {
                                                    setSelectedId(s.id);
                                                    setActionMode("none");
                                                }}
                                                className={`cursor-pointer transition ${
                                                    isSelected
                                                        ? "bg-blue-50/70"
                                                        : "hover:bg-slate-50"
                                                }`}
                                            >
                                                <td className="py-3.5 px-4">
                                                    <div className="font-extrabold text-slate-900">
                                                        {s.applicant_name}
                                                    </div>
                                                    <div className="text-[10px] font-bold text-dark-purple">
                                                        {s.submission_uid}
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4 whitespace-nowrap">
                                                    <span
                                                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${registrationTypePill(s.registration_type)}`}
                                                    >
                                                        {registrationTypeLabels[
                                                            s.registration_type
                                                        ] ||
                                                            s.registration_type}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                                                    {new Date(
                                                        s.created_at,
                                                    ).toLocaleDateString()}
                                                </td>
                                                <td className="py-3.5 px-4 whitespace-nowrap">
                                                    <span
                                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${pill(s.documents_status)}`}
                                                    >
                                                        {s.documents_status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 whitespace-nowrap">
                                                    <span
                                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${pill(s.payment_status)}`}
                                                    >
                                                        {s.payment_status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 whitespace-nowrap">
                                                    <span
                                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${pill(s.status)}`}
                                                    >
                                                        {s.status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedId(s.id);
                                                            setActionMode(
                                                                "none",
                                                            );
                                                        }}
                                                        className="px-3 py-1 rounded-lg border border-dark-blue text-dark-blue hover:bg-dark-blue hover:text-white text-[11px] font-bold transition"
                                                    >
                                                        View
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* Selected Registration Details Panel */}
                {selected && (
                    <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                        <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-bold text-white">
                                    Registration Details —{" "}
                                    {selected.applicant_name} (
                                    {selected.submission_uid})
                                </h3>
                                <p className="text-[11px] text-white/75 flex items-center gap-2 mt-1 flex-wrap">
                                    <span
                                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${registrationTypePill(selected.registration_type)}`}
                                    >
                                        {registrationTypeLabels[
                                            selected.registration_type
                                        ] || selected.registration_type}
                                    </span>
                                    <span>
                                        &bull; Status: {selected.status}
                                    </span>
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {selected.company &&
                                    !selected.company.is_wft_company && (
                                        <Link
                                            href={route(
                                                "admin.companies.show",
                                                selected.company.id,
                                            )}
                                            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                                        >
                                            Open Company Profile
                                        </Link>
                                    )}
                                {selected.driver && (
                                    <Link
                                        href={route(
                                            "admin.drivers.show",
                                            selected.driver.id,
                                        )}
                                        className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                                    >
                                        Open Driver Profile
                                    </Link>
                                )}
                                {selected.vehicle && (
                                    <Link
                                        href={route(
                                            "admin.vehicles.show",
                                            selected.vehicle.id,
                                        )}
                                        className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                                    >
                                        Open Vehicle Profile
                                    </Link>
                                )}
                                {selected.dispatcher && (
                                    <Link
                                        href={route(
                                            "admin.dispatchers.show",
                                            selected.dispatcher.id,
                                        )}
                                        className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                                    >
                                        Open Dispatcher Profile
                                    </Link>
                                )}
                            </div>
                        </div>

                        <div className="p-6 space-y-5">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
                                {/* Business / Applicant Info */}
                                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                    <div className="bg-slate-100 px-4 py-2 font-extrabold text-dark-blue">
                                        Business / Applicant Information
                                    </div>
                                    <div className="p-4 space-y-1.5 text-slate-700">
                                        <div>
                                            <span className="text-slate-400">
                                                Applicant:
                                            </span>{" "}
                                            <strong>
                                                {selected.applicant_name}
                                            </strong>
                                        </div>
                                        {selected.company && (
                                            <>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Company:
                                                    </span>{" "}
                                                    <strong>
                                                        {
                                                            selected.company
                                                                .legal_name
                                                        }
                                                    </strong>{" "}
                                                    (
                                                    {
                                                        selected.company
                                                            .company_uid
                                                    }
                                                    )
                                                </div>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Contact:
                                                    </span>{" "}
                                                    {
                                                        selected.company
                                                            .owner_full_name
                                                    }{" "}
                                                    &bull;{" "}
                                                    {selected.company.email}{" "}
                                                    &bull;{" "}
                                                    {selected.company.phone}
                                                </div>
                                                <div>
                                                    <span className="text-slate-400">
                                                        USDOT / MC:
                                                    </span>{" "}
                                                    #
                                                    {
                                                        selected.company
                                                            .usdot_number
                                                    }
                                                    {selected.company.mc_number
                                                        ? ` / MC #${selected.company.mc_number}`
                                                        : ""}
                                                </div>
                                            </>
                                        )}
                                        {selected.dispatcher && (
                                            <>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Dispatcher UID:
                                                    </span>{" "}
                                                    <strong>
                                                        {
                                                            selected.dispatcher
                                                                .dispatcher_uid
                                                        }
                                                    </strong>
                                                </div>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Email / Phone:
                                                    </span>{" "}
                                                    {selected.dispatcher.email}{" "}
                                                    &bull;{" "}
                                                    {selected.dispatcher.phone}
                                                </div>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Access Level:
                                                    </span>{" "}
                                                    {
                                                        selected.dispatcher
                                                            .management_level
                                                    }{" "}
                                                    (
                                                    {
                                                        (
                                                            selected.dispatcher
                                                                .permissions ||
                                                            []
                                                        ).length
                                                    }{" "}
                                                    permissions)
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>

                                {/* Vehicle & Trailer Info */}
                                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                    <div className="bg-slate-100 px-4 py-2 font-extrabold text-dark-blue">
                                        Vehicle &amp; Trailer
                                    </div>
                                    <div className="p-4 space-y-1.5 text-slate-700">
                                        {primaryVehicle ? (
                                            <>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Vehicle:
                                                    </span>{" "}
                                                    <strong>
                                                        {
                                                            primaryVehicle.vehicle_uid
                                                        }
                                                    </strong>{" "}
                                                    —{" "}
                                                    {
                                                        primaryVehicle.vehicle_type
                                                    }{" "}
                                                    ({primaryVehicle.year}{" "}
                                                    {primaryVehicle.make}{" "}
                                                    {primaryVehicle.model})
                                                </div>
                                                <div>
                                                    <span className="text-slate-400">
                                                        VIN / Plate:
                                                    </span>{" "}
                                                    {primaryVehicle.vin} &bull;{" "}
                                                    {
                                                        primaryVehicle.license_plate
                                                    }{" "}
                                                    (
                                                    {
                                                        primaryVehicle.registration_state
                                                    }
                                                    )
                                                </div>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Truck Ownership:
                                                    </span>{" "}
                                                    <strong>
                                                        {
                                                            primaryVehicle.ownership_type
                                                        }
                                                    </strong>{" "}
                                                    (
                                                    {primaryVehicle.ownership_scope ===
                                                    "wft_owned"
                                                        ? "WFT-Owned"
                                                        : "Customer-Owned"}
                                                    )
                                                </div>
                                                {primaryVehicle.trailers
                                                    ?.length > 0 && (
                                                    <div>
                                                        <span className="text-slate-400">
                                                            Trailers:
                                                        </span>{" "}
                                                        {primaryVehicle.trailers
                                                            .map(
                                                                (t: any) =>
                                                                    `${t.trailer_uid} (${t.ownership_type}${t.provider_name ? ` - ${t.provider_name}` : ""})`,
                                                            )
                                                            .join(", ")}
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <span className="text-slate-400">
                                                No vehicle attached to this
                                                submission yet.
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Driver Information & Payment */}
                                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                    <div className="bg-slate-100 px-4 py-2 font-extrabold text-dark-blue">
                                        Driver / Dispatcher Payment (Separate
                                        Records)
                                    </div>
                                    <div className="p-4 space-y-1.5 text-slate-700">
                                        {selected.driver ? (
                                            <>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Driver:
                                                    </span>{" "}
                                                    <strong>
                                                        {
                                                            selected.driver
                                                                .full_legal_name
                                                        }
                                                    </strong>{" "}
                                                    (
                                                    {selected.driver.driver_uid}
                                                    )
                                                </div>
                                                <div>
                                                    <span className="text-slate-400">
                                                        License:
                                                    </span>{" "}
                                                    {
                                                        selected.driver
                                                            .license_category
                                                    }{" "}
                                                    (
                                                    {
                                                        selected.driver
                                                            .license_class
                                                    }
                                                    ) #
                                                    {
                                                        selected.driver
                                                            .license_number
                                                    }
                                                </div>
                                                {selected.driver
                                                    .active_payment_setup ? (
                                                    <div>
                                                        <span className="text-slate-400">
                                                            Driver Pay:
                                                        </span>{" "}
                                                        <strong>
                                                            {
                                                                selected.driver
                                                                    .active_payment_setup
                                                                    .payment_method
                                                            }
                                                        </strong>{" "}
                                                        —{" "}
                                                        {
                                                            selected.driver
                                                                .active_payment_setup
                                                                .rate_amount
                                                        }{" "}
                                                        (
                                                        {
                                                            selected.driver
                                                                .active_payment_setup
                                                                .payment_frequency
                                                        }
                                                        )
                                                    </div>
                                                ) : (
                                                    <div className="text-amber-700">
                                                        Driver payment skipped
                                                        (can be added later).
                                                    </div>
                                                )}
                                            </>
                                        ) : selected.dispatcher
                                              ?.active_payment_agreement ? (
                                            <div>
                                                <span className="text-slate-400">
                                                    Dispatcher Pay:
                                                </span>{" "}
                                                <strong>
                                                    {
                                                        selected.dispatcher
                                                            .active_payment_agreement
                                                            .payment_method
                                                    }
                                                </strong>{" "}
                                                —{" "}
                                                {
                                                    selected.dispatcher
                                                        .active_payment_agreement
                                                        .rate_amount
                                                }{" "}
                                                (
                                                {
                                                    selected.dispatcher
                                                        .active_payment_agreement
                                                        .payment_frequency
                                                }
                                                )
                                            </div>
                                        ) : (
                                            <span className="text-slate-400">
                                                No driver or dispatcher payment
                                                record attached.
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* WFT Dispatching & Business Management */}
                                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                    <div className="bg-slate-100 px-4 py-2 font-extrabold text-dark-blue">
                                        WFT Dispatching &amp; Business
                                        Management
                                    </div>
                                    <div className="p-4 space-y-1.5 text-slate-700">
                                        {serviceAgreement ? (
                                            <>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Dispatching Service:
                                                    </span>{" "}
                                                    {serviceAgreement.dispatching_enabled
                                                        ? `Selected — ${serviceAgreement.dispatching_rate_amount || "TBD"} (${serviceAgreement.dispatching_pricing_type === "percentage" ? "%" : "$"} / ${serviceAgreement.dispatching_billing_frequency})`
                                                        : "Not selected"}
                                                </div>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Business Management:
                                                    </span>{" "}
                                                    {serviceAgreement.business_mgmt_enabled
                                                        ? `Selected — ${serviceAgreement.business_mgmt_rate_amount || "TBD"} (${serviceAgreement.business_mgmt_pricing_type === "percentage" ? "%" : "$"} / ${serviceAgreement.business_mgmt_billing_frequency})`
                                                        : "Not selected"}
                                                </div>
                                                <div>
                                                    <span className="text-slate-400">
                                                        Payment Methods:
                                                    </span>{" "}
                                                    {(
                                                        serviceAgreement.payment_methods ||
                                                        []
                                                    ).join(", ") || "None"}
                                                </div>
                                                {serviceAgreement.agreement_google_drive_url && (
                                                    <div>
                                                        <a
                                                            href={
                                                                serviceAgreement.agreement_google_drive_url
                                                            }
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-dark-blue font-bold underline"
                                                        >
                                                            View Signed
                                                            Agreement (Google
                                                            Drive)
                                                        </a>
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <span className="text-slate-400">
                                                No WFT service fee agreement
                                                configured yet.
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Uploaded Documents */}
                            {docsList.length > 0 && (
                                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                                    <div className="bg-slate-100 px-4 py-2 text-xs font-extrabold text-dark-blue">
                                        Uploaded &amp; Required Documents
                                        (Google Drive Links)
                                    </div>
                                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                                        {docsList.map((doc, i) => (
                                            <div
                                                key={i}
                                                className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                                            >
                                                <div className="min-w-0">
                                                    <div className="font-bold text-slate-800 capitalize truncate">
                                                        {doc.label}
                                                    </div>
                                                    {doc.url ? (
                                                        <a
                                                            href={doc.url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-[11px] text-dark-blue underline truncate block"
                                                        >
                                                            {doc.file_name ||
                                                                "View Drive File"}
                                                        </a>
                                                    ) : (
                                                        <span className="text-[11px] text-slate-400">
                                                            Not uploaded
                                                        </span>
                                                    )}
                                                </div>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${pill(doc.status)}`}
                                                >
                                                    {doc.status}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {selected.admin_notes && (
                                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
                                    <strong>Admin Notes:</strong>{" "}
                                    {selected.admin_notes}
                                </div>
                            )}

                            {/* Inline Request Info or Reject Drawer */}
                            {actionMode !== "none" && canApprove && (
                                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                                    <div className="text-xs font-extrabold text-dark-blue">
                                        {actionMode === "reject"
                                            ? "Enter Rejection Reason (Required):"
                                            : "Request Missing Information / Send Secure Upload Link:"}
                                    </div>
                                    <textarea
                                        rows={2}
                                        value={actionNote}
                                        onChange={(e) =>
                                            setActionNote(e.target.value)
                                        }
                                        placeholder={
                                            actionMode === "reject"
                                                ? "Explain why this registration is being rejected..."
                                                : "Specify which missing documents or corrections are needed..."
                                        }
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                                    />
                                    <div className="flex justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setActionMode("none");
                                                setActionNote("");
                                            }}
                                            className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            disabled={
                                                processingAction ||
                                                (actionMode === "reject" &&
                                                    !actionNote.trim())
                                            }
                                            onClick={() =>
                                                actionMode === "reject"
                                                    ? handleReject(selected)
                                                    : handleRequestInfo(
                                                          selected,
                                                      )
                                            }
                                            className={`px-5 py-2 rounded-xl text-white text-xs font-bold disabled:opacity-40 ${
                                                actionMode === "reject"
                                                    ? "bg-vivid-red"
                                                    : "bg-dark-blue"
                                            }`}
                                        >
                                            {actionMode === "reject"
                                                ? "Confirm Reject"
                                                : "Send Request & Update Status"}
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-dark-blue">
                                Missing documents can be requested from the
                                applicant anytime.{" "}
                                <strong>
                                    Approvals and rejections are performed by
                                    authorized Admins only.
                                </strong>
                            </div>

                            {/* Action Buttons */}
                            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                                {canApprove ? (
                                    <div className="flex flex-wrap items-center gap-3">
                                        <button
                                            type="button"
                                            disabled={
                                                processingAction ||
                                                selected.status === "Approved"
                                            }
                                            onClick={() =>
                                                handleApprove(selected)
                                            }
                                            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm disabled:opacity-40 transition"
                                        >
                                            ✓ Approve Registration
                                        </button>
                                        <button
                                            type="button"
                                            disabled={processingAction}
                                            onClick={() =>
                                                setActionMode("request")
                                            }
                                            className="px-5 py-2.5 rounded-xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-bold shadow-sm transition"
                                        >
                                            Request Missing Information
                                        </button>
                                        <button
                                            type="button"
                                            disabled={
                                                processingAction ||
                                                selected.status === "Rejected"
                                            }
                                            onClick={() =>
                                                setActionMode("reject")
                                            }
                                            className="px-5 py-2.5 rounded-xl bg-vivid-red hover:bg-red-700 text-white text-xs font-bold shadow-sm disabled:opacity-40 transition"
                                        >
                                            ✕ Reject
                                        </button>
                                    </div>
                                ) : (
                                    <span className="text-xs font-bold text-amber-700">
                                        View-only: Only an authorized Admin can
                                        approve or reject submissions.
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
