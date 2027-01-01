import React, { useEffect, useRef, useState } from "react";

export interface W9FormData {
    line1_name: string;
    line2_business_name: string;
    tax_classification: string;
    llc_tax_code: string;
    other_tax_description: string;
    has_foreign_partners: boolean;
    exempt_payee_code: string;
    fatca_exemption_code: string;
    address_line: string;
    city_state_zip: string;
    requester_name_address: string;
    account_numbers: string;
    tin_type: "ssn" | "ein";
    ssn_digits: string;
    ein_digits: string;
    signature_type: "draw" | "type";
    signature_data: string;
    signature_typed_name: string;
    signed_date: string;
}

export const emptyW9Data = (defaults?: Partial<W9FormData>): W9FormData => ({
    line1_name: defaults?.line1_name || "",
    line2_business_name: defaults?.line2_business_name || "",
    tax_classification: defaults?.tax_classification || "llc",
    llc_tax_code: defaults?.llc_tax_code || "",
    other_tax_description: defaults?.other_tax_description || "",
    has_foreign_partners: Boolean(defaults?.has_foreign_partners),
    exempt_payee_code: defaults?.exempt_payee_code || "",
    fatca_exemption_code: defaults?.fatca_exemption_code || "",
    address_line: defaults?.address_line || "",
    city_state_zip: defaults?.city_state_zip || "",
    requester_name_address: defaults?.requester_name_address || "",
    account_numbers: defaults?.account_numbers || "",
    tin_type: defaults?.tin_type === "ssn" ? "ssn" : "ein",
    ssn_digits: (defaults?.ssn_digits || "").replace(/\D/g, "").slice(0, 9),
    ein_digits: (defaults?.ein_digits || "").replace(/\D/g, "").slice(0, 9),
    signature_type: defaults?.signature_type === "type" ? "type" : "draw",
    signature_data: defaults?.signature_data || "",
    signature_typed_name: defaults?.signature_typed_name || "",
    signed_date: defaults?.signed_date || new Date().toISOString().slice(0, 10),
});

interface Props {
    value: W9FormData;
    onChange?: (next: W9FormData) => void;
    readOnly?: boolean;
    errors?: Record<string, string>;
}

function renderTypedSignatureToDataUrl(name: string): string {
    if (!name.trim()) return "";
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 110;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0b1b4a";
    ctx.font = 'italic 36px Georgia, "Times New Roman", serif';
    ctx.textBaseline = "middle";
    ctx.fillText(name.trim(), 14, 58);
    return canvas.toDataURL("image/png");
}

