import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { isNativePlatform } from './platform.ts';

/**
 * Generates a direct multi-page A4 PDF download from archival light-paper `.patrika-page`
 * DOM sections using html2canvas-pro (Tailwind v4 oklch/oklab compatible, full Devanagari
 * ligature shaping, and crisp inline SVG chart rasterization) + jsPDF download or native
 * Android share/save bridge inside Capacitor APKs.
 */
export async function exportPatrikaPdf(
  pageElements: HTMLElement[],
  filename: string,
  onProgress?: (current: number, total: number) => void,
): Promise<void> {
  if (!pageElements.length) {
    throw new Error('No printable Patrika sections found.');
  }

  // Wait for Noto Sans Devanagari & Cormorant Garamond webfonts to finish loading
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidthMm = pdf.internal.pageSize.getWidth(); // 210mm
  const pageHeightMm = pdf.internal.pageSize.getHeight(); // 297mm
  const marginX = 10;
  const marginTop = 10;
  const marginBottom = 13;
  const usableWidthMm = pageWidthMm - marginX * 2;
  const usableHeightMm = pageHeightMm - marginTop - marginBottom;

  let isFirstPage = true;

  for (let idx = 0; idx < pageElements.length; idx++) {
    onProgress?.(idx + 1, pageElements.length);
    const el = pageElements[idx];

    const canvas = await html2canvas(el, {
      scale: 2,
      backgroundColor: '#FFFFFF',
      useCORS: true,
      logging: false,
      windowWidth: Math.max(el.scrollWidth, 920),
    });

    const imgWidthPx = canvas.width;
    const imgHeightPx = canvas.height;
    const mmPerPx = usableWidthMm / imgWidthPx;
    const sliceHeightPx = Math.floor(usableHeightMm / mmPerPx);

    let offsetY = 0;
    while (offsetY < imgHeightPx) {
      const currentSlicePx = Math.min(sliceHeightPx, imgHeightPx - offsetY);
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = imgWidthPx;
      sliceCanvas.height = currentSlicePx;
      const ctx = sliceCanvas.getContext('2d');
      if (!ctx) break;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, imgWidthPx, currentSlicePx);
      ctx.drawImage(
        canvas,
        0,
        offsetY,
        imgWidthPx,
        currentSlicePx,
        0,
        0,
        imgWidthPx,
        currentSlicePx,
      );

      const imgData = sliceCanvas.toDataURL('image/jpeg', 0.94);
      const renderedHeightMm = currentSlicePx * mmPerPx;

      if (!isFirstPage) {
        pdf.addPage();
      }
      isFirstPage = false;

      pdf.addImage(
        imgData,
        'JPEG',
        marginX,
        marginTop,
        usableWidthMm,
        renderedHeightMm,
        undefined,
        'FAST',
      );

      offsetY += currentSlicePx;
    }
  }

  // Stamp clean archival page numbers at the bottom of every page
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(120, 113, 108);
    pdf.text(`GrahaGanita Janma Patrika  ·  Page ${p} / ${totalPages}`, pageWidthMm / 2, pageHeightMm - 6, {
      align: 'center',
    });
  }

  const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;

  if (isNativePlatform()) {
    const dataUri = pdf.output('datauristring');
    const base64Data = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
    const saved = await Filesystem.writeFile({
      path: safeFilename,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: safeFilename,
      url: saved.uri,
      dialogTitle: safeFilename,
    });
    return;
  }

  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = safeFilename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
}

/**
 * Isolated same-origin iframe print bridge so printing works reliably even when
 * app chrome or dark mode is active, without calling window.open().
 */
export function printDossierViaIframe(container: HTMLElement, title: string): boolean {
  try {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return false;
    }

    // Collect existing stylesheets so Tailwind classes render identically in the print iframe
    const headNodes = Array.from(
      document.querySelectorAll('link[rel="stylesheet"], style'),
    )
      .map((node) => node.outerHTML)
      .join('\n');

    doc.open();
    doc.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title.replace(/</g, '&lt;')}</title>
  ${headNodes}
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    html, body { background: #FFFFFF !important; color: #1C1917 !important; margin: 0; padding: 0; }
    .patrika-page { break-after: page; page-break-after: always; box-shadow: none !important; border: none !important; }
    .patrika-page:last-child { break-after: auto; page-break-after: auto; }
    .no-print { display: none !important; }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  </style>
</head>
<body class="bg-white text-[#1C1917]">
  ${container.outerHTML}
</body>
</html>`);
    doc.close();

    const cleanup = () => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    };

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // Ignore if sandboxed iframe blocks print dialog
      }
      setTimeout(cleanup, 2500);
    }, 350);

    return true;
  } catch {
    return false;
  }
}
