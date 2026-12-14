import useVendorStore from '../../../store/useVendorStore';

// Each tab (Mithilakart, Quick Shop, Mithilak, Fresh & Groceries) has its own home page.
export const FLOW_HOME = { mithilakart: '/home', quickshop: '/quick-shop', mithilak: '/mithilak', freshgrocery: '/fresh-grocery' };

export const flowHomePath = (flow) => FLOW_HOME[flow] || '/home';

/** Home page of the tab the shopper is in (what "back" / "start shopping" must return to). */
export const useFlowHome = () => flowHomePath(useVendorStore((s) => s.activeFlow));
