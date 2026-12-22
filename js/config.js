// Drama notes · réglages à remplir (étape 2 du guide).
// Ces deux valeurs sont PUBLIQUES par nature : la sécurité vient des règles de schema.sql.
// Ne mets JAMAIS ici la clé « service_role » de Supabase ni la clé TMDB.
window.DN_CONFIG = {
  supabaseUrl: "https://kfvxohbmgkkjvkqzuhog.supabase.co",       // ex. : "https://abcdefghijkl.supabase.co"
  supabaseAnonKey: "sb_publishable_JRGzzIxmBZvoI0i7RC0Ucw_5n2En36y",   // la clé « anon » / « publishable » (Project Settings › API)
  // Relier son compte (facultatif) : à passer à true une fois le service réglé dans Supabase (voir README, « Relier son compte »).
  auth: { email: false, google: false },
};
