// Store settings. The publishable key is safe to be public.
// NEVER put the "secret" / "service_role" key in this file.
window.CONFIG = {
  SUPABASE_URL: "https://wufgurfgboaspvnffroj.supabase.co",
  SUPABASE_KEY: "sb_publishable_kA8lHzbMnfb0bAIPKg_t0w_UlcFVf_m",
  WHATSAPP: "201012030695", // country code + number, no "+" or spaces
  CURRENCY: "EGP",
  DELIVERY_FEE: 0,                      // EGP, flat fee added to every order
  INSTAPAY_ADDRESS: "ayman.mohamed7392@instapay", // your InstaPay address (IPA) or phone
  INSTAPAY_LINK: "https://ipn.eg/S/ayman.mohamed7392/instapay/1hWCx4", // your InstaPay payment link ("" to hide the button)
  COD_PAYMENTS: false,                 // cash on delivery: shows "Coming soon" until true
  CARD_PAYMENTS: false                // turn on only after the card gateway is set up
};
