/**
 * Doubling Time Calculator — drop-in embed loader.
 *
 * Usage (host page):
 *   <div data-doubling-calculator-embed
 *        data-rate="7"
 *        data-emphasize="rule72"
 *        data-theme="auto"
 *        data-height="520"></div>
 *   <script async src="https://doublingtimecalculator.net/embed.js"></script>
 *
 * Sequence mode (doubling a number N times):
 *   <div data-doubling-calculator-embed
 *        data-mode="sequence"
 *        data-direction="forward"
 *        data-start="200"
 *        data-times="5"
 *        data-per="5"
 *        data-unit="hours"></div>
 *
 * Zero dependencies. Creates one iframe per placeholder, sizes it to the
 * container width, and forwards the data-* config as query params. The
 * iframe loads /embed/widget/ which carries an attribution backlink.
 */
(function () {
  'use strict';

  var BASE = 'https://doublingtimecalculator.net';
  var WIDGET = BASE + '/embed/widget/';

  // Attributes forwarded verbatim as query params when present on the host.
  var FORWARDED = [
    'rate',
    'emphasize',
    'mode',
    'direction',
    'start',
    'times',
    'target',
    'per',
    'unit',
    'brand'
  ];

  function build() {
    var hosts = document.querySelectorAll('[data-doubling-calculator-embed]');
    for (var i = 0; i < hosts.length; i += 1) {
      var host = hosts[i];
      if (host.getAttribute('data-embed-ready') === 'true') continue;
      host.setAttribute('data-embed-ready', 'true');

      var rate = host.getAttribute('data-rate') || '8';
      var emphasize = host.getAttribute('data-emphasize') || 'exact';
      var theme = host.getAttribute('data-theme') || 'auto';
      var height = host.getAttribute('data-height') || '520';

      var query = '?rate=' + encodeURIComponent(rate) +
        '&emphasize=' + encodeURIComponent(emphasize) +
        '&theme=' + encodeURIComponent(theme);

      for (var f = 0; f < FORWARDED.length; f += 1) {
        var key = FORWARDED[f];
        if (key === 'rate' || key === 'emphasize' || key === 'brand') continue;
        var val = host.getAttribute('data-' + key);
        if (val !== null && val !== '') {
          query += '&' + key + '=' + encodeURIComponent(val);
        }
      }

      var brand = host.getAttribute('data-brand');
      if (brand !== null) query += '&brand=' + encodeURIComponent(brand);

      var iframe = document.createElement('iframe');
      iframe.src = WIDGET + query;
      iframe.title = 'Doubling time calculator';
      iframe.loading = 'lazy';
      iframe.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
      iframe.style.cssText =
        'width:100%;height:' + height + 'px;border:0;border-radius:16px;' +
        'display:block;background:transparent;';

      host.appendChild(iframe);
    }
  }

  // Resize observer lets the widget grow if a future version needs it.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }
})();
