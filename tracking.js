/* Veltpact tracking loader. Config lives in /tracking-config.js (src/assets/tracking-config.js).
 * - Loads GA4, Meta Pixel and Microsoft Clarity ONLY when their ID is no longer a placeholder.
 * - Passes UTM parameters through to every Calendly link / popup.
 * - Counts a Calendly booking as a conversion: gtag('event','Book appointment') + gtag('event','ads_conversion_Book_appointment_1') + gtag('event','generate_lead') + fbq('track','Schedule').
 *   Triggered by (a) the calendly.event_scheduled postMessage from an inline/popup embed, or
 *   (b) landing on /thank-you ONLY when the URL carries Calendly invitee parameters (invitee_uuid, or
 *       invitee_email / event_type_uuid), i.e. a real Calendly redirect after booking. A plain /thank-you
 *       visit (direct load, refresh, bookmark, bot) fires nothing. De-duplicated per visitor session.
 * Public API: window.vpTrackLead(source)  (safe to call from any page script; fires once per booking)
 */
(function () {
  'use strict';
  var C = window.VELTPACT_TRACKING || {};
  var log = function () { if (C.debug && window.console) console.log.apply(console, ['[vp-tracking]'].concat([].slice.call(arguments))); };

  var GA = /^G-[A-Z0-9]{6,14}$/.test(C.ga4MeasurementId || '') && !/^G-X+$/i.test(C.ga4MeasurementId) ? C.ga4MeasurementId : '';
  var PXr = C.metaPixelId || C.pixelId || '';
  var PX = /^[0-9]{8,20}$/.test(PXr) ? PXr : '';
  var CLr = C.clarityProjectId || C.clarityId || '';
  var CL = /^[a-z0-9]{8,12}$/.test(CLr) && !/^x+$/i.test(CLr) ? CLr : '';
  var CAL = C.calendlyUrl || 'https://calendly.com/veltpact/30min';
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var STORE_KEY = 'vp_utm', FIRED_KEY = 'vp_lead_fired', TTL = 7 * 24 * 3600 * 1000;
  log('ids active', { ga4: !!GA, meta: !!PX, clarity: !!CL });

  /* ---------- tiny safe storage ---------- */
  function sget(store, k) { try { return window[store].getItem(k); } catch (e) { return null; } }
  function sset(store, k, v) { try { window[store].setItem(k, v); } catch (e) {} }

  /* ---------- GA4 ---------- */
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') window.gtag = function () { window.dataLayer.push(arguments); };
  if (GA) {
    var g = document.createElement('script');
    g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA);
    document.head.appendChild(g);
    window.gtag('js', new Date());
    window.gtag('config', GA);
  }

  /* ---------- Meta Pixel ---------- */
  if (PX && !window.fbq) {
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', PX);
    window.fbq('track', 'PageView');
  }

  /* ---------- Microsoft Clarity ---------- */
  if (CL && !window.clarity) {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', CL);
  }

  /* ---------- UTM capture (kept 7 days in this browser; newest campaign wins) ---------- */
  function readUtms() {
    var out = {}, qs;
    try { qs = new URLSearchParams(window.location.search); } catch (e) { return out; }
    UTM_KEYS.forEach(function (k) { var v = qs.get(k); if (v) out[k] = String(v).toLowerCase().slice(0, 100); });
    return out;
  }
  function storedUtms() {
    try {
      var o = JSON.parse(sget('localStorage', STORE_KEY) || 'null');
      if (o && o.t && Date.now() - o.t < TTL && o.u) return o.u;
    } catch (e) {}
    return {};
  }
  var landing = readUtms();
  if (landing.utm_source || landing.utm_medium || landing.utm_campaign) sset('localStorage', STORE_KEY, JSON.stringify({ t: Date.now(), u: landing }));

  function pageSlug() {
    var p = window.location.pathname.replace(/\.html$/, '').replace(/^\/+|\/+$/g, '');
    return (p || 'home').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  }
  // UTMs to hand to Calendly: this page's, else the stored campaign, else a site default so on-site bookings are labelled.
  function calendlyParams(extra) {
    var u = readUtms();
    if (!u.utm_source && !u.utm_medium && !u.utm_campaign) u = storedUtms();
    if (!u.utm_source && !u.utm_medium && !u.utm_campaign) u = { utm_source: 'veltpact', utm_medium: 'website', utm_campaign: 'site_cta' };
    if (!u.utm_content) u.utm_content = pageSlug();
    var p = {}; Object.keys(u).forEach(function (k) { p[k] = u[k]; });
    if (extra) Object.keys(extra).forEach(function (k) { p[k] = extra[k]; });
    return p;
  }
  function isCalendlyHref(h) { return typeof h === 'string' && /^https?:\/\/(www\.)?calendly\.com\//i.test(h); }
  function withParams(href, extra) {
    try {
      var url = new URL(href, window.location.href), p = calendlyParams(extra);
      Object.keys(p).forEach(function (k) { if (!url.searchParams.get(k)) url.searchParams.set(k, p[k]); });
      return url.toString();
    } catch (e) { return href; }
  }
  function decorateLinks() {
    var as = document.querySelectorAll('a[href*="calendly.com"]');
    for (var i = 0; i < as.length; i++) if (isCalendlyHref(as[i].getAttribute('href'))) as[i].setAttribute('href', withParams(as[i].getAttribute('href')));
  }

  /* ---------- conversion ---------- */
  function trackLead(source) {
    var last = parseInt(sget('sessionStorage', FIRED_KEY) || '0', 10);
    if (last && Date.now() - last < 30 * 60 * 1000) { log('lead already counted, skipped', source); return false; }
    sset('sessionStorage', FIRED_KEY, String(Date.now()));
    var params = { lead_source: 'calendly', method: source || 'calendly_embed', page_path: window.location.pathname };
    try { window.gtag('event', 'generate_lead', params); } catch (e) {}
    // Event imported by Google Ads conversion "Book appointment" (via the linked GA4 property).
    try { window.gtag('event', 'Book appointment', { lead_source: 'calendly', method: source || 'calendly_embed', page_path: window.location.pathname, page_location: window.location.href }); } catch (e) {}
    // Exact GA4 event name imported by Google Ads conversion 7943346849 "Book appointment" (no GA4 create-event rule).
    try { window.gtag('event', 'ads_conversion_Book_appointment_1', { lead_source: 'calendly', method: source || 'calendly_embed', page_path: window.location.pathname }); } catch (e) {}
    try { if (typeof window.fbq === 'function') window.fbq('track', 'Schedule'); } catch (e) {}
    try { if (typeof window.clarity === 'function') window.clarity('event', 'calendly_booked'); } catch (e) {}
    log('LEAD counted via', source);
    return true;
  }
  window.vpTrackLead = trackLead;

  // Calendly inline/popup embed -> parent page (Calendly posts these from https://calendly.com)
  var slotFired = false;
  window.addEventListener('message', function (e) {
    if (e.origin !== 'https://calendly.com' || !e.data || typeof e.data.event !== 'string') return;
    if (e.data.event === 'calendly.event_scheduled') {
      // Inline embed (/tax-season) and popup (all other pages) both end up here. trackLead() de-duplicates per session.
      trackLead(document.getElementById('cal-embed') ? 'tax_season_embed' : 'calendly_popup');
    } else if (e.data.event === 'calendly.date_and_time_selected' && !slotFired) {
      // Softer signal, deliberately a DIFFERENT event name so it never inflates the "Book appointment" conversion.
      slotFired = true;
      try { window.gtag('event', 'calendly_time_selected', { page_path: window.location.pathname }); } catch (err) {}
    }
  });

  /* ---------- Calendly popup on click (progressive: falls back to the normal link) ---------- */
  var widgetRequested = false;
  function loadWidget() {
    if (widgetRequested || window.Calendly || !C.calendlyPopup) return;
    if (document.querySelector('script[src*="assets.calendly.com/assets/external/widget.js"]')) { widgetRequested = true; return; }
    widgetRequested = true;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://assets.calendly.com/assets/external/widget.css'; document.head.appendChild(l);
    var s = document.createElement('script'); s.async = true; s.src = 'https://assets.calendly.com/assets/external/widget.js'; document.head.appendChild(s);
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href*="calendly.com"]') : null;
    if (!a || !isCalendlyHref(a.getAttribute('href'))) return;
    var href = withParams(a.getAttribute('href'), { hide_gdpr_banner: '1', primary_color: 'c99e22', text_color: '0e1524' });
    try { window.gtag('event', 'calendly_click', { page_path: window.location.pathname }); } catch (e) {}
    if (!C.calendlyPopup || ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) { a.setAttribute('href', withParams(a.getAttribute('href'))); return; }
    if (window.Calendly && typeof window.Calendly.initPopupWidget === 'function') {
      ev.preventDefault();
      try { window.Calendly.initPopupWidget({ url: href }); } catch (err) { window.open(href, '_blank', 'noopener'); }
    } else { a.setAttribute('href', withParams(a.getAttribute('href'))); loadWidget(); } // not ready: let the normal link open
  }, false);

  // Calendly appends invitee_uuid / invitee_email / event_type_uuid (and names) when it redirects after a booking.
  function calendlyRedirect() {
    try {
      var q = new URLSearchParams(window.location.search);
      return ['invitee_uuid', 'invitee_email', 'event_type_uuid'].some(function (k) { return !!q.get(k); });
    } catch (e) { return false; }
  }

  function ready() {
    decorateLinks();
    if (/^\/thank-you(\.html)?\/?$/.test(window.location.pathname) && calendlyRedirect()) trackLead('thank_you_redirect');
    if (C.calendlyPopup) (window.requestIdleCallback || function (f) { return setTimeout(f, 1500); })(loadWidget);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