export default function InteractiveW9Form({
    value,
    onChange,
    readOnly = false,
    errors = {},
}: Props) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const isDrawingRef = useRef(false);
    const ssnRefs = useRef<(HTMLInputElement | null)[]>([]);
    const einRefs = useRef<(HTMLInputElement | null)[]>([]);
    const [hasCanvasStroke, setHasCanvasStroke] = useState(Boolean(value.signature_data));

    const patch = (partial: Partial<W9FormData>) => {
        if (readOnly || !onChange) return;
        onChange({ ...value, ...partial });
    };

    // Load saved signature image onto canvas if present
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || readOnly || value.signature_type !== "draw") return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (value.signature_data) {
            const img = new Image();
            img.onload = () => {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            };
            img.src = value.signature_data;
            setHasCanvasStroke(true);
        }
    }, [value.signature_type, readOnly]);

    const getCanvasPos = (
        e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    ) => {
        const canvas = canvasRef.current!;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        if ("touches" in e && e.touches.length > 0) {
            return {
                x: (e.touches[0].clientX - rect.left) * scaleX,
                y: (e.touches[0].clientY - rect.top) * scaleY,
            };
        }
        const me = e as React.MouseEvent<HTMLCanvasElement>;
        return {
            x: (me.clientX - rect.left) * scaleX,
            y: (me.clientY - rect.top) * scaleY,
        };
    };

    const startDraw = (
        e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    ) => {
        if (readOnly) return;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;
        isDrawingRef.current = true;
        const { x, y } = getCanvasPos(e);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.strokeStyle = "#0b1b4a";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
    };

    const draw = (
        e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    ) => {
        if (!isDrawingRef.current || readOnly) return;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;
        const { x, y } = getCanvasPos(e);
        ctx.lineTo(x, y);
        ctx.stroke();
        setHasCanvasStroke(true);
    };

    const endDraw = () => {
        if (!isDrawingRef.current || readOnly) return;
        isDrawingRef.current = false;
        const canvas = canvasRef.current;
        if (canvas) {
            patch({ signature_data: canvas.toDataURL("image/png") });
        }
    };

    const clearCanvas = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (canvas && ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        setHasCanvasStroke(false);
        patch({ signature_data: "" });
    };

    const handleDigitChange = (
        kind: "ssn" | "ein",
        idx: number,
        rawVal: string,
    ) => {
        if (readOnly) return;
        const cleanChar = rawVal.replace(/\D/g, "").slice(-1);
        const current = (kind === "ssn" ? value.ssn_digits : value.ein_digits)
            .padEnd(9, " ")
            .split("");
        current[idx] = cleanChar || " ";
        const joined = current.join("").replace(/\s+$/g, "");
        if (kind === "ssn") {
            patch({ tin_type: "ssn", ssn_digits: joined.replace(/\s/g, "") });
            if (cleanChar && idx < 8) ssnRefs.current[idx + 1]?.focus();
        } else {
            patch({ tin_type: "ein", ein_digits: joined.replace(/\s/g, "") });
            if (cleanChar && idx < 8) einRefs.current[idx + 1]?.focus();
        }
    };

    const handleDigitKeyDown = (
        kind: "ssn" | "ein",
        idx: number,
        e: React.KeyboardEvent<HTMLInputElement>,
    ) => {
        if (readOnly) return;
        if (e.key === "Backspace") {
            const digits = (kind === "ssn" ? value.ssn_digits : value.ein_digits).replace(/\D/g, "");
            if (!digits[idx] && idx > 0) {
                (kind === "ssn" ? ssnRefs.current[idx - 1] : einRefs.current[idx - 1])?.focus();
            }
        }
    };

    const ssnDigits = value.ssn_digits.replace(/\D/g, "");
    const einDigits = value.ein_digits.replace(/\D/g, "");

    const fieldInputClass = readOnly
        ? "w-full bg-transparent text-[13px] font-bold text-[#0b1b4a] border-0 p-0 focus:ring-0 cursor-default"
        : "w-full bg-blue-50/40 hover:bg-blue-50/80 focus:bg-white text-[13px] font-bold text-[#0b1b4a] border border-blue-200/80 focus:border-dark-blue rounded px-2 py-1 focus:outline-none transition";

    return (
        <div className="bg-white text-black border-2 border-black shadow-lg mx-auto max-w-[850px] p-4 sm:p-6 font-sans leading-tight select-none sm:select-auto">
            {/* TOP IRS HEADER */}
            <div className="grid grid-cols-12 border-b-[2.5px] border-black pb-1.5">
                <div className="col-span-12 sm:col-span-3 sm:border-r border-black sm:pr-2">
                    <div className="text-[11px] leading-none">
                        Form <span className="text-[30px] font-black tracking-tight">W-9</span>
                    </div>
                    <div className="text-[10px] mt-0.5">(Rev. March 2024)</div>
                    <div className="text-[10px] leading-tight mt-1">
                        Department of the Treasury
                        <br />
                        Internal Revenue Service
                    </div>
                </div>
                <div className="col-span-12 sm:col-span-6 sm:border-r border-black sm:px-3 text-center flex flex-col justify-center py-1 sm:py-0">
                    <div className="text-[17px] sm:text-[19px] font-extrabold leading-tight">
                        Request for Taxpayer
                        <br />
                        Identification Number and Certification
                    </div>
                    <div className="text-[10.5px] font-bold mt-1">
                        Go to <em className="underline">www.irs.gov/FormW9</em> for instructions and the latest information.
                    </div>
                </div>
                <div className="col-span-12 sm:col-span-3 sm:pl-2.5 flex items-center text-[11.5px] font-extrabold leading-snug pt-1 sm:pt-0">
                    Give form to the requester. Do not send to the IRS.
                </div>
            </div>

            <div className="text-[10.5px] py-1 border-b border-black">
                <strong>Before you begin.</strong> For guidance related to the purpose of Form W-9, see <em>Purpose of Form</em>, below.
            </div>

            {/* MAIN FORM BODY WITH VERTICAL LEFT STRIP */}
            <div className="flex border-b-[2px] border-black">
                {/* Vertical Left Margin Label */}
                <div className="hidden sm:flex w-7 shrink-0 border-r border-black items-center justify-center p-1">
                    <span
                        className="text-[9.5px] text-center whitespace-nowrap"
                        style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                    >
                        <strong>Print or type.</strong> See <strong>Specific Instructions</strong> on page 3.
                    </span>
                </div>

                {/* Lines 1 - 7 */}
                <div className="flex-1 min-w-0">
                    {/* Line 1 */}
                    <div className="border-b border-black px-2 py-1.5">
                        <label className="block text-[10px] leading-snug mb-1">
                            <strong className="mr-1">1</strong>
                            Name of entity/individual. An entry is required. (For a sole proprietor or disregarded entity, enter the owner&apos;s name on line 1, and enter the business/disregarded entity&apos;s name on line 2.)
                        </label>
                        <input
                            type="text"
                            readOnly={readOnly}
                            required
                            value={value.line1_name}
                            onChange={(e) => patch({ line1_name: e.target.value })}
                            placeholder="Legal name of entity or individual *"
                            className={fieldInputClass}
                        />
                        {errors.line1_name && <p className="text-[10px] font-bold text-vivid-red mt-0.5">{errors.line1_name}</p>}
                    </div>

                    {/* Line 2 */}
                    <div className="border-b border-black px-2 py-1.5">
                        <label className="block text-[10px] leading-snug mb-1">
                            <strong className="mr-1">2</strong>
                            Business name/disregarded entity name, if different from above.
                        </label>
                        <input
                            type="text"
                            readOnly={readOnly}
                            value={value.line2_business_name}
                            onChange={(e) => patch({ line2_business_name: e.target.value })}
                            placeholder="DBA / disregarded entity name (optional)"
                            className={fieldInputClass}
                        />
                    </div>

                    {/* Lines 3a, 3b & 4 */}
                    <div className="grid grid-cols-12 border-b border-black">
                        {/* Left: 3a & 3b */}
                        <div className="col-span-12 md:col-span-8 md:border-r border-black">
                            {/* Line 3a */}
                            <div className="px-2 py-1.5 border-b border-black space-y-1.5">
                                <div className="text-[10px] leading-snug">
                                    <strong className="mr-1">3a</strong>
                                    Check the appropriate box for federal tax classification of the entity/individual whose name is entered on line 1. Check only <strong>one</strong> of the following seven boxes.
                                </div>

                                <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-[10.5px]">
                                    {[
                                        { key: "individual_sole_proprietor", label: "Individual/sole proprietor" },
                                        { key: "c_corporation", label: "C corporation" },
                                        { key: "s_corporation", label: "S corporation" },
                                        { key: "partnership", label: "Partnership" },
                                        { key: "trust_estate", label: "Trust/estate" },
                                    ].map((opt) => (
                                        <label
                                            key={opt.key}
                                            className={`inline-flex items-center gap-1.5 ${readOnly ? "cursor-default" : "cursor-pointer"}`}
                                        >
                                            <input
                                                type="checkbox"
                                                disabled={readOnly}
                                                checked={value.tax_classification === opt.key}
                                                onChange={() =>
                                                    patch({
                                                        tax_classification: opt.key,
                                                        llc_tax_code: "",
                                                        other_tax_description: "",
                                                    })
                                                }
                                                className="h-3.5 w-3.5 rounded-none border-black text-black focus:ring-0"
                                            />
                                            <span>{opt.label}</span>
                                        </label>
                                    ))}
                                </div>

                                {/* LLC Box */}
                                <div className="space-y-1 text-[10.5px]">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <label className={`inline-flex items-center gap-1.5 ${readOnly ? "cursor-default" : "cursor-pointer"}`}>
                                            <input
                                                type="checkbox"
                                                disabled={readOnly}
                                                checked={value.tax_classification === "llc"}
                                                onChange={() =>
                                                    patch({
                                                        tax_classification: "llc",
                                                        other_tax_description: "",
                                                    })
                                                }
                                                className="h-3.5 w-3.5 rounded-none border-black text-black focus:ring-0"
                                            />
                                            <span>LLC. Enter the tax classification (C = C corporation, S = S corporation, P = Partnership)</span>
                                        </label>
                                        {readOnly ? (
                                            <span className="inline-block border-b border-black px-2 font-bold text-[#0b1b4a] min-w-[28px] text-center">
                                                {value.tax_classification === "llc" ? value.llc_tax_code : ""}
                                            </span>
                                        ) : (
                                            <select
                                                disabled={value.tax_classification !== "llc"}
                                                value={value.llc_tax_code}
                                                onChange={(e) => patch({ llc_tax_code: e.target.value })}
                                                className="h-6 border border-black bg-blue-50/60 px-1.5 text-[11px] font-bold text-[#0b1b4a] disabled:opacity-40"
                                            >
                                                <option value="">--</option>
                                                <option value="C">C</option>
                                                <option value="S">S</option>
                                                <option value="P">P</option>
                                            </select>
                                        )}
                                    </div>
                                    <p className="text-[9px] text-slate-700 pl-5 leading-tight">
                                        <strong>Note:</strong> Check the &ldquo;LLC&rdquo; box above and, in the entry space, enter the appropriate code (C, S, or P) for the tax classification of the LLC, unless it is a disregarded entity. A disregarded entity should instead check the appropriate box for the tax classification of its owner.
                                    </p>
                                    {errors.llc_tax_code && <p className="text-[10px] font-bold text-vivid-red pl-5">{errors.llc_tax_code}</p>}
                                </div>

                                {/* Other Box */}
                                <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
                                    <label className={`inline-flex items-center gap-1.5 ${readOnly ? "cursor-default" : "cursor-pointer"}`}>
                                        <input
                                            type="checkbox"
                                            disabled={readOnly}
                                            checked={value.tax_classification === "other"}
                                            onChange={() =>
                                                patch({
                                                    tax_classification: "other",
                                                    llc_tax_code: "",
                                                })
                                            }
                                            className="h-3.5 w-3.5 rounded-none border-black text-black focus:ring-0"
                                        />
                                        <span>Other (see instructions)</span>
                                    </label>
                                    <input
                                        type="text"
                                        readOnly={readOnly || value.tax_classification !== "other"}
                                        value={value.other_tax_description}
                                        onChange={(e) => patch({ other_tax_description: e.target.value })}
                                        placeholder={value.tax_classification === "other" ? "Specify..." : ""}
                                        className="flex-1 min-w-[140px] border-0 border-b border-black bg-transparent px-1 py-0 text-[11px] font-bold text-[#0b1b4a] focus:ring-0"
                                    />
                                </div>
                                {errors.tax_classification && (
                                    <p className="text-[10px] font-bold text-vivid-red">{errors.tax_classification}</p>
                                )}
                            </div>

                            {/* Line 3b */}
                            <div className="px-2 py-1.5 flex items-start justify-between gap-3">
                                <label className={`text-[9.5px] leading-snug ${readOnly ? "cursor-default" : "cursor-pointer"}`}>
                                    <strong className="mr-1">3b</strong>
                                    If on line 3a you checked &ldquo;Partnership&rdquo; or &ldquo;Trust/estate,&rdquo; or checked &ldquo;LLC&rdquo; and entered &ldquo;P&rdquo; as its tax classification, and you are providing this form to a partnership, trust, or estate in which you have an ownership interest, check this box if you have any foreign partners, owners, or beneficiaries. See instructions
                                </label>
                                <input
                                    type="checkbox"
                                    disabled={readOnly}
                                    checked={value.has_foreign_partners}
                                    onChange={(e) => patch({ has_foreign_partners: e.target.checked })}
                                    className="mt-1 h-4 w-4 shrink-0 rounded-none border-black text-black focus:ring-0"
                                />
                            </div>
                        </div>

                        {/* Right: Line 4 Exemptions */}
                        <div className="col-span-12 md:col-span-4 px-2 py-1.5 border-t md:border-t-0 border-black space-y-2.5 text-[10px]">
                            <div>
                                <strong className="mr-1">4</strong>
                                <strong>Exemptions</strong> (codes apply only to certain entities, not individuals; see instructions on page 3):
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <span>Exempt payee code (if any)</span>
                                <input
                                    type="text"
                                    readOnly={readOnly}
                                    value={value.exempt_payee_code}
                                    onChange={(e) => patch({ exempt_payee_code: e.target.value })}
                                    className="w-16 border-0 border-b border-black bg-blue-50/40 px-1 py-0 text-center text-[11px] font-bold text-[#0b1b4a] focus:ring-0"
                                />
                            </div>
                            <div className="space-y-1">
                                <div>Exemption from Foreign Account Tax Compliance Act (FATCA) reporting code (if any)</div>
                                <input
                                    type="text"
                                    readOnly={readOnly}
                                    value={value.fatca_exemption_code}
                                    onChange={(e) => patch({ fatca_exemption_code: e.target.value })}
                                    className="w-full border-0 border-b border-black bg-blue-50/40 px-1 py-0 text-[11px] font-bold text-[#0b1b4a] focus:ring-0"
                                />
                            </div>
                            <div className="text-[9px] italic text-center text-slate-600 pt-1">
                                (Applies to accounts maintained outside the United States.)
                            </div>
                        </div>
                    </div>

                    {/* Lines 5, 6 & Requester's Name/Address */}
                    <div className="grid grid-cols-12 border-b border-black">
                        <div className="col-span-12 md:col-span-7 md:border-r border-black">
                            <div className="border-b border-black px-2 py-1.5">
                                <label className="block text-[10px] mb-1">
                                    <strong className="mr-1">5</strong>
                                    Address (number, street, and apt. or suite no.). See instructions.
                                </label>
                                <input
                                    type="text"
                                    readOnly={readOnly}
                                    required
                                    value={value.address_line}
                                    onChange={(e) => patch({ address_line: e.target.value })}
                                    placeholder="Street address, apt. or suite no. *"
                                    className={fieldInputClass}
                                />
                                {errors.address_line && <p className="text-[10px] font-bold text-vivid-red mt-0.5">{errors.address_line}</p>}
                            </div>
                            <div className="px-2 py-1.5">
                                <label className="block text-[10px] mb-1">
                                    <strong className="mr-1">6</strong>
                                    City, state, and ZIP code
                                </label>
                                <input
                                    type="text"
                                    readOnly={readOnly}
                                    required
                                    value={value.city_state_zip}
                                    onChange={(e) => patch({ city_state_zip: e.target.value })}
                                    placeholder="e.g. Roanoke, VA 24019 *"
                                    className={fieldInputClass}
                                />
                                {errors.city_state_zip && <p className="text-[10px] font-bold text-vivid-red mt-0.5">{errors.city_state_zip}</p>}
                            </div>
                        </div>
                        <div className="col-span-12 md:col-span-5 px-2 py-1.5 border-t md:border-t-0 border-black">
                            <label className="block text-[10px] mb-1">
                                Requester&apos;s name and address (optional)
                            </label>
                            <textarea
                                rows={3}
                                readOnly={readOnly}
                                value={value.requester_name_address}
                                onChange={(e) => patch({ requester_name_address: e.target.value })}
                                className="w-full text-[11px] text-slate-800 bg-slate-50/70 border border-slate-200 rounded p-1.5 resize-none focus:border-dark-blue focus:outline-none"
                            />
                        </div>
                    </div>

                    {/* Line 7 */}
                    <div className="px-2 py-1.5">
                        <label className="block text-[10px] mb-1">
                            <strong className="mr-1">7</strong>
                            List account number(s) here (optional)
                        </label>
                        <input
                            type="text"
                            readOnly={readOnly}
                            value={value.account_numbers}
                            onChange={(e) => patch({ account_numbers: e.target.value })}
                            placeholder="Optional account number(s)"
                            className={fieldInputClass}
                        />
                    </div>
                </div>
            </div>

            {/* PART I: TAXPAYER IDENTIFICATION NUMBER (TIN) */}
            <div className="mt-2 border-y-[2px] border-black flex items-center">
                <div className="bg-black text-white font-extrabold text-xs px-3 py-1">Part I</div>
                <div className="font-extrabold text-xs px-3 py-1">Taxpayer Identification Number (TIN)</div>
            </div>

            <div className="grid grid-cols-12 gap-4 py-2.5">
                <div className="col-span-12 md:col-span-7 text-[10.5px] leading-snug space-y-2">
                    <p>
                        Enter your TIN in the appropriate box. The TIN provided must match the name given on line 1 to avoid backup withholding. For individuals, this is generally your social security number (SSN). However, for a resident alien, sole proprietor, or disregarded entity, see the instructions for Part I, later. For other entities, it is your employer identification number (EIN). If you do not have a number, see <em>How to get a TIN</em>, later.
                    </p>
                    <p>
                        <strong>Note:</strong> If the account is in more than one name, see the instructions for line 1. See also <em>What Name and Number To Give the Requester</em> for guidelines on whose number to enter.
                    </p>
                </div>

                <div className="col-span-12 md:col-span-5 space-y-2">
                    {/* SSN */}
                    <div
                        className={`p-2 rounded border transition ${
                            value.tin_type === "ssn"
                                ? "border-dark-blue bg-blue-50/40"
                                : "border-transparent opacity-60"
                        }`}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <label className={`inline-flex items-center gap-1.5 text-[10.5px] font-bold ${readOnly ? "" : "cursor-pointer"}`}>
                                <input
                                    type="radio"
                                    disabled={readOnly}
                                    checked={value.tin_type === "ssn"}
                                    onChange={() => patch({ tin_type: "ssn", ein_digits: "" })}
                                    className="text-black focus:ring-0"
                                />
                                <span>Social security number</span>
                            </label>
                        </div>
                        <div className="flex items-center gap-0.5">
                            {[0, 1, 2, -1, 3, 4, -2, 5, 6, 7, 8].map((slot) =>
                                slot < 0 ? (
                                    <span key={slot} className="px-1 font-bold text-sm">
                                        &ndash;
                                    </span>
                                ) : (
                                    <input
                                        key={`ssn-${slot}`}
                                        ref={(el) => {
                                            ssnRefs.current[slot] = el;
                                        }}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={1}
                                        readOnly={readOnly}
                                        disabled={!readOnly && value.tin_type !== "ssn"}
                                        value={value.tin_type === "ssn" ? ssnDigits[slot] || "" : ""}
                                        onChange={(e) => handleDigitChange("ssn", slot, e.target.value)}
                                        onKeyDown={(e) => handleDigitKeyDown("ssn", slot, e)}
                                        className="w-6 h-7 border border-black bg-white text-center text-xs font-extrabold text-[#0b1b4a] p-0 focus:bg-blue-50 focus:outline-none"
                                    />
                                ),
                            )}
                        </div>
                        {errors.ssn_digits && <p className="text-[10px] font-bold text-vivid-red mt-1">{errors.ssn_digits}</p>}
                    </div>

                    <div className="text-[11px] font-extrabold px-2">or</div>

                    {/* EIN */}
                    <div
                        className={`p-2 rounded border transition ${
                            value.tin_type === "ein"
                                ? "border-dark-blue bg-blue-50/40"
                                : "border-transparent opacity-60"
                        }`}
                    >
                        <div className="flex items-center justify-between mb-1">
                            <label className={`inline-flex items-center gap-1.5 text-[10.5px] font-bold ${readOnly ? "" : "cursor-pointer"}`}>
                                <input
                                    type="radio"
                                    disabled={readOnly}
                                    checked={value.tin_type === "ein"}
                                    onChange={() => patch({ tin_type: "ein", ssn_digits: "" })}
                                    className="text-black focus:ring-0"
                                />
                                <span>Employer identification number</span>
                            </label>
                        </div>
                        <div className="flex items-center gap-0.5">
                            {[0, 1, -1, 2, 3, 4, 5, 6, 7, 8].map((slot) =>
                                slot < 0 ? (
                                    <span key={slot} className="px-1 font-bold text-sm">
                                        &ndash;
                                    </span>
                                ) : (
                                    <input
                                        key={`ein-${slot}`}
                                        ref={(el) => {
                                            einRefs.current[slot] = el;
                                        }}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={1}
                                        readOnly={readOnly}
                                        disabled={!readOnly && value.tin_type !== "ein"}
                                        value={value.tin_type === "ein" ? einDigits[slot] || "" : ""}
                                        onChange={(e) => handleDigitChange("ein", slot, e.target.value)}
                                        onKeyDown={(e) => handleDigitKeyDown("ein", slot, e)}
                                        className="w-6 h-7 border border-black bg-white text-center text-xs font-extrabold text-[#0b1b4a] p-0 focus:bg-blue-50 focus:outline-none"
                                    />
                                ),
                            )}
                        </div>
                        {errors.ein_digits && <p className="text-[10px] font-bold text-vivid-red mt-1">{errors.ein_digits}</p>}
                    </div>
                </div>
            </div>

            {/* PART II: CERTIFICATION */}
            <div className="border-y-[2px] border-black flex items-center">
                <div className="bg-black text-white font-extrabold text-xs px-3 py-1">Part II</div>
                <div className="font-extrabold text-xs px-3 py-1">Certification</div>
            </div>

            <div className="py-2 text-[10.5px] leading-snug space-y-1.5">
                <div>Under penalties of perjury, I certify that:</div>
                <ol className="list-decimal pl-5 space-y-1">
                    <li>The number shown on this form is my correct taxpayer identification number (or I am waiting for a number to be issued to me); and</li>
                    <li>I am not subject to backup withholding because (a) I am exempt from backup withholding, or (b) I have not been notified by the Internal Revenue Service (IRS) that I am subject to backup withholding as a result of a failure to report all interest or dividends, or (c) the IRS has notified me that I am no longer subject to backup withholding; and</li>
                    <li>I am a U.S. citizen or other U.S. person (defined below); and</li>
                    <li>The FATCA code(s) entered on this form (if any) indicating that I am exempt from FATCA reporting is correct.</li>
                </ol>
                <p className="text-[9.5px] text-slate-800">
                    <strong>Certification instructions.</strong> You must cross out item 2 above if you have been notified by the IRS that you are currently subject to backup withholding because you have failed to report all interest and dividends on your tax return.
                </p>
            </div>

            {/* SIGN HERE BAR */}
            <div className="border-y-[2px] border-black grid grid-cols-12 items-stretch">
                <div className="col-span-3 sm:col-span-1 border-r-[2px] border-black p-2 flex items-center justify-center font-black text-sm leading-tight">
                    Sign
                    <br />
                    Here
                </div>
                <div className="col-span-9 sm:col-span-8 p-2.5 sm:border-r border-black space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold">Signature of U.S. person *</span>
                        {!readOnly && (
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => patch({ signature_type: "draw" })}
                                    className={`px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                                        value.signature_type === "draw"
                                            ? "bg-dark-blue text-white border-dark-blue"
                                            : "bg-white text-slate-600 border-slate-300"
                                    }`}
                                >
                                    Draw Signature
                                </button>
                                <button
                                    type="button"
                                    onClick={() => patch({ signature_type: "type" })}
                                    className={`px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                                        value.signature_type === "type"
                                            ? "bg-dark-blue text-white border-dark-blue"
                                            : "bg-white text-slate-600 border-slate-300"
                                    }`}
                                >
                                    Type Signature
                                </button>
                                {value.signature_type === "draw" && hasCanvasStroke && (
                                    <button
                                        type="button"
                                        onClick={clearCanvas}
                                        className="px-2 py-0.5 rounded text-[10px] font-bold text-vivid-red border border-rose-200 hover:bg-rose-50"
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {readOnly ? (
                        <div className="min-h-[56px] flex items-center">
                            {value.signature_data ? (
                                <img
                                    src={value.signature_data}
                                    alt="Digital Signature"
                                    className="max-h-14 max-w-[280px] object-contain"
                                />
                            ) : value.signature_typed_name ? (
                                <span
                                    className="text-2xl italic text-[#0b1b4a]"
                                    style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                                >
                                    {value.signature_typed_name}
                                </span>
                            ) : (
                                <span className="text-xs italic text-slate-400">Not signed yet</span>
                            )}
                        </div>
                    ) : value.signature_type === "draw" ? (
                        <div>
                            <canvas
                                ref={canvasRef}
                                width={480}
                                height={110}
                                onMouseDown={startDraw}
                                onMouseMove={draw}
                                onMouseUp={endDraw}
                                onMouseLeave={endDraw}
                                onTouchStart={startDraw}
                                onTouchMove={draw}
                                onTouchEnd={endDraw}
                                className="w-full max-w-[460px] h-[88px] border border-dashed border-dark-blue/50 bg-blue-50/30 rounded cursor-crosshair touch-none"
                            />
                            <div className="text-[9.5px] text-slate-500 mt-0.5">
                                Draw your signature inside the box above with your mouse or finger.
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <input
                                type="text"
                                value={value.signature_typed_name}
                                onChange={(e) => {
                                    const typed = e.target.value;
                                    patch({
                                        signature_typed_name: typed,
                                        signature_data: renderTypedSignatureToDataUrl(typed),
                                    });
                                }}
                                placeholder="Type your full legal name as digital signature"
                                className="w-full rounded border border-dark-blue/40 bg-blue-50/30 px-2.5 py-1.5 text-sm font-bold text-[#0b1b4a]"
                            />
                            {value.signature_typed_name && (
                                <div
                                    className="text-2xl italic text-[#0b1b4a] px-2 py-1 border-b border-slate-300"
                                    style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                                >
                                    {value.signature_typed_name}
                                </div>
                            )}
                        </div>
                    )}
                    {(errors.signature_data || errors.signature_typed_name) && (
                        <p className="text-[10px] font-bold text-vivid-red">
                            {errors.signature_data || errors.signature_typed_name}
                        </p>
                    )}
                </div>

                <div className="col-span-12 sm:col-span-3 p-2.5 border-t sm:border-t-0 border-black flex flex-col justify-end">
                    <label className="block text-[10.5px] font-bold mb-1">Date *</label>
                    <input
                        type="date"
                        readOnly={readOnly}
                        required
                        value={value.signed_date}
                        onChange={(e) => patch({ signed_date: e.target.value })}
                        className={fieldInputClass}
                    />
                    {errors.signed_date && <p className="text-[10px] font-bold text-vivid-red mt-0.5">{errors.signed_date}</p>}
                </div>
            </div>

            {/* FOOTER */}
            <div className="flex items-center justify-between text-[10px] pt-2 text-slate-700">
                <span>Cat. No. 10231X</span>
                <span>
                    Form <strong>W-9</strong> (Rev. 3-2024)
                </span>
            </div>
        </div>
    );
}
