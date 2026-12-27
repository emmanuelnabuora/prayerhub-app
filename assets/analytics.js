// Google Analytics for the home page only. Never add this to /join: its links carry private invite codes.
(function () {
  if (location.hostname !== 'prayerhub.io') return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  var id = 'G-J1NRNG8CYF';
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  // No advertising use anywhere.
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  // No analytics cookies in the UK, EEA or Switzerland.
  gtag('consent', 'default', { analytics_storage: 'denied', region: ['GB','CH','AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO'] });
  gtag('js', new Date());
  // Keep only campaign labels from the address.
  var keep = new URLSearchParams();
  new URLSearchParams(location.search).forEach(function (v, k) { if (/^utm_/.test(k)) keep.append(k, v); });
  var q = keep.toString();
  gtag('config', id, {
    page_location: location.origin + location.pathname + (q ? '?' + q : ''),
    allow_google_signals: false,
    allow_ad_personalization_signals: false
  });
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(s);
})();
