// Mode démo si ?demo=1, ou si Supabase n'est pas encore configuré ; sinon, la vraie base.
(function () {
  var demo = /[?&]demo=1/.test(location.search) || !(window.DN_CONFIG && window.DN_CONFIG.supabaseUrl);
  var src = demo ? ["/js/api-demo.js"] : ["/vendor/supabase.js", "/js/api.js"];
  src.concat(["/js/app.js"]).forEach(function (s) { var e = document.createElement("script"); e.src = s; e.async = false; document.body.appendChild(e); });
})();
