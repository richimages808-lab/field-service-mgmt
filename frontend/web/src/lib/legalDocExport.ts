/**
 * Legal Document Export Utilities
 * Exports regional Terms & Conditions documents as:
 *   - Editable Microsoft Word (.docx) via standards-compliant OOXML ZIP
 *   - Non-editable Adobe PDF (.pdf) via jsPDF
 *   - Emailable plain-text / mailto draft helpers
 */

import { TERM_CATEGORIES, type TermCategory } from './quoteTerms';

export interface LegalExportClause {
    category: TermCategory | string;
    text: string;
}

export interface LegalExportDocumentPayload {
    companyLegalName: string;
    regionCode: string;
    regionName: string;
    country?: string;
    reviewStatus?: 'pending_legal_review' | 'counsel_reviewed';
    versionNumber?: number;
    savedAt?: string;
    caveats?: string;
    clauses: LegalExportClause[];
    disclaimerText?: string;
}

export const DEFAULT_LEGAL_EXPORT_DISCLAIMER =
    'BEST-EFFORT DRAFT DISCLAIMER: This Terms & Conditions document is a best-effort informational draft generated for convenience based on your selected operating region and company caveats. It does not constitute formal legal advice. Before relying on this document with customers, please have your legal team or qualified local attorney review every clause for accuracy, enforceability, and statutory compliance.';

const CATEGORY_LABELS: Record<string, string> = TERM_CATEGORIES.reduce((acc, c) => {
    acc[c.key] = c.label;
    return acc;
}, {} as Record<string, string>);

