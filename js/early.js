// Chargé avant tout le reste : si une session existe déjà dans ce navigateur, on affiche un écran de chargement
// au lieu de la page d'accueil publique, le temps que l'appli démarre (sinon « Commencer » clignote 1 à 2 s).
(function () {
  try {
    // Retour d'un lien e-mail ou de Google : on le note avant que Supabase ne nettoie l'adresse.
    var h = location.hash + location.search;
    if (/access_token|error_description|[?&]code=/.test(h)) sessionStorage.setItem("dn-authret", h.slice(0, 400));
    var has = /access_token|[?&]code=/.test(h);
    if (/[?&]demo=1/.test(location.search)) { has = !!(JSON.parse(localStorage.getItem("dn-demo-v1") || "{}") || {}).session; }
    else for (var i = 0; i < localStorage.length; i++) { if (/^sb-.*-auth-token$/.test(localStorage.key(i) || "")) { has = true; break; } }
    if (has) {
      document.documentElement.classList.add("booting");
      setTimeout(function () { document.documentElement.classList.remove("booting"); }, 10000);   // filet de sécurité
    }
  } catch (e) {}
})();
