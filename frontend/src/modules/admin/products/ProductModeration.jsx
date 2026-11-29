import React, { useState, useEffect } from 'react';
import { productsApi } from '../services/api';
import { extractList, mapProduct } from '../utils/mappers';
import { 
  CheckCircle2, XCircle, ShoppingBag, Eye, 
  Tag, Layers, ArrowRight, AlertCircle, Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const ProductModeration = () => {
  const [pendingProducts, setPendingProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [previewProduct, setPreviewProduct] = useState(null);

  const fetchPending = async () => {
    setLoading(true);
    const { data, error: apiError } = await productsApi.getAll({ status: 'pending' });
    if (apiError) {
      setError(apiError);
      setPendingProducts([]);
    } else {
      setError(null);
      setPendingProducts(extractList(data).map(mapProduct).filter((p) => p.status === 'Pending'));
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleApprove = async (id) => {
    const { error: apiError } = await productsApi.approve(id);
    if (!apiError) {
      setPendingProducts((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const handleDelete = async (id) => {
    const { error: apiError } = await productsApi.delete(id);
    if (!apiError) {
      setPendingProducts((prev) => prev.filter((p) => p.id !== id));
    }
  };

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Catalog Moderation</h2>
          <p className="text-slate-500 font-medium text-sm mt-1">Review new products before they go live on the marketplace.</p>
        </div>
        <div className="px-5 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
           <Layers size={14} />
           {pendingProducts.length} Pending Products
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {pendingProducts.length > 0 ? (
            pendingProducts.map((product, index) => (
              <motion.div 
                key={product.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden flex flex-col group"
              >
                <div className="h-56 bg-slate-50 relative overflow-hidden flex items-center justify-center p-8">
                   <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                   <ShoppingBag size={64} className="text-slate-200 group-hover:scale-110 transition-transform" />
                   <div className="absolute top-4 left-4 px-3 py-1 bg-white/90 backdrop-blur-md border border-white/20 rounded-full text-[10px] font-black uppercase tracking-widest text-slate-900 shadow-sm">
                      {product.category}
                   </div>
                   <button
                     type="button"
                     onClick={() => setPreviewProduct(product)}
                     title="Preview Product"
                     className="absolute bottom-4 right-4 p-3 bg-white text-slate-900 rounded-2xl shadow-xl opacity-0 group-hover:opacity-100 sm:group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all"
                   >
                      <Eye size={20} />
                   </button>
                </div>

                <div className="p-6 space-y-4">
                   <div>
                      <h3 className="font-black text-slate-900 leading-tight line-clamp-1">{product.name}</h3>
                      <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-1">Vendor ID: {product.vendorId}</p>
                   </div>

                   <div className="flex justify-between items-center bg-slate-50 rounded-2xl p-4 border border-slate-100">
                      <div>
                         <p className="text-[10px] text-slate-400 font-bold uppercase">Price</p>
                         <p className="text-lg font-black text-slate-900">₹{product.price.toLocaleString()}</p>
                      </div>
                      <div className="text-right">
                         <p className="text-[10px] text-slate-400 font-bold uppercase">Initial Stock</p>
                         <p className="text-lg font-black text-slate-900">{product.stock}</p>
                      </div>
                   </div>

                   <div className="flex gap-3 pt-2">
                      <button 
                        onClick={() => handleDelete(product.id)}
                        className="p-4 border border-red-100 text-red-500 rounded-2xl hover:bg-red-50 transition-all flex items-center justify-center flex-1"
                      >
                         <Trash2 size={18} />
                      </button>
                      <button 
                        onClick={() => handleApprove(product.id)}
                        className="flex-[3] py-4 bg-black text-white rounded-2xl text-xs font-black uppercase tracking-widest shadow-xl shadow-black/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                      >
                         <CheckCircle2 size={18} />
                         Approve Product
                      </button>
                   </div>
                </div>
              </motion.div>
            ))
          ) : (
            <div className="col-span-full py-24 bg-white rounded-[40px] border border-slate-100 flex flex-col items-center justify-center text-center shadow-sm">
               <div className="w-24 h-24 bg-green-50 rounded-full flex items-center justify-center text-green-500 mb-8 border border-green-100 shadow-inner">
                  <CheckCircle2 size={48} strokeWidth={3} />
               </div>
               <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Catalog is Clean</h3>
               <p className="text-slate-400 font-medium mt-3 max-w-sm px-8">Every product has been reviewed and verified. No pending moderation tasks.</p>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Product Preview Modal */}
      {previewProduct && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setPreviewProduct(null)}>
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-widest text-blue-600">{previewProduct.category || 'Uncategorized'}</span>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-1 break-words">{previewProduct.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">Vendor: {previewProduct.seller || 'Unknown'}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProduct(null)}
                className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900 shrink-0"
              >
                <XCircle size={18} />
              </button>
            </div>
            {previewProduct.image && (
              <img src={previewProduct.image} alt={previewProduct.name} className="w-full h-56 object-contain bg-slate-50 rounded-2xl p-3" />
            )}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl">
                <p className="text-[10px] font-bold uppercase text-slate-400">Price</p>
                <p className="text-base font-black text-slate-900 mt-0.5">₹{Number(previewProduct.price || 0).toLocaleString()}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <p className="text-[10px] font-bold uppercase text-slate-400">Initial Stock</p>
                <p className="text-base font-black text-slate-900 mt-0.5">{previewProduct.stock ?? 0}</p>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={async () => { await handleDelete(previewProduct.id); setPreviewProduct(null); }}
                className="flex-1 py-3 bg-red-50 text-red-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-red-100"
              >
                Reject / Delete
              </button>
              <button
                type="button"
                onClick={async () => { await handleApprove(previewProduct.id); setPreviewProduct(null); }}
                className="flex-1 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-black"
              >
                Approve
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductModeration;
