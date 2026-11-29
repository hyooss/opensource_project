if (new URLSearchParams(location.search).get('mode') !== 'extension') {
  document.body.setAttribute('data-standalone', '');
  const script = document.createElement('script');
  script.src = '/extension/app.js';
  document.body.append(script);
}
