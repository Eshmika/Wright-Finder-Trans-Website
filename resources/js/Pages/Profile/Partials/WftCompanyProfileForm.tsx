import { useForm } from "@inertiajs/react";
import { FormEventHandler, useState } from "react";

interface OwnerEntry {
    name: string;
    ownership_percentage: string;
    title: string;
    phone: string;
    email: string;
}

interface BankEntry {
    bank_name: string;
    account_holder_name: string;
    account_type: string;
    routing_number: string;
    account_number: string;
    zelle_contact: string;
    is_primary: boolean;
    notes: string;
}

interface AdditionalNumberEntry {
    label: string;
    value: string;
}

interface FactoringInfo {
    enabled: boolean;
    company_name: string;
    contact_name: string;
    phone: string;
    email: string;
    account_number: string;
    fee_percentage: string;
    notice_of_assignment_date: string;
    notes: string;
}

interface Props {
    wftCompany: any;
}

const INPUT_BASE =
    "h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15 transition";

const LABEL_BASE =
    "block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1";

function formatPhone(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export default function WftCompanyProfileForm({ wftCompany }: Props) {
    const initialOwners: OwnerEntry[] =
        Array.isArray(wftCompany?.owners) && wftCompany.owners.length > 0
            ? wftCompany.owners.map((o: any) => ({
                  name: o.name || "",
                  ownership_percentage:
                      o.ownership_percentage !== undefined &&
                      o.ownership_percentage !== null
                          ? String(o.ownership_percentage)
                          : "",
                  title: o.title || "",
                  phone: o.phone || "",
                  email: o.email || "",
              }))
            : [
                  {
                      name:
                          wftCompany?.owner_full_name ||
                          "Wright Finder Trans LLC",
                      ownership_percentage: "100",
                      title: "Owner / Managing Member",
                      phone: wftCompany?.owner_phone || "",
                      email: wftCompany?.owner_email || "",
                  },
              ];

    const initialBanks: BankEntry[] = Array.isArray(wftCompany?.bank_accounts)
        ? wftCompany.bank_accounts.map((b: any) => ({
              bank_name: b.bank_name || "",
              account_holder_name: b.account_holder_name || "",
              account_type: b.account_type || "Business Checking",
              routing_number: b.routing_number || "",
              account_number: b.account_number || "",
              zelle_contact: b.zelle_contact || "",
              is_primary: Boolean(b.is_primary),
              notes: b.notes || "",
          }))
        : [];

    const initialExtraNumbers: AdditionalNumberEntry[] = Array.isArray(
        wftCompany?.additional_numbers,
    )
        ? wftCompany.additional_numbers.map((n: any) => ({
              label: n.label || "",
              value: n.value || "",
          }))
        : [];

    const f = wftCompany?.factoring_info || {};
    const initialFactoring: FactoringInfo = {
        enabled: Boolean(f.enabled),
        company_name: f.company_name || "",
        contact_name: f.contact_name || "",
        phone: f.phone || "",
        email: f.email || "",
        account_number: f.account_number || "",
        fee_percentage:
            f.fee_percentage !== undefined && f.fee_percentage !== null
                ? String(f.fee_percentage)
                : "",
        notice_of_assignment_date: f.notice_of_assignment_date || "",
        notes: f.notes || "",
    };

    const [sameAsPhysical, setSameAsPhysical] = useState(
        Boolean(
            wftCompany?.mailing_address &&
            wftCompany?.address &&
            wftCompany.mailing_address === wftCompany.address,
        ),
    );

    const { data, setData, post, processing, errors } = useForm<{
        legal_name: string;
        dba_name: string;
        owners: OwnerEntry[];
        address: string;
        mailing_address: string;
        phone: string;
        owner_phone: string;
        manager_phone: string;
        fax_number: string;
        email: string;
        secondary_email: string;
        owner_email: string;
        usdot_number: string;
        mc_number: string;
        kyu_number: string;
        ff_number: string;
        ein_number: string;
        scac_code: string;
        ucr_number: string;
        ifta_number: string;
        additional_numbers: AdditionalNumberEntry[];
        bank_accounts: BankEntry[];
        factoring_info: FactoringInfo;
        logo: File | null;
    }>({
        legal_name: wftCompany?.legal_name || "Wright Finder Trans LLC",
        dba_name: wftCompany?.dba_name || "",
        owners: initialOwners,
        address: wftCompany?.address || "",
        mailing_address: wftCompany?.mailing_address || "",
        phone: wftCompany?.phone || "",
        owner_phone: wftCompany?.owner_phone || "",
        manager_phone: wftCompany?.manager_phone || "",
        fax_number: wftCompany?.fax_number || "",
        email: wftCompany?.email || "",
        secondary_email: wftCompany?.secondary_email || "",
        owner_email: wftCompany?.owner_email || "",
        usdot_number: wftCompany?.usdot_number || "",
        mc_number: wftCompany?.mc_number || "",
        kyu_number: wftCompany?.kyu_number || "",
        ff_number: wftCompany?.ff_number || "",
        ein_number: wftCompany?.ein_number || "",
        scac_code: wftCompany?.scac_code || "",
        ucr_number: wftCompany?.ucr_number || "",
        ifta_number: wftCompany?.ifta_number || "",
        additional_numbers: initialExtraNumbers,
        bank_accounts: initialBanks,
        factoring_info: initialFactoring,
        logo: null,
    });

    const totalOwnershipPct = data.owners.reduce(
        (sum, o) => sum + (parseFloat(o.ownership_percentage) || 0),
        0,
    );

    // Owner helpers
    const addOwner = () =>
        setData("owners", [
            ...data.owners,
            {
                name: "",
                ownership_percentage: "",
                title: "Co-Owner",
                phone: "",
                email: "",
            },
        ]);
    const updateOwner = (idx: number, patch: Partial<OwnerEntry>) => {
        const next = [...data.owners];
        next[idx] = { ...next[idx], ...patch };
        setData("owners", next);
    };
    const removeOwner = (idx: number) =>
        setData(
            "owners",
            data.owners.filter((_, i) => i !== idx),
        );

    // Bank helpers
    const addBank = () =>
        setData("bank_accounts", [
            ...data.bank_accounts,
            {
                bank_name: "",
                account_holder_name: data.legal_name,
                account_type: "Business Checking",
                routing_number: "",
                account_number: "",
                zelle_contact: "",
                is_primary: data.bank_accounts.length === 0,
                notes: "",
            },
        ]);
    const updateBank = (idx: number, patch: Partial<BankEntry>) => {
        const next = data.bank_accounts.map((b, i) => {
            if (patch.is_primary && i !== idx)
                return { ...b, is_primary: false };
            return i === idx ? { ...b, ...patch } : b;
        });
        setData("bank_accounts", next);
    };
    const removeBank = (idx: number) =>
        setData(
            "bank_accounts",
            data.bank_accounts.filter((_, i) => i !== idx),
        );

    // Extra regulatory numbers helpers
    const addExtraNumber = () =>
        setData("additional_numbers", [
            ...data.additional_numbers,
            { label: "", value: "" },
        ]);
    const updateExtraNumber = (
        idx: number,
        patch: Partial<AdditionalNumberEntry>,
    ) => {
        const next = [...data.additional_numbers];
        next[idx] = { ...next[idx], ...patch };
        setData("additional_numbers", next);
    };
    const removeExtraNumber = (idx: number) =>
        setData(
            "additional_numbers",
            data.additional_numbers.filter((_, i) => i !== idx),
        );

    const updateFactoring = (patch: Partial<FactoringInfo>) =>
        setData("factoring_info", { ...data.factoring_info, ...patch });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route("profile.wft-company.update"), {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const allErrorMessages = Object.values(errors).filter(Boolean);

    return (
        <form onSubmit={submit} className="space-y-6 text-xs">
            {allErrorMessages.length > 0 && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-vivid-red font-semibold space-y-1">
                    <div className="font-extrabold">
                        Please fix the following before saving:
                    </div>
                    {allErrorMessages.map((msg, i) => (
                        <div key={i}>&bull; {String(msg)}</div>
                    ))}
                </div>
            )}

            {/* 1. LEGAL IDENTITY & LOGO */}
            <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                <div className="bg-dark-blue px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b-2 border-vivid-red">
                    <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-white p-1.5 shadow flex items-center justify-center shrink-0">
                            <img
                                src={
                                    wftCompany?.logo_google_drive_url ||
                                    "/storage/images/logo.webp"
                                }
                                alt="Wright Finder Trans LLC"
                                className="h-8 w-auto object-contain"
                                onError={(e) => {
                                    (e.target as HTMLImageElement).src =
                                        "/storage/images/logo.webp";
                                }}
                            />
                        </div>
                        <div>
                            <h3 className="text-sm font-extrabold text-white flex items-center gap-2 flex-wrap">
                                <span>
                                    Wright Finder Trans LLC — Company Profile
                                </span>
                                {wftCompany?.company_uid && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-white text-[10px] font-bold">
                                        {wftCompany.company_uid}
                                    </span>
                                )}
                                <span className="px-2.5 py-0.5 rounded-full bg-vivid-red text-white text-[10px] font-bold">
                                    System Owner Carrier
                                </span>
                            </h3>
                            <p className="text-[11px] text-white/75 mt-0.5">
                                Primary carrier details for Wright Finder Trans
                                LLC — automatically used across WFT
                                registrations and invoices.
                            </p>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="px-5 py-2.5 rounded-xl bg-vivid-red hover:bg-red-600 text-white text-xs font-bold shadow-sm transition disabled:opacity-60"
                    >
                        {processing ? "Saving..." : "Save Company Profile"}
                    </button>
                </div>

                <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    <div>
                        <label className={LABEL_BASE}>Legal Name *</label>
                        <input
                            required
                            value={data.legal_name}
                            onChange={(e) =>
                                setData("legal_name", e.target.value)
                            }
                            placeholder="Wright Finder Trans LLC"
                            className={INPUT_BASE}
                        />
                    </div>
                    <div>
                        <label className={LABEL_BASE}>
                            DBA (Doing Business As)
                        </label>
                        <input
                            value={data.dba_name}
                            onChange={(e) =>
                                setData("dba_name", e.target.value)
                            }
                            placeholder="Wright Finder Trans"
                            className={INPUT_BASE}
                        />
                    </div>
                    <div>
                        <label className={LABEL_BASE}>
                            Company Logo (Google Drive)
                        </label>
                        <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.svg"
                            onChange={(e) =>
                                setData("logo", e.target.files?.[0] || null)
                            }
                            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-[11px] text-slate-700"
                        />
                    </div>
                </div>
            </div>

            {/* 2. OWNERS & OWNERSHIP PERCENTAGE (MULTIPLE OWNERS) */}
            <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                <div className="bg-dark-blue px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                            Owners &amp; Ownership Percentage
                        </h3>
                        <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                                Math.abs(totalOwnershipPct - 100) < 0.01
                                    ? "bg-emerald-500 text-white"
                                    : totalOwnershipPct > 100
                                      ? "bg-vivid-red text-white"
                                      : "bg-amber-400 text-slate-900"
                            }`}
                        >
                            Total:{" "}
                            {totalOwnershipPct.toFixed(
                                totalOwnershipPct % 1 === 0 ? 0 : 2,
                            )}
                            %
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={addOwner}
                        className="px-3.5 py-1.5 rounded-xl bg-vivid-red hover:bg-red-600 text-white text-[11px] font-bold transition"
                    >
                        + Add Owner
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    {data.owners.map((owner, idx) => (
                        <div
                            key={idx}
                            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-extrabold text-dark-blue uppercase">
                                    Owner #{idx + 1}{" "}
                                    {idx === 0 ? "(Primary)" : ""}
                                </span>
                                {data.owners.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => removeOwner(idx)}
                                        className="text-[11px] font-bold text-vivid-red hover:underline"
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                                <div>
                                    <label className={LABEL_BASE}>
                                        Owner Full Name *
                                    </label>
                                    <input
                                        required
                                        value={owner.name}
                                        onChange={(e) =>
                                            updateOwner(idx, {
                                                name: e.target.value,
                                            })
                                        }
                                        placeholder="Full legal name"
                                        className={INPUT_BASE}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_BASE}>
                                        Ownership % *
                                    </label>
                                    <input
                                        required
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max="100"
                                        value={owner.ownership_percentage}
                                        onChange={(e) =>
                                            updateOwner(idx, {
                                                ownership_percentage:
                                                    e.target.value,
                                            })
                                        }
                                        placeholder="e.g. 50"
                                        className={INPUT_BASE}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_BASE}>
                                        Title / Role
                                    </label>
                                    <input
                                        value={owner.title}
                                        onChange={(e) =>
                                            updateOwner(idx, {
                                                title: e.target.value,
                                            })
                                        }
                                        placeholder="Managing Member"
                                        className={INPUT_BASE}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_BASE}>
                                        Direct Phone
                                    </label>
                                    <input
                                        value={owner.phone}
                                        onChange={(e) =>
                                            updateOwner(idx, {
                                                phone: formatPhone(
                                                    e.target.value,
                                                ),
                                            })
                                        }
                                        placeholder="(555) 123-4567"
                                        className={INPUT_BASE}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_BASE}>
                                        Direct Email
                                    </label>
                                    <input
                                        type="email"
                                        value={owner.email}
                                        onChange={(e) =>
                                            updateOwner(idx, {
                                                email: e.target.value,
                                            })
                                        }
                                        placeholder="owner@wrightfindertrans.com"
                                        className={INPUT_BASE}
                                    />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* 3. ADDRESSES (PHYSICAL & MAILING) + CONTACT NUMBERS & EMAILS */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Addresses */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="bg-dark-blue px-6 py-3.5">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                            Addresses (Physical &amp; Mailing)
                        </h3>
                    </div>
                    <div className="p-6 space-y-4">
                        <div>
                            <label className={LABEL_BASE}>
                                Physical Address *
                            </label>
                            <textarea
                                required
                                rows={2}
                                value={data.address}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setData((prev) => ({
                                        ...prev,
                                        address: val,
                                        mailing_address: sameAsPhysical
                                            ? val
                                            : prev.mailing_address,
                                    }));
                                }}
                                placeholder="4814 Horseman Dr NE, Roanoke, VA 24019"
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-dark-blue focus:outline-none focus:ring-2 focus:ring-dark-blue/15"
                            />
                        </div>

                        <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                            <input
                                type="checkbox"
                                checked={sameAsPhysical}
                                onChange={(e) => {
                                    const checked = e.target.checked;
                                    setSameAsPhysical(checked);
                                    if (checked) {
                                        setData(
                                            "mailing_address",
                                            data.address,
                                        );
                                    }
                                }}
                                className="rounded border-slate-300 text-vivid-red focus:ring-vivid-red"
                            />
                            <span>
                                Mailing Address is the same as Physical Address
                            </span>
                        </label>

                        <div>
                            <label className={LABEL_BASE}>
                                Mailing Address
                            </label>
                            <textarea
                                rows={2}
                                disabled={sameAsPhysical}
                                value={
                                    sameAsPhysical
                                        ? data.address
                                        : data.mailing_address
                                }
                                onChange={(e) =>
                                    setData("mailing_address", e.target.value)
                                }
                                placeholder="P.O. Box or alternate mailing address"
                                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 focus:border-dark-blue focus:outline-none"
                            />
                        </div>
                    </div>
                </div>

                {/* Phone Numbers & Emails */}
                <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                    <div className="bg-dark-blue px-6 py-3.5">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                            Phone Numbers &amp; Emails
                        </h3>
                    </div>
                    <div className="p-6 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                                <label className={LABEL_BASE}>
                                    Business Number *
                                </label>
                                <input
                                    required
                                    value={data.phone}
                                    onChange={(e) =>
                                        setData(
                                            "phone",
                                            formatPhone(e.target.value),
                                        )
                                    }
                                    placeholder="(540) 555-0199"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>
                                    Owner Number
                                </label>
                                <input
                                    value={data.owner_phone}
                                    onChange={(e) =>
                                        setData(
                                            "owner_phone",
                                            formatPhone(e.target.value),
                                        )
                                    }
                                    placeholder="(540) 555-0101"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>
                                    Manager Number
                                </label>
                                <input
                                    value={data.manager_phone}
                                    onChange={(e) =>
                                        setData(
                                            "manager_phone",
                                            formatPhone(e.target.value),
                                        )
                                    }
                                    placeholder="(540) 555-0102"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>Fax Number</label>
                                <input
                                    value={data.fax_number}
                                    onChange={(e) =>
                                        setData(
                                            "fax_number",
                                            formatPhone(e.target.value),
                                        )
                                    }
                                    placeholder="(540) 555-0198"
                                    className={INPUT_BASE}
                                />
                            </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className={LABEL_BASE}>
                                    Business Email *
                                </label>
                                <input
                                    required
                                    type="email"
                                    value={data.email}
                                    onChange={(e) =>
                                        setData("email", e.target.value)
                                    }
                                    placeholder="contact@wrightfindertrans.com"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>
                                    Second Business Email
                                </label>
                                <input
                                    type="email"
                                    value={data.secondary_email}
                                    onChange={(e) =>
                                        setData(
                                            "secondary_email",
                                            e.target.value,
                                        )
                                    }
                                    placeholder="billing@wrightfindertrans.com"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>
                                    Owner Email
                                </label>
                                <input
                                    type="email"
                                    value={data.owner_email}
                                    onChange={(e) =>
                                        setData("owner_email", e.target.value)
                                    }
                                    placeholder="owner@wrightfindertrans.com"
                                    className={INPUT_BASE}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 4. CARRIER AUTHORITY, TAX & REGULATORY NUMBERS */}
            <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                <div className="bg-dark-blue px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                        Carrier Authority, Tax &amp; Regulatory Numbers
                    </h3>
                    <button
                        type="button"
                        onClick={addExtraNumber}
                        className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition"
                    >
                        + Add Custom Permit / ID
                    </button>
                </div>
                <div className="p-6 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <div>
                            <label className={LABEL_BASE}>USDOT Number *</label>
                            <input
                                required
                                value={data.usdot_number}
                                onChange={(e) =>
                                    setData("usdot_number", e.target.value)
                                }
                                placeholder="e.g. 1234567"
                                className={INPUT_BASE}
                            />
                        </div>
                        <div>
                            <label className={LABEL_BASE}>MC Number</label>
                            <input
                                value={data.mc_number}
                                onChange={(e) =>
                                    setData("mc_number", e.target.value)
                                }
                                placeholder="e.g. MC-765432"
                                className={INPUT_BASE}
                            />
                        </div>
                        <div>
                            <label className={LABEL_BASE}>KYU Number</label>
                            <input
                                value={data.kyu_number}
                                onChange={(e) =>
                                    setData("kyu_number", e.target.value)
                                }
                                placeholder="Kentucky Weight Distance #"
                                className={INPUT_BASE}
                            />
                        </div>
                        <div>
                            <label className={LABEL_BASE}>
                                FF # (Freight Forwarder)
                            </label>
                            <input
                                value={data.ff_number}
                                onChange={(e) =>
                                    setData("ff_number", e.target.value)
                                }
                                placeholder="e.g. FF-12345"
                                className={INPUT_BASE}
                            />
                        </div>
                        <div>
                            <label className={LABEL_BASE}>EIN Number</label>
                            <input
                                value={data.ein_number}
                                onChange={(e) =>
                                    setData("ein_number", e.target.value)
                                }
                                placeholder="XX-XXXXXXX"
                                className={INPUT_BASE}
                            />
                        </div>
                        <div>
                            <label className={LABEL_BASE}>SCAC Code</label>
                            <input
                                value={data.scac_code}
                                onChange={(e) =>
                                    setData(
                                        "scac_code",
                                        e.target.value.toUpperCase(),
                                    )
                                }
                                placeholder="e.g. WFTL"
                                className={`${INPUT_BASE} uppercase`}
                            />
                        </div>
                        <div>
                            <label className={LABEL_BASE}>UCR Number</label>
                            <input
                                value={data.ucr_number}
                                onChange={(e) =>
                                    setData("ucr_number", e.target.value)
                                }
                                placeholder="Unified Carrier Reg #"
                                className={INPUT_BASE}
                            />
                        </div>
                        <div>
                            <label className={LABEL_BASE}>IFTA Account #</label>
                            <input
                                value={data.ifta_number}
                                onChange={(e) =>
                                    setData("ifta_number", e.target.value)
                                }
                                placeholder="IFTA License #"
                                className={INPUT_BASE}
                            />
                        </div>
                    </div>

                    {data.additional_numbers.length > 0 && (
                        <div className="pt-3 border-t border-slate-100 space-y-2.5">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-dark-blue">
                                Additional Permits &amp; Regulatory IDs (NY HUT,
                                OR, NM, CA, etc.)
                            </div>
                            {data.additional_numbers.map((item, idx) => (
                                <div
                                    key={idx}
                                    className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
                                >
                                    <div className="sm:col-span-5">
                                        <input
                                            required
                                            value={item.label}
                                            onChange={(e) =>
                                                updateExtraNumber(idx, {
                                                    label: e.target.value,
                                                })
                                            }
                                            placeholder="Permit / ID Name (e.g. NY HUT, NM WDT)"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div className="sm:col-span-6">
                                        <input
                                            required
                                            value={item.value}
                                            onChange={(e) =>
                                                updateExtraNumber(idx, {
                                                    value: e.target.value,
                                                })
                                            }
                                            placeholder="Number / Value"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div className="sm:col-span-1 text-right">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                removeExtraNumber(idx)
                                            }
                                            className="text-vivid-red font-bold hover:underline"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* 5. BANK INFORMATION (MULTIPLE BANKS) */}
            <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                <div className="bg-dark-blue px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                            Bank Information (Multiple Banks Supported)
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={addBank}
                        className="px-3.5 py-1.5 rounded-xl bg-vivid-red hover:bg-red-600 text-white text-[11px] font-bold transition"
                    >
                        + Add Bank Account
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    {data.bank_accounts.length === 0 ? (
                        <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-300 p-6 text-center text-slate-500">
                            No bank accounts added yet. Click{" "}
                            <strong>+ Add Bank Account</strong> to store WFT
                            operating, payroll, or reserve accounts.
                        </div>
                    ) : (
                        data.bank_accounts.map((bank, idx) => (
                            <div
                                key={idx}
                                className={`p-4 rounded-2xl border space-y-3 ${
                                    bank.is_primary
                                        ? "bg-blue-50/40 border-dark-blue/30"
                                        : "bg-slate-50 border-slate-200"
                                }`}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-3">
                                        <span className="text-[11px] font-extrabold text-dark-blue uppercase">
                                            Bank #{idx + 1}
                                        </span>
                                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-emerald-700">
                                            <input
                                                type="checkbox"
                                                checked={bank.is_primary}
                                                onChange={(e) =>
                                                    updateBank(idx, {
                                                        is_primary:
                                                            e.target.checked,
                                                    })
                                                }
                                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                            />
                                            <span>Primary Operating Bank</span>
                                        </label>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => removeBank(idx)}
                                        className="text-[11px] font-bold text-vivid-red hover:underline"
                                    >
                                        Remove Bank
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Bank Name *
                                        </label>
                                        <input
                                            required
                                            value={bank.bank_name}
                                            onChange={(e) =>
                                                updateBank(idx, {
                                                    bank_name: e.target.value,
                                                })
                                            }
                                            placeholder="e.g. Chase, Bank of America"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Account Holder Name
                                        </label>
                                        <input
                                            value={bank.account_holder_name}
                                            onChange={(e) =>
                                                updateBank(idx, {
                                                    account_holder_name:
                                                        e.target.value,
                                                })
                                            }
                                            placeholder="Wright Finder Trans LLC"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Account Type
                                        </label>
                                        <select
                                            value={bank.account_type}
                                            onChange={(e) =>
                                                updateBank(idx, {
                                                    account_type:
                                                        e.target.value,
                                                })
                                            }
                                            className={INPUT_BASE}
                                        >
                                            <option value="Business Checking">
                                                Business Checking
                                            </option>
                                            <option value="Business Savings">
                                                Business Savings
                                            </option>
                                            <option value="Payroll Account">
                                                Payroll Account
                                            </option>
                                            <option value="Escrow / Reserve">
                                                Escrow / Reserve
                                            </option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Routing Number (ABA)
                                        </label>
                                        <input
                                            value={bank.routing_number}
                                            onChange={(e) =>
                                                updateBank(idx, {
                                                    routing_number:
                                                        e.target.value,
                                                })
                                            }
                                            placeholder="9-digit routing #"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Account Number
                                        </label>
                                        <input
                                            value={bank.account_number}
                                            onChange={(e) =>
                                                updateBank(idx, {
                                                    account_number:
                                                        e.target.value,
                                                })
                                            }
                                            placeholder="Account number"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_BASE}>
                                            Zelle Email / Phone
                                        </label>
                                        <input
                                            value={bank.zelle_contact}
                                            onChange={(e) =>
                                                updateBank(idx, {
                                                    zelle_contact:
                                                        e.target.value,
                                                })
                                            }
                                            placeholder="Optional Zelle contact"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                    <div className="sm:col-span-3">
                                        <label className={LABEL_BASE}>
                                            Bank Notes
                                        </label>
                                        <input
                                            value={bank.notes}
                                            onChange={(e) =>
                                                updateBank(idx, {
                                                    notes: e.target.value,
                                                })
                                            }
                                            placeholder="e.g. Used for settlements / fuel card payments"
                                            className={INPUT_BASE}
                                        />
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* 6. FACTORING INFORMATION */}
            <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
                <div className="bg-dark-blue px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                        Factoring Information
                    </h3>
                    <label className="inline-flex items-center gap-2 cursor-pointer text-[11px] font-bold text-white">
                        <input
                            type="checkbox"
                            checked={data.factoring_info.enabled}
                            onChange={(e) =>
                                updateFactoring({ enabled: e.target.checked })
                            }
                            className="rounded border-white/40 text-vivid-red focus:ring-vivid-red"
                        />
                        <span>Active Factoring Agreement</span>
                    </label>
                </div>

                <div className="p-6">
                    {!data.factoring_info.enabled ? (
                        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-slate-500">
                            Toggle <strong>Active Factoring Agreement</strong>{" "}
                            above to enter factoring company details, contact
                            info, account #, fee %, and Notice of Assignment
                            date.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className={LABEL_BASE}>
                                    Factoring Company Name
                                </label>
                                <input
                                    value={data.factoring_info.company_name}
                                    onChange={(e) =>
                                        updateFactoring({
                                            company_name: e.target.value,
                                        })
                                    }
                                    placeholder="e.g. RTS Financial, Apex Capital"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>
                                    Representative / Contact Name
                                </label>
                                <input
                                    value={data.factoring_info.contact_name}
                                    onChange={(e) =>
                                        updateFactoring({
                                            contact_name: e.target.value,
                                        })
                                    }
                                    placeholder="Account manager name"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>
                                    Factoring Phone
                                </label>
                                <input
                                    value={data.factoring_info.phone}
                                    onChange={(e) =>
                                        updateFactoring({
                                            phone: formatPhone(e.target.value),
                                        })
                                    }
                                    placeholder="(800) 555-0199"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>
                                    Factoring Email
                                </label>
                                <input
                                    type="email"
                                    value={data.factoring_info.email}
                                    onChange={(e) =>
                                        updateFactoring({
                                            email: e.target.value,
                                        })
                                    }
                                    placeholder="billing@factoring.com"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>
                                    Account / Client #
                                </label>
                                <input
                                    value={data.factoring_info.account_number}
                                    onChange={(e) =>
                                        updateFactoring({
                                            account_number: e.target.value,
                                        })
                                    }
                                    placeholder="Client ID / Account #"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>
                                    Factoring Fee (%)
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max="100"
                                    value={data.factoring_info.fee_percentage}
                                    onChange={(e) =>
                                        updateFactoring({
                                            fee_percentage: e.target.value,
                                        })
                                    }
                                    placeholder="e.g. 2.5"
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div>
                                <label className={LABEL_BASE}>
                                    Notice of Assignment Date
                                </label>
                                <input
                                    type="date"
                                    value={
                                        data.factoring_info
                                            .notice_of_assignment_date
                                    }
                                    onChange={(e) =>
                                        updateFactoring({
                                            notice_of_assignment_date:
                                                e.target.value,
                                        })
                                    }
                                    className={INPUT_BASE}
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className={LABEL_BASE}>
                                    Factoring Remittance / Notes
                                </label>
                                <input
                                    value={data.factoring_info.notes}
                                    onChange={(e) =>
                                        updateFactoring({
                                            notes: e.target.value,
                                        })
                                    }
                                    placeholder="Remittance address, reserve rules, or special instructions"
                                    className={INPUT_BASE}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Sticky / Bottom Save Action */}
            <div className="flex justify-end">
                <button
                    type="submit"
                    disabled={processing}
                    className="px-7 py-3 rounded-2xl bg-dark-blue hover:bg-dark-purple text-white text-xs font-extrabold shadow-md border-b-2 border-vivid-red transition disabled:opacity-60"
                >
                    {processing
                        ? "Saving Wright Finder Trans LLC Profile..."
                        : "Save All Wright Finder Trans LLC Details"}
                </button>
            </div>
        </form>
    );
}
