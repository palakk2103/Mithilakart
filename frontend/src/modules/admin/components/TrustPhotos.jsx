import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { getImageUrl } from '../../../shared/utils/imageUtils';
import { SAMPLE_CUSTOMER_PHOTOS } from '../../../shared/config/sampleCustomers';
import { Toggle } from './SettingsUi';

const MAX = 4;

/**
 * The customer pictures of the order summary's trust card. `onChange` receives a function from the current
 * list to the new one. With nothing uploaded, customers see the sample faces shown here.
 */
const TrustPhotos = ({ photos, show, onShow, onChange }) => {
  const [uploading, setUploading] = useState(false);

  const add = async (event) => {
    const files = [...(event.target.files || [])].slice(0, MAX - photos.length);
    event.target.value = '';
    if (!files.length) return;
    setUploading(true);
    try {
      for (const file of files) {
        const url = await uploadCmsImage(file);
        onChange((list) => [...list, url].slice(0, MAX));
      }
    } catch (err) {
      toast.error(err?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mt-5 space-y-3" data-testid="trust-photo-settings">
      <Toggle label="Show customer pictures" hint="Round pictures under the heading." checked={show} onChange={onShow} />
      {show && (
        <>
          <p className="text-xs text-slate-500">
            {photos.length
              ? `${photos.length} of ${MAX} uploaded. Customers see these.`
              : 'Nothing uploaded yet, so customers see these sample (AI-generated) faces. Upload your own to replace all of them.'}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {(photos.length ? photos : SAMPLE_CUSTOMER_PHOTOS).map((url, i) => (
              <div key={`${url}-${i}`} className="flex flex-col items-center gap-1" data-testid={photos.length ? 'trust-photo' : 'trust-sample'}>
                <img src={photos.length ? getImageUrl(url) : url} alt="" className={`w-16 h-16 rounded-full object-cover border-2 border-amber-300 ${photos.length ? '' : 'opacity-60'}`} />
                {photos.length ? (
                  <button type="button" aria-label={`Remove picture ${i + 1}`} onClick={() => onChange((list) => list.filter((_, j) => j !== i))} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50">
                    <Trash2 size={15} />
                  </button>
                ) : <span className="text-[10px] font-bold uppercase text-slate-400">Sample</span>}
              </div>
            ))}
            {photos.length < MAX && (
              <label className={`w-16 h-16 rounded-full border-2 border-dashed border-blue-300 bg-blue-50 text-blue-600 flex flex-col items-center justify-center text-[10px] font-black uppercase cursor-pointer ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                <Plus size={16} /> {uploading ? 'Wait…' : 'Upload'}
                <input type="file" accept="image/*" multiple className="sr-only" data-testid="trust-photo-input" onChange={add} disabled={uploading} />
              </label>
            )}
          </div>
          <p className="text-[11px] text-slate-400 font-semibold">Square photos with the face in the middle look best. Press Save Changes after uploading.</p>
        </>
      )}
    </div>
  );
};

export default TrustPhotos;
