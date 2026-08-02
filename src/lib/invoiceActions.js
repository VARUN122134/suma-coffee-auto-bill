import { buildInvoicePdf, downloadInvoicePdf, printInvoicePdf } from './pdf';

export function isNative() {
  return typeof window !== 'undefined' && !!window.Capacitor && !!window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
}

function pdfBase64(shop, inv) {
  const doc = buildInvoicePdf(shop, inv);
  return doc.output('datauristring').split(',')[1];
}

function fileName(inv) {
  const safe = (inv.customerName || 'invoice').replace(/[^a-z0-9]+/gi, '').slice(0, 12) || 'INVOICE';
  return `INV-${String(inv.invoiceNo || 0).padStart(4, '0')}-${safe}.pdf`;
}

async function saveSharePdf(shop, inv) {
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');
  const base64 = pdfBase64(shop, inv);
  const fname = fileName(inv);
  await Filesystem.writeFile({ path: fname, data: base64, directory: Directory.Cache, recursive: true });
  const uri = await Filesystem.getUri({ path: fname, directory: Directory.Cache });
  await Share.share({ title: fname, url: uri.uri, dialogTitle: fname });
}

export async function downloadInvoice(shop, inv) {
  if (isNative()) return saveSharePdf(shop, inv);
  downloadInvoicePdf(shop, inv);
}

export async function printInvoice(shop, inv) {
  if (isNative()) return saveSharePdf(shop, inv);
  printInvoicePdf(shop, inv);
}
