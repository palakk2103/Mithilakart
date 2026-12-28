import { useCallback, useEffect, useState } from 'react';
import { bannersApi } from '../services/api';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { clearPublicCache } from '../../../shared/api/publicCache';
import toast from 'react-hot-toast';

export const idOf = (o) => String(o?._id || o?.id || '');

/**
 * "Create Banner": the place picked in the popup and the banners it already holds (their shape and order carry on).
 * `fetchBanners(id)` resolves to { banners, error }; keep it outside the component so it does not change.
 */
export const useCreateTarget = (fetchBanners) => {
  const [createFor, setCreateFor] = useState('');
  const [loaded, setLoaded] = useState({ id: '', banners: [] });

  useEffect(() => {
    if (!createFor) return undefined;
    let cancelled = false;
    fetchBanners(createFor).then(({ banners, error }) => {
      if (cancelled) return;
      if (error) { toast.error(error); setCreateFor(''); return; }
      setLoaded({ id: createFor, banners });
    });
    return () => { cancelled = true; };
  }, [createFor, fetchBanners]);

  const reset = useCallback(() => { setCreateFor(''); setLoaded({ id: '', banners: [] }); }, []);
  const ready = Boolean(createFor) && loaded.id === createFor;
  return { createFor, setCreateFor, reset, ready, banners: ready ? loaded.banners : [] };
};

/** Hide / show + delete (with confirmation) for banners that already exist. */
export const useBannerActions = ({ onChanged, confirmHide = false }) => {
  const [deleteTarget, setDeleteTarget] = useState(null);
  const done = () => { clearPublicCache(); onChanged?.(); };

  const toggle = async (b) => {
    const hiding = b.isActive !== false;
    if (hiding && confirmHide && !window.confirm(`Hide "${b.title}" from the storefront?`)) return;
    const { error } = await bannersApi.update(idOf(b), { isActive: !hiding });
    if (error) return toast.error(error);
    toast.success(hiding ? 'Banner hidden' : 'Banner is live again');
    done();
  };

  const remove = async () => {
    const { error } = await bannersApi.delete(idOf(deleteTarget));
    if (error) return toast.error(error);
    toast.success('Banner deleted');
    setDeleteTarget(null);
    done();
  };

  const deleteDialog = (
    <ConfirmDialog isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={remove} type="delete" message={`Delete "${deleteTarget?.title || 'this banner'}"?`} />
  );
  return { toggle, askDelete: setDeleteTarget, deleteDialog };
};
