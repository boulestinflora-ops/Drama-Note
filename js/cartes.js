// Drama notes · cartes illustrées (reprises de la version d'Audrey) : un dégradé, un symbole dessiné, « 드라마 » et le titre.
// Les 52 dramas de la première liste ont leur symbole et leurs couleurs ; les autres en reçoivent un selon leur titre.
"use strict";
(function () {
const MO={
parachute:'<path d="M15 45Q50 5 85 45Z"/><path d="M15 45L50 80L85 45M38 45L50 80L62 45"/><rect x="43" y="79" width="14" height="11" rx="2"/>',
crown:'<path d="M18 70L22 35L38 52L50 28L62 52L78 35L82 70Z"/><path d="M18 81H82"/><circle cx="50" cy="24" r="3" fill="currentColor"/><circle cx="21" cy="31" r="3" fill="currentColor"/><circle cx="79" cy="31" r="3" fill="currentColor"/>',
bolt:'<path d="M56 10L28 55H48L42 90L72 42H52Z"/>',
flower:'<g>'+[0,72,144,216,288].map(a=>`<ellipse cx="50" cy="28" rx="10" ry="15" transform="rotate(${a} 50 44)"/>`).join("")+'</g><circle cx="50" cy="44" r="7" fill="currentColor"/><path d="M50 62V94M50 82Q64 70 72 78Q62 88 50 82"/>',
book:'<path d="M50 28Q35 20 15 24V76Q35 72 50 80Q65 72 85 76V24Q65 20 50 28Z"/><path d="M50 28V80M24 36Q34 34 42 38M24 48Q34 46 42 50M58 38Q66 34 76 36M58 50Q66 46 76 48"/>',
dumbbell:'<rect x="8" y="38" width="10" height="24" rx="3"/><rect x="20" y="30" width="11" height="40" rx="3"/><rect x="69" y="30" width="11" height="40" rx="3"/><rect x="82" y="38" width="10" height="24" rx="3"/><path d="M31 50H69"/>',
sparkle:'<path d="M46 12Q50 46 84 50Q50 54 46 88Q42 54 8 50Q42 46 46 12Z"/><path d="M80 12Q81 22 90 23Q81 24 80 34Q79 24 70 23Q79 22 80 12Z"/>',
fan:'<path d="M50 86L12 42Q50 2 88 42Z"/><path d="M50 86L27 24M50 86L50 14M50 86L73 24M24 52Q50 34 76 52"/>',
go:'<circle cx="38" cy="46" r="18" fill="currentColor"/><circle cx="62" cy="60" r="18"/><path d="M10 20H90M10 86H90" stroke-dasharray="2 8"/>',
melon:'<path d="M10 38A40 40 0 0 0 90 38Z"/><path d="M20 38A30 30 0 0 0 80 38"/><g fill="currentColor" stroke="none"><ellipse cx="38" cy="50" rx="2.5" ry="4"/><ellipse cx="50" cy="56" rx="2.5" ry="4"/><ellipse cx="62" cy="50" rx="2.5" ry="4"/><ellipse cx="44" cy="44" rx="2.5" ry="4"/><ellipse cx="56" cy="44" rx="2.5" ry="4"/></g>',
sunmoon:'<circle cx="50" cy="50" r="26"/><path d="M50 24A26 26 0 0 0 50 76Z" fill="currentColor"/><path d="M50 10V16M50 84V90M84 50H90M74 26L78 22M74 74L78 78"/>',
storm:'<path d="M26 58H74A14 14 0 0 0 70 31A20 20 0 0 0 33 34A12 12 0 0 0 26 58Z"/><path d="M52 62L42 78H54L46 94"/><path d="M30 70L26 80M70 68L66 78"/>',
wing:'<path d="M14 78Q18 32 70 18Q86 15 90 22Q72 28 62 38Q80 36 84 42Q66 46 57 53Q72 54 74 60Q55 63 44 72Q54 74 52 78Z"/>',
fire:'<path d="M50 10Q72 36 66 54Q78 48 74 36Q92 60 80 78Q68 92 50 92Q30 92 22 76Q14 58 30 42Q30 56 38 58Q30 34 50 10Z"/><path d="M50 60Q62 72 56 84Q50 90 44 84Q40 74 50 60Z" fill="currentColor"/>',
house:'<path d="M14 50L50 18L86 50"/><path d="M24 42V86H76V42"/><rect x="43" y="62" width="14" height="24"/><rect x="31" y="50" width="10" height="10"/>',
bubbles:'<path d="M12 18H58V50H32L22 60V50H12Z"/><path d="M42 44H88V76H80V88L68 76H42Z"/><circle cx="56" cy="60" r="2.5" fill="currentColor"/><circle cx="65" cy="60" r="2.5" fill="currentColor"/><circle cx="74" cy="60" r="2.5" fill="currentColor"/>',
tower:'<rect x="28" y="12" width="44" height="78" rx="2"/><g fill="currentColor" stroke="none">'+[0,1,2,3,4,5].map(r=>[0,1,2].map(c=>`<rect x="${35+c*11}" y="${20+r*11}" width="7" height="6"/>`).join("")).join("")+'</g><path d="M18 90H82"/>',
pencil:'<path d="M20 80L27 60L68 19L81 32L40 73Z"/><path d="M61 26L74 39"/><path d="M20 80L27 60L40 73Z" fill="currentColor"/>',
clock:'<circle cx="50" cy="52" r="34"/><path d="M50 30V52L65 60"/><path d="M30 14L20 22M70 14L80 22"/>',
panel:'<rect x="12" y="16" width="76" height="68" rx="3"/><path d="M50 16V84M12 50H50"/><path d="M60 30L78 30M60 40L74 40"/>',
mask:'<path d="M12 36Q50 24 88 36Q88 64 68 70Q56 74 50 62Q44 74 32 70Q12 64 12 36Z"/><ellipse cx="34" cy="46" rx="8" ry="5" fill="currentColor"/><ellipse cx="66" cy="46" rx="8" ry="5" fill="currentColor"/>',
theater:'<circle cx="38" cy="42" r="22"/><circle cx="64" cy="60" r="22"/><path d="M28 48Q38 56 48 48M54 70Q64 62 74 70"/><circle cx="31" cy="38" r="2.5" fill="currentColor"/><circle cx="44" cy="38" r="2.5" fill="currentColor"/><circle cx="58" cy="56" r="2.5" fill="currentColor"/><circle cx="71" cy="56" r="2.5" fill="currentColor"/>',
headset:'<path d="M22 60V50A28 28 0 0 1 78 50V60"/><rect x="14" y="56" width="14" height="22" rx="5"/><rect x="72" y="56" width="14" height="22" rx="5"/><path d="M78 74Q76 88 58 88"/><path d="M6 44Q2 56 6 68M94 44Q98 56 94 68"/>',
case:'<rect x="12" y="34" width="76" height="48" rx="6"/><path d="M38 34V24H62V34M12 54H88"/><rect x="44" y="50" width="12" height="9" rx="2" fill="currentColor"/>',
glasses:'<circle cx="31" cy="54" r="16"/><circle cx="69" cy="54" r="16"/><path d="M47 52Q50 47 53 52M15 50L8 40M85 50L92 40"/>',
mirror:'<ellipse cx="50" cy="40" rx="24" ry="30"/><path d="M50 70V88M34 90H66M40 26Q44 20 52 20"/>',
apple:'<path d="M50 32Q30 18 20 38Q12 62 30 82Q40 92 50 84Q60 92 70 82Q88 62 80 38Q70 18 50 32Z"/><path d="M50 32Q51 20 58 12"/><path d="M53 24Q64 14 72 21Q62 31 53 24Z" fill="currentColor"/>',
shield:'<path d="M50 10L82 22V48Q82 76 50 90Q18 76 18 48V22Z"/><path d="M50 26V74M32 44H68"/>',
glass:'<path d="M30 24H70L63 86H37Z"/><path d="M33 44H67"/><path d="M68 18L80 8"/>',
box:'<path d="M14 36L50 22L86 36V74L50 88L14 74Z"/><path d="M14 36L50 50L86 36M50 50V88M32 29L68 43"/>',
sun:'<circle cx="50" cy="50" r="17"/>'+[0,45,90,135,180,225,270,315].map(a=>`<path d="M50 20V10" transform="rotate(${a} 50 50)"/>`).join(""),
target:'<circle cx="46" cy="54" r="34"/><circle cx="46" cy="54" r="21"/><circle cx="46" cy="54" r="8" fill="currentColor"/><path d="M46 54L86 14M76 14H86V24"/>',
marbles:'<circle cx="32" cy="62" r="17"/><circle cx="68" cy="62" r="17"/><circle cx="50" cy="31" r="17"/><path d="M24 58Q32 52 38 60M60 58Q68 66 74 60M44 28Q50 22 56 30"/>',
camera:'<rect x="12" y="32" width="76" height="50" rx="7"/><circle cx="50" cy="57" r="15"/><path d="M34 32L40 22H60L66 32"/><circle cx="76" cy="42" r="3" fill="currentColor"/>',
star:'<path d="M50 10L61 38L90 40L67 58L75 88L50 71L25 88L33 58L10 40L39 38Z"/>',
umbrella:'<path d="M10 50Q50 0 90 50Q80 42 70 50Q60 42 50 50Q40 42 30 50Q20 42 10 50Z"/><path d="M50 50V82Q50 92 40 88"/><path d="M50 8V4"/>',
key:'<circle cx="30" cy="50" r="16"/><circle cx="30" cy="50" r="5" fill="currentColor"/><path d="M46 50H88M74 50V64M84 50V60"/>',
rings:'<circle cx="38" cy="60" r="20"/><circle cx="62" cy="60" r="20"/><path d="M30 36L34 28H44L48 36L39 44Z" fill="currentColor"/>',
phone:'<rect x="31" y="10" width="38" height="80" rx="8"/><path d="M44 80H56M42 18H58"/><path d="M42 44L48 50L60 36"/>',
mic:'<rect x="39" y="12" width="22" height="40" rx="11"/><path d="M28 44Q28 68 50 68Q72 68 72 44M50 68V84M36 86H64"/>',
moon:'<path d="M60 12A38 38 0 1 0 88 62A30 30 0 1 1 60 12Z"/><circle cx="78" cy="22" r="2.5" fill="currentColor"/><circle cx="86" cy="38" r="2" fill="currentColor"/>',
glove:'<path d="M24 40Q24 18 48 18H62Q82 18 82 42V58Q82 74 64 76H40Q24 74 24 60Z"/><path d="M24 48Q40 48 44 38"/><rect x="36" y="76" width="36" height="14" rx="3"/>',
cat:'<path d="M22 86V42L30 18L44 34H56L70 18L78 42V86Z"/><circle cx="40" cy="52" r="4" fill="currentColor"/><circle cx="60" cy="52" r="4" fill="currentColor"/><path d="M47 62H53L50 66ZM8 60H32M8 70H32M68 60H92M68 70H92"/>',
diamond:'<path d="M28 20H72L88 40L50 86L12 40Z"/><path d="M12 40H88M38 20L32 40L50 86L68 40L62 20M50 20L32 40M50 20L68 40"/>',
pulse:'<path d="M6 54H28L36 32L48 78L58 40L64 54H94"/><path d="M50 30Q42 18 34 24"/>',
dice:'<rect x="16" y="16" width="68" height="68" rx="13"/><g fill="currentColor" stroke="none"><circle cx="34" cy="34" r="5"/><circle cx="66" cy="34" r="5"/><circle cx="50" cy="50" r="5"/><circle cx="34" cy="66" r="5"/><circle cx="66" cy="66" r="5"/></g>',
ghost:'<path d="M24 86V46A26 26 0 0 1 76 46V86L67 78L58 86L50 78L42 86L33 78Z"/><ellipse cx="41" cy="48" rx="4" ry="6" fill="currentColor"/><ellipse cx="59" cy="48" rx="4" ry="6" fill="currentColor"/><path d="M44 62Q50 66 56 62"/>',
plane:'<path d="M8 56L90 22L70 82L52 62Z"/><path d="M52 62L90 22M52 62L50 84L60 70"/>',
skull:'<path d="M24 54Q20 16 50 14Q80 16 76 54Q72 62 66 64V80H34V64Q28 62 24 54Z"/><circle cx="38" cy="46" r="7" fill="currentColor"/><circle cx="62" cy="46" r="7" fill="currentColor"/><path d="M44 80V70M56 80V70M50 56L46 62H54Z"/>',
bandaid:'<g transform="rotate(-35 50 50)"><rect x="10" y="36" width="80" height="28" rx="14"/><rect x="36" y="36" width="28" height="28"/><g fill="currentColor" stroke="none"><circle cx="44" cy="44" r="2"/><circle cx="56" cy="44" r="2"/><circle cx="44" cy="56" r="2"/><circle cx="56" cy="56" r="2"/></g></g>',
tag:'<rect x="30" y="26" width="40" height="60" rx="14"/><circle cx="50" cy="37" r="4"/><path d="M50 33Q40 8 22 18Q14 24 18 34M40 54H60M40 64H60M40 74H54"/>',
heart:'<path d="M50 84L18 52Q6 38 18 26Q32 14 50 32Q68 14 82 26Q94 38 82 52Z"/>',
clap:'<rect x="14" y="42" width="72" height="42" rx="4"/><path d="M14 42L18 22L86 32L84 42M30 24L26 42M48 27L44 42M66 30L62 42"/>'
};
const ART={"crashlandingonyou": ["parachute", ["#c2185b", "#1b3a1e"]], "mrqueen": ["crown", ["#6a1b9a", "#f4b400"]], "strongwomandobongsoon": ["bolt", ["#ff4f8b", "#ffb300"]], "flowerofevil": ["flower", ["#5c0a1d", "#c62828"]], "extraordinaryyou": ["book", ["#29b6f6", "#7e57c2"]], "weightliftingfairykimbokjoo": ["dumbbell", ["#00acc1", "#ff7043"]], "ohmyvenus": ["sparkle", ["#ec407a", "#ffca28"]], "thetaleofnokdu": ["fan", ["#2e7d32", "#a1887f"]], "theglory": ["go", ["#263238", "#b0bec5"]], "twinklingwatermelon": ["melon", ["#2e7d32", "#e53935"]], "missnightandday": ["sunmoon", ["#ff8f00", "#1a237e"]], "tempest": ["storm", ["#37474f", "#00838f"]], "black": ["wing", ["#000000", "#5c0a1d"]], "theuncannycounter": ["fire", ["#e65100", "#311b92"]], "sweethome": ["house", ["#1b1b1b", "#6d4c41"]], "madforeachother": ["bubbles", ["#ab47bc", "#26a69a"]], "happiness": ["tower", ["#455a64", "#d84315"]], "queavousservedeleon": ["pencil", ["#c62828", "#212121"]], "still17": ["clock", ["#f06292", "#80deea"]], "wtwoworlds": ["panel", ["#1565c0", "#ef5350"]], "myname": ["mask", ["#212121", "#b71c1c"]], "killmehealme": ["theater", ["#7b1fa2", "#26c6da"]], "healer": ["headset", ["#0d47a1", "#00e5ff"]], "businessproposal": ["case", ["#283593", "#ec407a"]], "weakheroclass": ["glasses", ["#424242", "#7cb342"]], "beautyinside": ["mirror", ["#ad1457", "#ffab91"]], "angrymom": ["apple", ["#d32f2f", "#ffcc80"]], "flowerknight": ["shield", ["#880e4f", "#4527a0"]], "itaewonclass": ["glass", ["#3e2723", "#ff6f00"]], "movetoheaven": ["box", ["#66bb6a", "#e0f2f1"]], "masterssun": ["sun", ["#f9a825", "#4a148c"]], "revengeofother": ["target", ["#b71c1c", "#263238"]], "squidgame": ["marbles", ["#00897b", "#e91e63"]], "uncontrollablyfond": ["camera", ["#5d4037", "#ff8a65"]], "shewaspretty": ["star", ["#f48fb1", "#7e57c2"]], "anothermissoh": ["umbrella", ["#0288d1", "#b39ddb"]], "strangersfromhell": ["key", ["#212121", "#e53935"]], "perfectmarriagerevenge": ["rings", ["#c2185b", "#ffd54f"]], "extracurricular": ["phone", ["#3949ab", "#00bfa5"]], "celebrity": ["mic", ["#e91e63", "#ffd740"]], "nighthascome": ["moon", ["#1a237e", "#000000"]], "bloodhounds": ["glove", ["#bf360c", "#212121"]], "becausethisismyfirstlife": ["cat", ["#8d6e63", "#ffe0b2"]], "bitchandrich": ["diamond", ["#000000", "#ffd600"]], "yongpal": ["pulse", ["#00695c", "#b2dfdb"]], "the8show": ["dice", ["#4a148c", "#ff1744"]], "ohmyghostess": ["ghost", ["#7e57c2", "#80cbc4"]], "vagabond": ["plane", ["#3e2723", "#ffb74d"]], "themiracle": ["sparkle", ["#1e88e5", "#fff176"]], "allofusaredead": ["skull", ["#33691e", "#b71c1c"]], "itsokaythatslove": ["bandaid", ["#ff8a80", "#26a69a"]], "descendentofthesun": ["tag", ["#827717", "#ffb300"]], "quecavousservedelecon": ["pencil", ["#c62828", "#212121"]]};
const GEN=["star","heart","clap","sparkle","moon","flower","mic","camera"];
const PAL=[["#d4224c","#8f1636"],["#2f7f6f","#1f4c44"],["#ec5577","#b31b3f"],["#4fa392","#2a5f55"],["#b31b3f","#5c1024"],["#3a8f7e","#2a5249"],["#f48aa2","#d4224c"]];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function hash(s){let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return Math.abs(h)}
const norm=t=>String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
function card(d,cls=""){
  const t=d?.title||"Drama",art=ART[norm(t)]||ART[norm(d?.original)];
  const [a,b]=art?.[1]||PAL[hash(t)%PAL.length],m=art?.[0]||GEN[hash(t+"m")%GEN.length];
  return `<span class="dcard ${cls}" style="--c1:${a};--c2:${b}"><svg class="mo" viewBox="0 0 100 100" aria-hidden="true">${MO[m]||MO.star}</svg><span class="pk">${globalThis.DN_CARD_TAG||"드라마"}</span><span class="pt">${esc(t)}</span><span class="ini" aria-hidden="true">${esc(t.trim().charAt(0))}</span></span>`;
}
// Pour une carte de drama : son symbole et ses couleurs.
function look(d){const t=d?.title||"Drama",art=ART[norm(t)]||ART[norm(d?.original)];return {m:art?.[0]||GEN[hash(t+"m")%GEN.length],c:art?.[1]||PAL[hash(t)%PAL.length]}}
// Carte « symbole seul » (badges, écrans vides) : un symbole, deux couleurs, un petit texte facultatif en bas.
function tile(m,c,label="",cls=""){return `<span class="dcard ${cls}" style="--c1:${c[0]};--c2:${c[1]}"><svg class="mo" viewBox="0 0 100 100" aria-hidden="true">${MO[m]||MO.star}</svg><span class="pk">${globalThis.DN_CARD_TAG||"드라마"}</span>${label?`<span class="pt">${esc(label)}</span>`:""}</span>`}
// Dos d'une carte à retourner.
function back(cls=""){return `<span class="dcard dback ${cls}" style="--c1:#d4224c;--c2:#8f1636"><svg class="mo" viewBox="0 0 100 100" aria-hidden="true">${MO.sparkle}</svg><span class="pk">${globalThis.DN_CARD_TAG||"드라마"}</span><span class="pt">?</span></span>`}
// Symbole seul en SVG autonome (blanc), pour le dessiner dans une image (bilan).
function motifSvg(m){return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" color="#fff">${(MO[m]||MO.star).replace(/currentColor/g,"#fff")}</svg>`}
window.DNCards={card,tile,back,look,motifSvg};
})();
