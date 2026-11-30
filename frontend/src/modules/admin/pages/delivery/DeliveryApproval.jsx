import { useNavigate } from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import { deliveryApi } from '../../services/api';
import { extractList, mapDeliveryApplication } from '../../utils/mappers';
import { 
  UserCheck, ShieldCheck, FileText, CheckCircle2, 
  XCircle, Clock, Search, Filter, Mail, Phone,
  MapPin, AlertCircle, Trash2, Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const DeliveryOnboarding = () => {
  const navigate = useNavigate();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openDocs, setOpenDocs] = useState(null); // application object whose documents are shown
  const [showPolicyGuide, setShowPolicyGuide] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error: apiError } = await deliveryApi.getAll({ status: 'pending' });
      if (cancelled) return;
      if (apiError) {
        setError(apiError);
        setApplications([]);
      } else {
        setError(null);
        setApplications(extractList(data).map(mapDeliveryApplication));
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const handleApprove = async (id) => {
    const { error: apiError } = await deliveryApi.approve(id);
    if (!apiError) setApplications((prev) => prev.filter((a) => a.id !== id));
  };

  const handleReject = async (id) => {
    const { error: apiError } = await deliveryApi.reject(id);
    if (!apiError) setApplications((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="space-y-6 pb-10 animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-end">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl break-words font-semibold text-slate-900 tracking-tight font-montserrat uppercase">Fleet Onboarding</h1>
          <p className="text-slate-500 font-medium mt-1 font-raleway">Review and approve new delivery agent applications for platform logistics.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setShowPolicyGuide(true)}
            className="flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-50 transition-all shadow-sm"
          >
            <ShieldCheck size={16} />
            Policy Guide
          </button>
        </div>
      </div>

      {/* Verification Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          // From the loaded applications (these used to be fixed demo numbers).
          { label: 'Pending Review', value: String(applications.length), icon: Clock, color: 'text-amber-500', bg: 'bg-amber-50' },
          { label: 'Documents Complete', value: String(applications.filter((a) => a.aadhaar && a.drivingLicense && a.vehicleRegistration).length), icon: ShieldCheck, color: 'text-blue-500', bg: 'bg-blue-50' },
          { label: 'Documents Missing', value: String(applications.filter((a) => !(a.aadhaar && a.drivingLicense && a.vehicleRegistration)).length), icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-50' },
        ].map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-5">
            <div className={`w-14 h-14 ${stat.bg} ${stat.color} rounded-2xl flex items-center justify-center shadow-inner`}>
              <stat.icon size={28} />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-2">{stat.label}</p>
              <p className="text-2xl sm:text-3xl font-black text-slate-900 font-roboto leading-none">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Applications List */}
      <div className="space-y-4">
        <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest font-montserrat px-1">Recent Applications</h3>
        
        <AnimatePresence>
          {applications.map((app, i) => (
            <motion.div
              key={app.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white border border-slate-100 rounded-3xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row items-start md:items-center gap-6 md:gap-8 group"
            >
              {/* Agent Profile */}
              <div className="flex items-center gap-4 sm:gap-5 flex-1 min-w-0 w-full">
                <div className="w-14 h-14 sm:w-16 sm:h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-2xl font-black text-slate-400 border border-slate-100 shadow-inner group-hover:bg-blue-50 group-hover:text-blue-500 transition-colors shrink-0">
                  {app.name.charAt(0)}
                </div>
                <div className="min-w-0">
                  <h4 className="text-base sm:text-lg font-black text-slate-900 font-montserrat break-words">{app.name}</h4>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1 break-all">ID: {app.id} • Applied {app.date}</p>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-3">
                    <span className="px-3 py-1 bg-slate-50 text-slate-600 rounded-lg text-[9px] font-black uppercase tracking-widest border border-slate-100">{app.vehicle}</span>
                    <span className="px-3 py-1 bg-slate-50 text-slate-600 rounded-lg text-[9px] font-black uppercase tracking-widest border border-slate-100">{app.license}</span>
                  </div>
                </div>
              </div>

              {/* Status & Zone */}
              <div className="flex flex-col items-center md:items-start gap-2 flex-1">
                 <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-600 uppercase tracking-tighter bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100">
                    <MapPin size={12} className="text-blue-500" />
                    Preferred Zone: <span className="text-slate-900 ml-1">{app.zone}</span>
                 </div>
                 <div className="flex items-center gap-2 mt-1">
                    <div className={`w-2 h-2 rounded-full ${app.status === 'Pending' ? 'bg-amber-500' : 'bg-blue-500'}`} />
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{app.status}</span>
                 </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full md:w-auto">
                 <button
                   type="button"
                   onClick={() => setOpenDocs(app)}
                   className="flex items-center gap-2 px-5 py-3 bg-slate-50 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-100 transition-all"
                 >
                    <Eye size={16} />
                    View Docs
                 </button>
                 <button
                   onClick={() => handleReject(app.id)}
                   className="flex items-center gap-2 px-5 py-3 bg-red-50 text-red-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all shadow-sm"
                 >
                    <XCircle size={16} />
                    Reject
                 </button>
                 <button
                   onClick={() => handleApprove(app.id)}
                   className="flex items-center gap-2 px-5 py-3 bg-green-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-lg shadow-green-100"
                 >
                    <CheckCircle2 size={16} />
                    Approve
                 </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        <div className="bg-slate-50 rounded-3xl p-8 border-2 border-dashed border-slate-200 flex flex-col items-center text-center">
           <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-slate-300 shadow-sm border border-slate-100 mb-4">
              <AlertCircle size={24} />
           </div>
           <p className="text-xs font-black text-slate-400 uppercase tracking-widest">No more pending applications</p>
           <p className="text-[10px] text-slate-400 font-medium mt-1">Check back later for new delivery fleet candidates.</p>
        </div>
      </div>

      {/* View Documents Modal */}
      {openDocs && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setOpenDocs(null)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 font-montserrat uppercase">KYC Documents</h3>
                <p className="text-xs text-slate-500 mt-0.5">{openDocs.name} • {openDocs.vehicle}</p>
                <p className="text-[11px] text-slate-600 mt-1 font-semibold">Phone: {openDocs.phone || '—'} • Zone: {openDocs.zone || '—'}</p>
                {openDocs.address && <p className="text-[11px] text-slate-500 mt-0.5">Address: {openDocs.address}</p>}
              </div>
              <button type="button" onClick={() => setOpenDocs(null)} className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900">
                <XCircle size={18} />
              </button>
            </div>
            <div className="space-y-3">
              {[
                { label: 'Aadhaar Card', value: openDocs.aadhaar },
                { label: 'Driving License', value: openDocs.drivingLicense || openDocs.license },
                { label: 'Vehicle Registration (RC)', value: openDocs.vehicleRegistration },
              ].map((doc) => (
                <div key={doc.label} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{doc.label}</p>
                    <p className="text-xs font-bold text-slate-800 mt-1">{doc.value ? 'Submitted & Available' : 'Not Uploaded'}</p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${doc.value ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'}`}>
                    {doc.value ? 'Verified' : 'Missing'}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={async () => { await handleReject(openDocs.id); setOpenDocs(null); }}
                className="flex-1 py-3 bg-red-50 text-red-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-red-100"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={async () => { await handleApprove(openDocs.id); setOpenDocs(null); }}
                className="flex-1 py-3 bg-green-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-green-700"
              >
                Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Policy Guide Modal */}
      {showPolicyGuide && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowPolicyGuide(false)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-lg font-black text-slate-900 font-montserrat uppercase">Fleet Onboarding Policy</h3>
              <button type="button" onClick={() => setShowPolicyGuide(false)} className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900">
                <XCircle size={18} />
              </button>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-600 font-medium leading-relaxed list-disc pl-4">
              <li>Verify valid Aadhaar ID and active Driving License before approval.</li>
              <li>Confirm Vehicle RC matches the declared vehicle type and zone.</li>
              <li>Reject incomplete applications with missing mandatory KYC documents.</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowPolicyGuide(false)}
              className="w-full py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeliveryOnboarding;
