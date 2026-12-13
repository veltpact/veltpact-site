/* ============================================================================
 * VELTPACT TRACKING CONFIG  --  the ONLY place the tracking IDs live.
 * To go live: replace the three PLACEHOLDER values below with the real IDs, then redeploy.
 * While a value is still a placeholder, that tag is NOT loaded (no requests are sent to
 * Google / Meta / Microsoft), so this file is safe to ship as-is.
 *
 *   ga4MeasurementId : GA4 > Admin > Data streams > Web > "Measurement ID"      e.g. G-AB12CD34EF
 *   metaPixelId      : Meta Events Manager > Data sources > Pixel ID (digits)   e.g. 123456789012345
 *   clarityProjectId : Clarity > Settings > Setup > Project ID                  e.g. k3x9ab12cd
 * ========================================================================== */
window.VELTPACT_TRACKING = {
  ga4MeasurementId: 'G-XXXXXXXXXX',   // PLACEHOLDER - replace with real GA4 Measurement ID
  metaPixelId: 'XXXXXXXXXXXXXXX',     // PLACEHOLDER - replace with real Meta Pixel ID
  clarityProjectId: 'XXXXXXXXXX',     // PLACEHOLDER - replace with real Clarity Project ID

  // Calendly (not an ID, rarely changes)
  calendlyUrl: 'https://calendly.com/veltpact/30min',
  // true  = clicking a Calendly button opens the booking as a popup on the page, so the booking can be
  //         detected and counted as a conversion. Falls back to the normal link if the widget can't load.
  // false = Calendly links just open Calendly in a new tab (bookings then only count via the /thank-you redirect).
  calendlyPopup: true,
  // true = log what the tracker does to the browser console (for testing)
  debug: false
};
