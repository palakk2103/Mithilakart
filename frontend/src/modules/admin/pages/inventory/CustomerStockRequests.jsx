import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BellRing } from 'lucide-react';
import { productsApi, reportsApi } from '../../services/api';

/** Sold-out products customers asked to be notified about, most wanted first. */
const CustomerStockRequests = () => {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    reportsApi.getStockRequests().then(({ data, error: failed }) => {
      if (cancelled) return;
      if (failed) setError(failed);
      else setItems(data?.items || []);
    });
    return () => { cancelled = true; };
  }, []);

  const restock = async (item) => {
    const input = window.prompt(`New stock for "${item.title}" (now ${item.stock} units):`, String(Math.max(item.waiting * 2, 10)));
    if (input === null) return;
    const stock = Math.floor(Number(input));
    if (!Number.isFinite(stock) || stock < 0) { toast.error('Enter a whole number of units'); return; }
    setBusyId(item.productId);
    const { error: failed } = await productsApi.update(item.productId, { stock });
    setBusyId(null);
    if (failed) { toast.error(failed); return; }
    toast.success(stock > 0 ? `Stock set to ${stock}. ${item.waiting} waiting will be notified.` : 'Stock set to 0');
    setItems((rows) => rows.map((r) => (r.productId === item.productId ? { ...r, stock } : r)));
  };

  return (
    <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5" data-testid="customer-stock-requests">
      <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
        <BellRing size={18} className="text-rose-500" /> Customer Requests
      </h2>
      <p className="text-xs text-gray-500 mt-1">Customers who tapped “Notify Me” on a sold-out product. They are told automatically once stock is added.</p>

      {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
      {!error && items.length === 0 && <p className="text-sm text-gray-500 mt-3">No one is waiting for a product right now.</p>}
      {items.length > 0 && (
        <div className="mt-3 divide-y divide-gray-100">
          {items.map((item) => (
            <div key={item.productId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">{item.title}</p>
                <p className="text-xs text-gray-500">{item.sellerName} · {item.stock} in stock</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-rose-600 bg-rose-50 rounded-full px-3 py-1">{item.waiting} waiting</span>
                <button
                  type="button"
                  disabled={busyId === item.productId}
                  onClick={() => restock(item)}
                  className="text-xs font-bold text-white bg-gray-900 rounded-lg px-3 py-2 disabled:opacity-50"
                >
                  Set stock
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CustomerStockRequests;
