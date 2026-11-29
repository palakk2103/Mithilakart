import toast from 'react-hot-toast';
import { downloadCsv } from '../../../shared/utils/spreadsheet';

const SKIP_HEADERS = /^(actions?|)$/i;
const clean = (el) => (el?.innerText || '').replace(/\s+/g, ' ').trim();

/**
 * Downloads the table the admin is looking at (current filters / search applied) as CSV.
 * `scope` = element or selector to look in (default: the page's <main>); the first table
 * with rows is used. Action columns (header "Actions" or blank) are left out.
 */
export function exportVisibleTable(filename, scope = 'main') {
  const root = typeof scope === 'string' ? document.querySelector(scope) : scope;
  const table = [...(root || document).querySelectorAll('table')].find((t) => t.tBodies[0]?.rows.length);
  const headerCells = table ? [...(table.tHead?.rows[0]?.cells || [])] : [];
  const keep = headerCells.map((c) => !SKIP_HEADERS.test(clean(c)));
  const rows = table
    ? [...table.tBodies[0].rows]
      .filter((r) => r.cells.length === headerCells.length || !headerCells.length)
      .map((r) => [...r.cells].filter((_, i) => keep[i] ?? true).map(clean))
    : [];
  if (!rows.length) {
    toast.error('Nothing to export yet');
    return;
  }
  const headers = headerCells.filter((_, i) => keep[i]).map(clean);
  const stamp = new Date().toISOString().slice(0, 10);
  downloadCsv(`${filename}-${stamp}.csv`, headers.length ? headers : rows[0].map((_, i) => `Column ${i + 1}`), rows);
  toast.success(`Exported ${rows.length} row${rows.length === 1 ? '' : 's'}`);
}

/** "Export PDF": the browser's print dialog, where "Save as PDF" is one click. */
export function printPage() {
  window.print();
}
