/**
 * WhatsApp number used for customer support chats (wa.me link): digits only, country code first,
 * e.g. "919876500000". Admin may type it any way ("+91 98765-00000", "09876500000", "9876500000").
 *
 * Returns '' for an empty value (clears the setting), the digits for a valid number, or null when
 * the value cannot be a phone number.
 */
const normalizeWhatsappNumber = (raw) => {
  if (raw === undefined || raw === null) return '';
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const text = String(raw).trim();
  if (!text) return '';
  // Only digits plus the usual separators are allowed; letters etc. mean it is not a number.
  if (!/^\+?[\d\s\-().]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, '');
  if (digits.length === 10) digits = `91${digits}`; // a bare Indian mobile number
  else if (digits.length === 11 && digits.startsWith('0')) digits = `91${digits.slice(1)}`;
  // International numbers are at most 15 digits (E.164); shorter than 11 cannot include a country code.
  if (digits.length < 11 || digits.length > 15) return null;
  return digits;
};

module.exports = { normalizeWhatsappNumber };
