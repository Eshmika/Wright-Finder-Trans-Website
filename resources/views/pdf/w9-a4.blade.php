<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Form W-9 (Rev. March 2024) - {{ $w9->line1_name }}</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 10mm 11mm 10mm 11mm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: Helvetica, Arial, sans-serif;
            font-size: 8.2pt;
            color: #000000;
            margin: 0;
            padding: 0;
            line-height: 1.22;
        }
        table {
            border-collapse: collapse;
            width: 100%;
        }
        .header-table {
            border-bottom: 2px solid #000;
        }
        .header-left {
            width: 19%;
            border-right: 1px solid #000;
            padding: 2px 5px 4px 0;
            vertical-align: top;
        }
        .header-center {
            width: 62%;
            border-right: 1px solid #000;
            padding: 2px 8px 4px 8px;
            text-align: center;
            vertical-align: top;
        }
        .header-right {
            width: 19%;
            padding: 4px 0 4px 6px;
            vertical-align: top;
            font-size: 8.5pt;
            font-weight: bold;
            line-height: 1.25;
        }
        .form-w9-title {
            font-size: 21pt;
            font-weight: bold;
            line-height: 0.95;
            letter-spacing: -0.5px;
        }
        .main-title {
            font-size: 13pt;
            font-weight: bold;
            line-height: 1.12;
        }
        .sub-title {
            font-size: 7.4pt;
            font-weight: bold;
            margin-top: 3px;
        }
        .tiny {
            font-size: 6.7pt;
            line-height: 1.18;
        }
        .before-begin {
            font-size: 7.3pt;
            padding: 2px 0 3px 0;
            border-bottom: 1px solid #000;
        }
        .form-grid {
            width: 100%;
            border-bottom: 1.5px solid #000;
        }
        .side-label {
            width: 4%;
            border-right: 1px solid #000;
            text-align: center;
            vertical-align: middle;
            font-size: 6.5pt;
            padding: 2px;
        }
        .field-cell {
            border-bottom: 1px solid #000;
            padding: 2px 5px 3px 5px;
            vertical-align: top;
        }
        .field-num {
            font-weight: bold;
            margin-right: 3px;
        }
        .field-label {
            font-size: 7pt;
            color: #111;
        }
        .field-val {
            font-size: 9.5pt;
            font-weight: bold;
            color: #0b1b4a;
            padding-top: 2px;
            min-height: 13px;
        }
        .cb {
            display: inline-block;
            width: 9px;
            height: 9px;
            border: 1px solid #000;
            text-align: center;
            line-height: 8.5px;
            font-size: 8pt;
            font-weight: bold;
            margin-right: 3px;
            vertical-align: middle;
        }
        .cb-checked {
            background-color: #000;
            color: #fff;
        }
        .part-bar {
            border-top: 1.5px solid #000;
            border-bottom: 1.5px solid #000;
            margin-top: 5px;
            width: 100%;
        }
        .part-tag {
            background: #000;
            color: #fff;
            font-weight: bold;
            font-size: 9.5pt;
            padding: 2px 8px;
            width: 58px;
            text-align: center;
        }
        .part-heading {
            font-weight: bold;
            font-size: 9.5pt;
            padding: 2px 8px;
        }
        .tin-digit-table {
            width: auto;
            border-collapse: collapse;
        }
        .tin-digit-box {
            width: 17px;
            height: 20px;
            border: 1px solid #000;
            text-align: center;
            vertical-align: middle;
            font-size: 10.5pt;
            font-weight: bold;
            color: #0b1b4a;
        }
        .tin-dash {
            width: 10px;
            text-align: center;
            vertical-align: middle;
            font-weight: bold;
            font-size: 10pt;
        }
        .cert-list {
            margin: 3px 0 4px 14px;
            padding: 0;
            font-size: 7.5pt;
            line-height: 1.24;
        }
        .cert-list li {
            margin-bottom: 2px;
        }
        .sign-table {
            border-top: 1.5px solid #000;
            border-bottom: 1.5px solid #000;
            margin-top: 3px;
        }
        .sign-here {
            width: 8%;
            border-right: 1.5px solid #000;
            font-weight: bold;
            font-size: 9.5pt;
            padding: 4px 4px;
            vertical-align: middle;
        }
        .sign-label {
            width: 11%;
            font-size: 7pt;
            font-weight: bold;
            padding: 4px 5px;
            vertical-align: middle;
        }
        .sign-val {
            width: 55%;
            padding: 3px 6px;
            vertical-align: middle;
        }
        .date-label {
            width: 7%;
            font-size: 7.5pt;
            font-weight: bold;
            padding: 4px 4px;
            vertical-align: bottom;
            text-align: right;
        }
        .date-val {
            width: 19%;
            padding: 4px 6px;
            vertical-align: bottom;
            font-size: 9.5pt;
            font-weight: bold;
            color: #0b1b4a;
        }
        .sig-img {
            max-height: 36px;
            max-width: 240px;
        }
        .sig-typed {
            font-family: "Times New Roman", Times, serif;
            font-style: italic;
            font-size: 15pt;
            color: #0b1b4a;
        }
        .instructions-table {
            margin-top: 6px;
        }
        .instructions-table td {
            width: 50%;
            vertical-align: top;
            font-size: 7.2pt;
            line-height: 1.24;
        }
        .inst-title {
            font-size: 10pt;
            font-weight: bold;
            margin-bottom: 2px;
        }
        .inst-sub {
            font-size: 8.5pt;
            font-weight: bold;
            margin: 5px 0 2px 0;
        }
        .footer-bar {
            border-top: 1px solid #000;
            margin-top: 8px;
            padding-top: 3px;
            font-size: 7pt;
        }
        .exempt-col {
            width: 27%;
            border-left: 1px solid #000;
            border-bottom: 1px solid #000;
            padding: 3px 5px;
            vertical-align: top;
        }
        .inline-line {
            display: inline-block;
            border-bottom: 1px solid #000;
            min-width: 34px;
            text-align: center;
            font-weight: bold;
            color: #0b1b4a;
            padding: 0 4px;
            font-size: 8.5pt;
        }
    </style>