function slugSegment(val: string, fallback: string): string {
    const clean = (val || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
    return clean || fallback;
}

function formatDateTimeTag(isoOrDate?: string): string {
    const d = isoOrDate ? new Date(isoOrDate) : new Date();
    const valid = Number.isNaN(d.getTime()) ? new Date() : d;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${valid.getFullYear()}-${pad(valid.getMonth() + 1)}-${pad(valid.getDate())}_${pad(valid.getHours())}-${pad(valid.getMinutes())}`;
}

export function buildLegalDocumentFilename(
    payload: Pick<LegalExportDocumentPayload, 'companyLegalName' | 'regionName' | 'regionCode' | 'versionNumber' | 'savedAt'>,
    ext: 'pdf' | 'docx'
): string {
    const company = slugSegment(payload.companyLegalName || 'Company', 'Company');
    const region = slugSegment(payload.regionName || payload.regionCode || 'Region', 'Region');
    const ver = payload.versionNumber ? `_v${payload.versionNumber}` : '';
    const dt = formatDateTimeTag(payload.savedAt);
    return `${company}_Legal-Terms_${region}${ver}_${dt}.${ext}`;
}

function escapeXml(str: string): string {
    return (str || '')
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/**
 * Normalize typography characters not in Windows-1252 / jsPDF standard Helvetica
 * while preserving Western European accents (French, German, Spanish, etc.).
 */
export function sanitizePdfText(str: string): string {
    return (str || '')
        .replace(/[\u2018\u2019\u2032]/g, "'")
        .replace(/[\u201C\u201D\u2033]/g, '"')
        .replace(/[\u2013\u2014]/g, '-')
        .replace(/\u2026/g, '...')
        .replace(/\u2022/g, '*')
        .replace(/\u20AC/g, 'EUR')
        .replace(/\u00A0/g, ' ');
}

function groupClauses(clauses: LegalExportClause[]): Array<{ key: string; label: string; items: LegalExportClause[] }> {
    const order = ['payment', 'scope', 'warranty', 'liability', 'general', 'jurisdiction'];
    const map = new Map<string, LegalExportClause[]>();
    for (const c of clauses) {
        if (!c?.text?.trim()) continue;
        const cat = String(c.category || 'general').toLowerCase();
        const existing = map.get(cat) || [];
        existing.push(c);
        map.set(cat, existing);
    }

    const keys = [
        ...order.filter((k) => map.has(k)),
        ...Array.from(map.keys()).filter((k) => !order.includes(k)),
    ];

    return keys.map((key) => ({
        key,
        label: CATEGORY_LABELS[key] || key.toUpperCase(),
        items: map.get(key) || [],
    }));
}

// ═══════════════════════════════════════════════════════════════════════════
//  PURE-JS ZIP (STORE MODE) + VALID ECMA-376 WORD (.DOCX) BUILDER
// ═══════════════════════════════════════════════════════════════════════════

const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[i] = c >>> 0;
    }
    return table;
})();

function crc32(bytes: Uint8Array): number {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
        crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function writeU16(view: DataView, offset: number, val: number) {
    view.setUint16(offset, val & 0xffff, true);
}

function writeU32(view: DataView, offset: number, val: number) {
    view.setUint32(offset, val >>> 0, true);
}

function buildStoredZip(entries: Array<{ path: string; content: string }>): Uint8Array {
    const encoder = new TextEncoder();
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

    const localChunks: Uint8Array[] = [];
    const centralChunks: Uint8Array[] = [];
    let offset = 0;

    for (const entry of entries) {
        const nameBytes = encoder.encode(entry.path);
        const dataBytes = encoder.encode(entry.content);
        const sum = crc32(dataBytes);

        // Local file header (30 bytes + filename)
        const localHdr = new Uint8Array(30 + nameBytes.length);
        const lv = new DataView(localHdr.buffer);
        writeU32(lv, 0, 0x04034b50); // signature
        writeU16(lv, 4, 20);         // version needed
        writeU16(lv, 6, 0x0800);     // UTF-8 filename flag
        writeU16(lv, 8, 0);          // compression: STORE (0)
        writeU16(lv, 10, dosTime);
        writeU16(lv, 12, dosDate);
        writeU32(lv, 14, sum);
        writeU32(lv, 18, dataBytes.length);
        writeU32(lv, 22, dataBytes.length);
        writeU16(lv, 26, nameBytes.length);
        writeU16(lv, 28, 0);         // extra length
        localHdr.set(nameBytes, 30);

        // Central directory header (46 bytes + filename)
        const centralHdr = new Uint8Array(46 + nameBytes.length);
        const cv = new DataView(centralHdr.buffer);
        writeU32(cv, 0, 0x02014b50); // signature
        writeU16(cv, 4, 20);         // version made by
        writeU16(cv, 6, 20);         // version needed
        writeU16(cv, 8, 0x0800);     // UTF-8 filename flag
        writeU16(cv, 10, 0);         // compression: STORE (0)
        writeU16(cv, 12, dosTime);
        writeU16(cv, 14, dosDate);
        writeU32(cv, 16, sum);
        writeU32(cv, 20, dataBytes.length);
        writeU32(cv, 24, dataBytes.length);
        writeU16(cv, 28, nameBytes.length);
        writeU16(cv, 30, 0);         // extra len
        writeU16(cv, 32, 0);         // comment len
        writeU16(cv, 34, 0);         // disk start
        writeU16(cv, 36, 0);         // internal attrs
        writeU32(cv, 38, 0);         // external attrs
        writeU32(cv, 42, offset);    // local header offset
        centralHdr.set(nameBytes, 46);

        localChunks.push(localHdr, dataBytes);
        centralChunks.push(centralHdr);
        offset += localHdr.length + dataBytes.length;
    }

    const centralDirSize = centralChunks.reduce((acc, c) => acc + c.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    writeU32(ev, 0, 0x06054b50);
    writeU16(ev, 4, 0);
    writeU16(ev, 6, 0);
    writeU16(ev, 8, entries.length);
    writeU16(ev, 10, entries.length);
    writeU32(ev, 12, centralDirSize);
    writeU32(ev, 16, offset);
    writeU16(ev, 20, 0);

    const totalSize = offset + centralDirSize + eocd.length;
    const out = new Uint8Array(totalSize);
    let cursor = 0;
    for (const chunk of localChunks) {
        out.set(chunk, cursor);
        cursor += chunk.length;
    }
    for (const chunk of centralChunks) {
        out.set(chunk, cursor);
        cursor += chunk.length;
    }
    out.set(eocd, cursor);
    return out;
}

function wParagraph(
    text: string,
    opts?: { bold?: boolean; italic?: boolean; sizeHalfPt?: number; colorHex?: string; spaceBefore?: number; spaceAfter?: number; fillHex?: string }
): string {
    const rPrParts: string[] = [];
    if (opts?.bold) rPrParts.push('<w:b/>');
    if (opts?.italic) rPrParts.push('<w:i/>');
    if (opts?.colorHex) rPrParts.push(`<w:color w:val="${opts.colorHex}"/>`);
    if (opts?.sizeHalfPt) rPrParts.push(`<w:sz w:val="${opts.sizeHalfPt}"/><w:szCs w:val="${opts.sizeHalfPt}"/>`);
    const rPr = rPrParts.length ? `<w:rPr>${rPrParts.join('')}</w:rPr>` : '';

    const pPrParts: string[] = [];
    if (opts?.spaceBefore !== undefined || opts?.spaceAfter !== undefined) {
        pPrParts.push(`<w:spacing w:before="${opts?.spaceBefore ?? 0}" w:after="${opts?.spaceAfter ?? 120}"/>`);
    }
    if (opts?.fillHex) {
        pPrParts.push(`<w:shd w:val="clear" w:color="auto" w:fill="${opts.fillHex}"/>`);
    }
    const pPr = pPrParts.length ? `<w:pPr>${pPrParts.join('')}</w:pPr>` : '';

    return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

/**
 * Generate raw OOXML (.docx) binary bytes for editable Microsoft Word / Google Docs use.
 */
export function buildLegalDocxBytes(payload: LegalExportDocumentPayload): Uint8Array {
    const disclaimer = payload.disclaimerText || DEFAULT_LEGAL_EXPORT_DISCLAIMER;
    const companyName = payload.companyLegalName || 'Service Provider';
    const regionTitle = payload.regionName ? `${payload.regionName} (${payload.regionCode})` : payload.regionCode;
    const dateDisplay = payload.savedAt
        ? new Date(payload.savedAt).toLocaleString()
        : new Date().toLocaleString();
    const statusLabel = payload.reviewStatus === 'counsel_reviewed'
        ? 'Reviewed & Approved by Legal Counsel'
        : 'Best-Effort Draft — Legal Counsel Review Recommended';

    const paragraphs: string[] = [];
    paragraphs.push(wParagraph(`${companyName} — Terms & Conditions`, { bold: true, sizeHalfPt: 34, colorHex: '1E293B', spaceAfter: 80 }));
    paragraphs.push(wParagraph(`Region / Jurisdiction: ${regionTitle}`, { bold: true, sizeHalfPt: 24, colorHex: '3730A3', spaceAfter: 60 }));
    paragraphs.push(
        wParagraph(
            `${payload.versionNumber ? `Version ${payload.versionNumber}  |  ` : ''}Date & Time: ${dateDisplay}  |  Status: ${statusLabel}`,
            { sizeHalfPt: 20, colorHex: '475569', spaceAfter: 180 }
        )
    );

    // Highlighted Disclaimer Box
    paragraphs.push(wParagraph('IMPORTANT NOTICE — BEST-EFFORT DRAFT', { bold: true, sizeHalfPt: 20, colorHex: '92400E', fillHex: 'FEF3C7', spaceBefore: 80, spaceAfter: 40 }));
    paragraphs.push(wParagraph(disclaimer, { sizeHalfPt: 19, colorHex: '78350F', fillHex: 'FEF3C7', spaceAfter: 200 }));

    if (payload.caveats && payload.caveats.trim()) {
        paragraphs.push(wParagraph('Company Caveats & Custom Stipulations Included', { bold: true, sizeHalfPt: 22, colorHex: '1E40AF', fillHex: 'EFF6FF', spaceBefore: 80, spaceAfter: 40 }));
        paragraphs.push(wParagraph(payload.caveats.trim(), { sizeHalfPt: 20, colorHex: '1E3A8A', fillHex: 'EFF6FF', spaceAfter: 200 }));
    }

    const groups = groupClauses(payload.clauses);
    let globalIdx = 1;
    if (groups.length === 0) {
        paragraphs.push(wParagraph('No clauses configured for this region yet.', { italic: true, sizeHalfPt: 20, colorHex: '64748B' }));
    } else {
        for (const group of groups) {
            paragraphs.push(wParagraph(group.label.toUpperCase(), { bold: true, sizeHalfPt: 22, colorHex: '1E293B', spaceBefore: 160, spaceAfter: 80 }));
            for (const item of group.items) {
                paragraphs.push(wParagraph(`${globalIdx}. ${item.text}`, { sizeHalfPt: 21, colorHex: '334155', spaceAfter: 110 }));
                globalIdx++;
            }
        }
    }

    paragraphs.push(wParagraph(`End of ${regionTitle} Legal Terms — Verify accuracy with qualified legal counsel prior to formal issuance.`, { italic: true, sizeHalfPt: 18, colorHex: '64748B', spaceBefore: 220 }));

    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/>
    </w:sectPr>
  </w:body>
</w:document>`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

    const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

    return buildStoredZip([
        { path: '[Content_Types].xml', content: contentTypesXml },
        { path: '_rels/.rels', content: relsXml },
        { path: 'word/document.xml', content: documentXml },
    ]);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Download editable Microsoft Word (.docx) legal document.
 */
export function exportLegalDocumentWord(payload: LegalExportDocumentPayload): string {
    const bytes = buildLegalDocxBytes(payload);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const filename = buildLegalDocumentFilename(payload, 'docx');
    triggerBlobDownload(blob, filename);
    return filename;
}

/**
 * Download non-editable Adobe PDF (.pdf) legal document.
 */
export async function exportLegalDocumentPDF(payload: LegalExportDocumentPayload): Promise<string> {
    const { default: jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;
    let y = margin;

    const companyName = sanitizePdfText(payload.companyLegalName || 'Service Provider');
    const regionTitle = sanitizePdfText(payload.regionName ? `${payload.regionName} (${payload.regionCode})` : payload.regionCode);
    const dateDisplay = sanitizePdfText(payload.savedAt ? new Date(payload.savedAt).toLocaleString() : new Date().toLocaleString());
    const statusLabel = payload.reviewStatus === 'counsel_reviewed'
        ? 'Counsel Reviewed'
        : 'Best-Effort Draft - Legal Counsel Review Recommended';
    const disclaimer = sanitizePdfText(payload.disclaimerText || DEFAULT_LEGAL_EXPORT_DISCLAIMER);

    const ensureSpace = (neededMm: number) => {
        if (y + neededMm > pageHeight - 18) {
            pdf.addPage();
            y = 16;
        }
    };

    // ── Header banner ──
    pdf.setFillColor(30, 41, 59); // slate-800
    pdf.rect(0, 0, pageWidth, 28, 'F');
    pdf.setFillColor(79, 70, 229); // indigo-600 stripe
    pdf.rect(0, 28, pageWidth, 2, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.setTextColor(255, 255, 255);
    pdf.text(companyName, margin, 12);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.text(`Terms & Conditions - ${regionTitle}`, margin, 19);

    pdf.setFontSize(8.5);
    pdf.setTextColor(203, 213, 225);
    pdf.text(
        `${payload.versionNumber ? `Version ${payload.versionNumber} | ` : ''}Saved/Exported: ${dateDisplay} | ${statusLabel}`,
        margin,
        24.5
    );

    y = 37;

    // ── Best-Effort Disclaimer Callout Box ──
    const discLines = pdf.splitTextToSize(disclaimer, contentWidth - 8);
    const discHeight = discLines.length * 4.3 + 9;
    pdf.setFillColor(254, 243, 199); // amber-100
    pdf.setDrawColor(245, 158, 11); // amber-500
    pdf.roundedRect(margin, y, contentWidth, discHeight, 2, 2, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(146, 64, 14);
    pdf.text('BEST-EFFORT DRAFT - LEGAL TEAM REVIEW REQUIRED', margin + 4, y + 5.2);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(120, 53, 15);
    pdf.text(discLines, margin + 4, y + 9.5);
    y += discHeight + 6;

    // ── Custom Caveats Box (optional) ──
    if (payload.caveats && payload.caveats.trim()) {
        const cavText = sanitizePdfText(payload.caveats.trim());
        const cavLines = pdf.splitTextToSize(cavText, contentWidth - 8);
        const cavHeight = cavLines.length * 4.5 + 9;
        ensureSpace(cavHeight + 4);
        pdf.setFillColor(239, 246, 255);
        pdf.setDrawColor(147, 197, 253);
        pdf.roundedRect(margin, y, contentWidth, cavHeight, 2, 2, 'FD');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.5);
        pdf.setTextColor(30, 64, 175);
        pdf.text('COMPANY CAVEATS & CUSTOM STIPULATIONS', margin + 4, y + 5.2);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(30, 58, 138);
        pdf.text(cavLines, margin + 4, y + 9.5);
        y += cavHeight + 6;
    }

    // ── Clauses by Category ──
    const groups = groupClauses(payload.clauses);
    let globalIdx = 1;
    for (const group of groups) {
        ensureSpace(14);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10.5);
        pdf.setTextColor(30, 41, 59);
        pdf.text(sanitizePdfText(group.label.toUpperCase()), margin, y);
        y += 2;
        pdf.setDrawColor(226, 232, 240);
        pdf.line(margin, y, pageWidth - margin, y);
        y += 5;

        for (const clause of group.items) {
            const lineText = `${globalIdx}. ${sanitizePdfText(clause.text)}`;
            const wrapped = pdf.splitTextToSize(lineText, contentWidth);
            ensureSpace(wrapped.length * 4.7 + 4);
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(9.5);
            pdf.setTextColor(51, 65, 85);
            pdf.text(wrapped, margin, y);
            y += wrapped.length * 4.7 + 3;
            globalIdx++;
        }
        y += 3;
    }

    // ── Footers on every page ──
    const totalPages = pdf.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
        pdf.setPage(p);
        pdf.setDrawColor(226, 232, 240);
        pdf.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(7.5);
        pdf.setTextColor(100, 116, 139);
        pdf.text('Best-effort draft - have your legal team review for accuracy.', margin, pageHeight - 8.5);
        pdf.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 8.5, { align: 'right' });
    }

    const filename = buildLegalDocumentFilename(payload, 'pdf');
    pdf.save(filename);
    return filename;
}

/**
 * Plain-text rendering for clipboard copy or email bodies.
 */
export function formatLegalDocumentPlainText(payload: LegalExportDocumentPayload): string {
    const companyName = payload.companyLegalName || 'Service Provider';
    const regionTitle = payload.regionName ? `${payload.regionName} (${payload.regionCode})` : payload.regionCode;
    const dateDisplay = payload.savedAt ? new Date(payload.savedAt).toLocaleString() : new Date().toLocaleString();
    const disclaimer = payload.disclaimerText || DEFAULT_LEGAL_EXPORT_DISCLAIMER;

    const lines: string[] = [
        `${companyName} — Terms & Conditions (${regionTitle})`,
        `${payload.versionNumber ? `Version ${payload.versionNumber} | ` : ''}Date & Time: ${dateDisplay}`,
        '',
        `NOTICE: ${disclaimer}`,
    ];

    if (payload.caveats && payload.caveats.trim()) {
        lines.push('', `Custom Caveats: ${payload.caveats.trim()}`);
    }

    const groups = groupClauses(payload.clauses);
    let idx = 1;
    for (const g of groups) {
        lines.push('', g.label.toUpperCase());
        for (const item of g.items) {
            lines.push(`${idx}. ${item.text}`);
            idx++;
        }
    }

    return lines.join('\n');
}

export function buildLegalDocumentMailtoUrl(
    payload: LegalExportDocumentPayload,
    recipientEmail: string = ''
): string {
    const regionTitle = payload.regionName || payload.regionCode;
    const companyName = payload.companyLegalName || 'Our Company';
    const subject = `${companyName} — Terms & Conditions (${regionTitle}${payload.versionNumber ? `, v${payload.versionNumber}` : ''})`;
    const fullBody = formatLegalDocumentPlainText(payload);
    // Keep mailto URI safely within desktop & web mail client URL limits
    const bodyText = fullBody.length > 1500
        ? `${fullBody.slice(0, 1500)}\n\n[Truncated — attach the downloaded .pdf or .docx file to this email]`
        : fullBody;
    return `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
}