</head>
<body>
    {{-- TOP IRS HEADER --}}
    <table class="header-table">
        <tr>
            <td class="header-left">
                <div class="tiny">Form <span class="form-w9-title">W-9</span></div>
                <div class="tiny">(Rev. March 2024)</div>
                <div class="tiny" style="margin-top: 2px;">Department of the Treasury<br>Internal Revenue Service</div>
            </td>
            <td class="header-center">
                <div class="main-title">Request for Taxpayer<br>Identification Number and Certification</div>
                <div class="sub-title">Go to <em>www.irs.gov/FormW9</em> for instructions and the latest information.</div>
            </td>
            <td class="header-right">
                Give form to the<br>requester. Do not<br>send to the IRS.
            </td>
        </tr>
    </table>

    <div class="before-begin">
        <strong>Before you begin.</strong> For guidance related to the purpose of Form W-9, see <em>Purpose of Form</em>, below.
    </div>

    {{-- MAIN LINES 1 - 7 --}}
    <table class="form-grid">
        <tr>
            <td class="side-label" rowspan="6">
                <strong>Print<br>or<br>type.</strong><br><br>See<br>Specific<br>Instructions<br>on<br>page 3.
            </td>
            <td class="field-cell" colspan="2">
                <div class="field-label"><span class="field-num">1</span> Name of entity/individual. An entry is required. (For a sole proprietor or disregarded entity, enter the owner’s name on line 1, and enter the business/disregarded entity’s name on line 2.)</div>
                <div class="field-val">{{ $w9->line1_name }}</div>
            </td>
        </tr>
        <tr>
            <td class="field-cell" colspan="2">
                <div class="field-label"><span class="field-num">2</span> Business name/disregarded entity name, if different from above.</div>
                <div class="field-val">{{ $w9->line2_business_name ?: ' ' }}</div>
            </td>
        </tr>
        <tr>
            {{-- Line 3a & 3b Left Column --}}
            <td class="field-cell" style="width: 69%; padding: 0;">
                <table style="width: 100%;">
                    <tr>
                        <td style="padding: 3px 5px; border-bottom: 1px solid #000;">
                            <div class="field-label" style="margin-bottom: 3px;">
                                <span class="field-num">3a</span> Check the appropriate box for federal tax classification of the entity/individual whose name is entered on line 1. Check only <strong>one</strong> of the following seven boxes.
                            </div>
                            <table style="margin-bottom: 3px;">
                                <tr>
                                    <td style="width: 30%;"><span class="cb {{ $w9->tax_classification === 'individual_sole_proprietor' ? 'cb-checked' : '' }}">{{ $w9->tax_classification === 'individual_sole_proprietor' ? 'X' : '' }}</span> <span class="tiny">Individual/sole proprietor</span></td>
                                    <td style="width: 18%;"><span class="cb {{ $w9->tax_classification === 'c_corporation' ? 'cb-checked' : '' }}">{{ $w9->tax_classification === 'c_corporation' ? 'X' : '' }}</span> <span class="tiny">C corporation</span></td>
                                    <td style="width: 18%;"><span class="cb {{ $w9->tax_classification === 's_corporation' ? 'cb-checked' : '' }}">{{ $w9->tax_classification === 's_corporation' ? 'X' : '' }}</span> <span class="tiny">S corporation</span></td>
                                    <td style="width: 17%;"><span class="cb {{ $w9->tax_classification === 'partnership' ? 'cb-checked' : '' }}">{{ $w9->tax_classification === 'partnership' ? 'X' : '' }}</span> <span class="tiny">Partnership</span></td>
                                    <td style="width: 17%;"><span class="cb {{ $w9->tax_classification === 'trust_estate' ? 'cb-checked' : '' }}">{{ $w9->tax_classification === 'trust_estate' ? 'X' : '' }}</span> <span class="tiny">Trust/estate</span></td>
                                </tr>
                            </table>
                            <div class="tiny" style="margin-bottom: 2px;">
                                <span class="cb {{ $w9->tax_classification === 'llc' ? 'cb-checked' : '' }}">{{ $w9->tax_classification === 'llc' ? 'X' : '' }}</span>
                                LLC. Enter the tax classification (C = C corporation, S = S corporation, P = Partnership) . . . .
                                <span class="inline-line">{{ $w9->tax_classification === 'llc' ? strtoupper((string) $w9->llc_tax_code) : '' }}</span>
                            </div>
                            <div class="tiny" style="margin-left: 14px; margin-bottom: 3px; color: #222;">
                                <strong>Note:</strong> Check the “LLC” box above and, in the entry space, enter the appropriate code (C, S, or P) for the tax classification of the LLC, unless it is a disregarded entity. A disregarded entity should instead check the appropriate box for the tax classification of its owner.
                            </div>
                            <div class="tiny">
                                <span class="cb {{ $w9->tax_classification === 'other' ? 'cb-checked' : '' }}">{{ $w9->tax_classification === 'other' ? 'X' : '' }}</span>
                                Other (see instructions) <span class="inline-line" style="min-width: 140px; text-align: left;">{{ $w9->tax_classification === 'other' ? $w9->other_tax_description : '' }}</span>
                            </div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 3px 5px;">
                            <table>
                                <tr>
                                    <td class="tiny" style="width: 94%;">
                                        <span class="field-num">3b</span> If on line 3a you checked “Partnership” or “Trust/estate,” or checked “LLC” and entered “P” as its tax classification, and you are providing this form to a partnership, trust, or estate in which you have an ownership interest, check this box if you have any foreign partners, owners, or beneficiaries. See instructions . . . . . . . .
                                    </td>
                                    <td style="width: 6%; text-align: right; vertical-align: bottom;">
                                        <span class="cb {{ $w9->has_foreign_partners ? 'cb-checked' : '' }}">{{ $w9->has_foreign_partners ? 'X' : '' }}</span>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
            </td>

            {{-- Line 4 Exemptions Right Column --}}
            <td class="exempt-col">
                <div class="field-label"><span class="field-num">4</span> <strong>Exemptions</strong> (codes apply only to certain entities, not individuals; see instructions on page 3):</div>
                <div class="tiny" style="margin-top: 8px;">
                    Exempt payee code (if any)
                    <span class="inline-line" style="min-width: 45px;">{{ $w9->exempt_payee_code }}</span>
                </div>
                <div class="tiny" style="margin-top: 8px;">
                    Exemption from Foreign Account Tax Compliance Act (FATCA) reporting code (if any)
                    <span class="inline-line" style="min-width: 45px;">{{ $w9->fatca_exemption_code }}</span>
                </div>
                <div class="tiny" style="margin-top: 10px; font-style: italic; text-align: center;">
                    (Applies to accounts maintained outside the United States.)
                </div>
            </td>
        </tr>
        <tr>
            {{-- Line 5 & Requester --}}
            <td class="field-cell" style="width: 63%;">
                <div class="field-label"><span class="field-num">5</span> Address (number, street, and apt. or suite no.). See instructions.</div>
                <div class="field-val">{{ $w9->address_line }}</div>
            </td>
            <td class="field-cell" rowspan="2" style="width: 33%; border-left: 1px solid #000;">
                <div class="field-label">Requester’s name and address (optional)</div>
                <div class="field-val" style="font-size: 8.2pt; font-weight: normal; color: #111; white-space: pre-line;">{{ $w9->requester_name_address }}</div>
            </td>
        </tr>
        <tr>
            <td class="field-cell">
                <div class="field-label"><span class="field-num">6</span> City, state, and ZIP code</div>
                <div class="field-val">{{ $w9->city_state_zip }}</div>
            </td>
        </tr>
        <tr>
            <td class="field-cell" colspan="2" style="border-bottom: none;">
                <div class="field-label"><span class="field-num">7</span> List account number(s) here (optional)</div>
                <div class="field-val">{{ $w9->account_numbers ?: ' ' }}</div>
            </td>
        </tr>
    </table>

    {{-- PART I: TAXPAYER IDENTIFICATION NUMBER (TIN) --}}
    <table class="part-bar">
        <tr>
            <td class="part-tag">Part I</td>
            <td class="part-heading">Taxpayer Identification Number (TIN)</td>
        </tr>
    </table>

    <table style="margin-top: 4px;">
        <tr>
            <td style="width: 62%; vertical-align: top; padding-right: 10px; font-size: 7.4pt; line-height: 1.25;">
                Enter your TIN in the appropriate box. The TIN provided must match the name given on line 1 to avoid backup withholding. For individuals, this is generally your social security number (SSN). However, for a resident alien, sole proprietor, or disregarded entity, see the instructions for Part I, later. For other entities, it is your employer identification number (EIN). If you do not have a number, see <em>How to get a TIN</em>, later.
                <div style="margin-top: 5px;">
                    <strong>Note:</strong> If the account is in more than one name, see the instructions for line 1. See also <em>What Name and Number To Give the Requester</em> for guidelines on whose number to enter.
                </div>
            </td>
            <td style="width: 38%; vertical-align: top;">
                <div style="font-size: 7.5pt; font-weight: bold; border: 1px solid #000; border-bottom: none; padding: 2px 5px; display: inline-block;">
                    Social security number
                </div>
                <table class="tin-digit-table">
                    <tr>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ssn' ? $ssn[0] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ssn' ? $ssn[1] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ssn' ? $ssn[2] : '' }}</td>
                        <td class="tin-dash">&ndash;</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ssn' ? $ssn[3] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ssn' ? $ssn[4] : '' }}</td>
                        <td class="tin-dash">&ndash;</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ssn' ? $ssn[5] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ssn' ? $ssn[6] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ssn' ? $ssn[7] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ssn' ? $ssn[8] : '' }}</td>
                    </tr>
                </table>

                <div style="font-weight: bold; font-size: 8pt; margin: 3px 0 2px 0;">or</div>

                <div style="font-size: 7.5pt; font-weight: bold; border: 1px solid #000; border-bottom: none; padding: 2px 5px; display: inline-block;">
                    Employer identification number
                </div>
                <table class="tin-digit-table">
                    <tr>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ein' ? $ein[0] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ein' ? $ein[1] : '' }}</td>
                        <td class="tin-dash">&ndash;</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ein' ? $ein[2] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ein' ? $ein[3] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ein' ? $ein[4] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ein' ? $ein[5] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ein' ? $ein[6] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ein' ? $ein[7] : '' }}</td>
                        <td class="tin-digit-box">{{ $w9->tin_type === 'ein' ? $ein[8] : '' }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    {{-- PART II: CERTIFICATION --}}
    <table class="part-bar">
        <tr>
            <td class="part-tag">Part II</td>
            <td class="part-heading">Certification</td>
        </tr>
    </table>

    <div style="font-size: 7.4pt; margin-top: 3px;">
        Under penalties of perjury, I certify that:
        <ol class="cert-list">
            <li>The number shown on this form is my correct taxpayer identification number (or I am waiting for a number to be issued to me); and</li>
            <li>I am not subject to backup withholding because (a) I am exempt from backup withholding, or (b) I have not been notified by the Internal Revenue Service (IRS) that I am subject to backup withholding as a result of a failure to report all interest or dividends, or (c) the IRS has notified me that I am no longer subject to backup withholding; and</li>
            <li>I am a U.S. citizen or other U.S. person (defined below); and</li>
            <li>The FATCA code(s) entered on this form (if any) indicating that I am exempt from FATCA reporting is correct.</li>
        </ol>
        <div style="font-size: 7.1pt; line-height: 1.22;">
            <strong>Certification instructions.</strong> You must cross out item 2 above if you have been notified by the IRS that you are currently subject to backup withholding because you have failed to report all interest and dividends on your tax return. For real estate transactions, item 2 does not apply. For mortgage interest paid, acquisition or abandonment of secured property, cancellation of debt, contributions to an individual retirement arrangement (IRA), and, generally, payments other than interest and dividends, you are not required to sign the certification, but you must provide your correct TIN. See the instructions for Part II, later.
        </div>
    </div>

    {{-- SIGN HERE BAR --}}
    <table class="sign-table">
        <tr>
            <td class="sign-here">Sign<br>Here</td>
            <td class="sign-label">Signature of<br>U.S. person</td>
            <td class="sign-val">
                @if($w9->signature_data)
                    <img src="{{ $w9->signature_data }}" alt="Signature" class="sig-img">
                @elseif($w9->signature_typed_name)
                    <span class="sig-typed">{{ $w9->signature_typed_name }}</span>
                @endif
            </td>
            <td class="date-label">Date</td>
            <td class="date-val">{{ $w9->signed_date ? $w9->signed_date->format('m/d/Y') : '' }}</td>
        </tr>
    </table>

    {{-- GENERAL INSTRUCTIONS (MATCHES ATTACHED FORM W-9 REV. MARCH 2024 PAGE 1) --}}
    <table class="instructions-table">
        <tr>
            <td style="padding-right: 10px;">
                <div class="inst-title">General Instructions</div>
                <p style="margin: 2px 0;">Section references are to the Internal Revenue Code unless otherwise noted.</p>
                <p style="margin: 3px 0;"><strong>Future developments.</strong> For the latest information about developments related to Form W-9 and its instructions, such as legislation enacted after they were published, go to <em>www.irs.gov/FormW9</em>.</p>
                <div class="inst-sub">What’s New</div>
                <p style="margin: 2px 0;">Line 3a has been modified to clarify how a disregarded entity completes this line. An LLC that is a disregarded entity should check the appropriate box for the tax classification of its owner. Otherwise, it should check the “LLC” box and enter its appropriate tax classification.</p>
            </td>
            <td style="padding-left: 10px;">
                <p style="margin: 2px 0;">New line 3b has been added to this form. A flow-through entity is required to complete this line to indicate that it has direct or indirect foreign partners, owners, or beneficiaries when it provides the Form W-9 to another flow-through entity in which it has an ownership interest. This change is intended to provide a flow-through entity with information regarding the status of its indirect foreign partners, owners, or beneficiaries, so that it can satisfy any applicable reporting requirements. For example, a partnership that has any indirect foreign partners may be required to complete Schedules K-2 and K-3. See the Partnership Instructions for Schedules K-2 and K-3 (Form 1065).</p>
                <div class="inst-sub">Purpose of Form</div>
                <p style="margin: 2px 0;">An individual or entity (Form W-9 requester) who is required to file an information return with the IRS is giving you this form because they must obtain your correct taxpayer identification number (TIN).</p>
            </td>
        </tr>
    </table>

    {{-- IRS FOOTER --}}
    <table class="footer-bar">
        <tr>
            <td style="width: 33%; color: #444;">Digital E-Signed via Wright Finder Trans LLC</td>
            <td style="width: 34%; text-align: center;">Cat. No. 10231X</td>
            <td style="width: 33%; text-align: right;">Form <strong>W-9</strong> (Rev. 3-2024)</td>
        </tr>
    </table>
</body>
</html>
