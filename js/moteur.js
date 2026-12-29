// Moteur. Deux mondes coexistent : ce qui est vrai (a.x, a.etat…) et ce que le PC a noté (a.tab).
const ETATS = { pc: 'Au PC', route: 'En déplacement', poste: 'En poste', inter: 'En intervention', libre: 'Disponible sur le terrain', pause: 'En pause', abs: 'Absent ou blessé' };
const accord = (t, sx) => sx !== 'f' ? t : t.replace(/(?<![\p{L}])(tombé|effondré|évanoui|assis|serré|être passé|plié(?= en deux)|devenu|frigorifié|secoué|blessé|étouffé|senti|touché|courbé|Mineur|Levé|Grand)(?![\p{L}])(?! ans )/gu, '$1e').replace(/s’est piqué et griffé/, 's’est piquée et griffée').replace(/s’est brûlé (?=avec)/, 's’est brûlée ').replace(/coupé en/, 'coupée en').replace(/tout pâle/, 'toute pâle').replace(/tout blanc/, 'toute blanche').replace(/(^|[^\p{L}])il(?![\p{L}]| y a)/gu, '$1elle').replace(/qu’il/g, 'qu’elle');
let S = null, UID = 1;
const heure = t => String(Math.floor(t / 3600) % 24).padStart(2, '0') + ':' + String(Math.floor(t / 60) % 60).padStart(2, '0');
const duree = s => { s = Math.max(0, Math.round(s)); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min'; };
const L = k => LIEUX[k], court = k => L(k)?.c || L(k)?.n || '';
const au = k => { const n = L(k).n; return /^Le /.test(n) ? 'au ' + n.slice(3) : /^Les /.test(n) ? 'aux ' + n.slice(4) : /^(La |L’)/.test(n) ? 'à ' + n : /^(PC|Bourg|Café|Monde|Fort|Village|Accès)/.test(n) ? 'au ' + n : /^(Infirmerie|Entrée)/.test(n) ? 'à l’' + n : /^Cité/.test(n) ? 'à la ' + n : 'à ' + n; };

// ---------- Trajets : un champ de distance par destination ----------
const Champ = {
  c: new Map(), i(x, y) { const G = window.GRILLE; return Math.max(0, Math.min(G.l - 1, Math.floor(x / G.pas))) + G.l * Math.max(0, Math.min(G.h - 1, Math.floor(y / G.pas))); },
  // zone de marche principale : évite les poches fermées entre les bâtiments
  zone() { if (this.z) return this.z; const G = window.GRILLE, n = G.l * G.h, Z = new Int32Array(n); let id = 0, mx = 0, best = 0; for (let s = 0; s < n; s++) { if (Z[s] || G.d[s] === '9') continue; id++; let q = [s], t = 0; Z[s] = id; while (q.length) { const k = q.pop(), x = k % G.l; t++; for (const m of [x && k - 1, x < G.l - 1 && k + 1, k >= G.l && k - G.l, k + G.l < n && k + G.l]) if (m !== false && m >= 0 && !Z[m] && G.d[m] !== '9') { Z[m] = id; q.push(m); } } if (t > mx) { mx = t; best = id; } } return this.z = { ok: k => Z[k] === best }; },
  libre(x, y) { const G = window.GRILLE, Z = this.zone(); let b = this.i(x, y); if (Z.ok(b)) return b; const cx = b % G.l, cy = Math.floor(b / G.l); for (let r = 1; r < 40; r++) { let m = -1, md = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const u = cx + i, v = cy + j; if (u < 0 || v < 0 || u >= G.l || v >= G.h) continue; const k = u + v * G.l; if (Z.ok(k) && i * i + j * j < md) { md = i * i + j * j; m = k; } } if (m >= 0) return m; } return b; },
  vers(x, y) {
    const G = window.GRILLE, o = this.libre(x, y); if (this.c.has(o)) return this.c.get(o); if (this.c.size > 90) this.c.delete(this.c.keys().next().value);
    const D = new Float64Array(G.l * G.h).fill(1e9), H = [[0, o]]; D[o] = 0; const C = { 1: 1, 2: 1.15, 5: 1.9 };
    const pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break;[H[i], H[c]] = [H[c], H[i]]; i = c; } } return r; };
    const push = e => { H.push(e); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break;[H[p], H[i]] = [H[i], H[p]]; i = p; } };
    while (H.length) { const [d, k] = pop(); if (d > D[k]) continue; const x = k % G.l, y = (k - x) / G.l; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { if (!i && !j) continue; const u = x + i, v = y + j; if (u < 0 || v < 0 || u >= G.l || v >= G.h) continue; const n = u + v * G.l, c = C[G.d[n]]; if (!c) continue; if (i && j && (G.d[x + v * G.l] === '9' || G.d[u + y * G.l] === '9')) continue; const q = d + c * (i && j ? 1.414 : 1); if (q < D[n]) { D[n] = q; push([q, n]); } } }
    this.c.set(o, D); return D;
  },
  chemin(a, b) { const G = window.GRILLE, D = this.vers(b.x, b.y); let k = this.libre(a.x, a.y); const P = [{ x: a.x, y: a.y }]; for (let n = 0; n < 3000 && D[k] > 0 && D[k] < 1e8; n++) { const x = k % G.l, y = (k - x) / G.l; let m = k; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const u = x + i, v = y + j; if (u < 0 || v < 0 || u >= G.l || v >= G.h) continue; const q = u + v * G.l; if (D[q] < D[m]) m = q; } if (m === k) break; k = m; P.push({ x: (k % G.l + .5) * G.pas, y: (Math.floor(k / G.l) + .5) * G.pas }); } P.push({ x: b.x, y: b.y }); let l = 0; P[0].l = 0; for (let i = 1; i < P.length; i++) P[i].l = l += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); return P; },
  metres(a, b) { const d = this.vers(b.x, b.y)[this.libre(a.x, a.y)]; return (d > 1e8 ? Math.hypot(a.x - b.x, a.y - b.y) / window.GRILLE.pas * 1.4 : d) * window.GRILLE.pas * METRE; }
};
const MARCHE = 1.35, COURSE = 2.3;
function surChemin(P, l) { let i = 1; while (i < P.length - 1 && P[i].l < l) i++; const a = P[i - 1], b = P[i] || a, f = b.l > a.l ? Math.min(1, Math.max(0, (l - a.l) / (b.l - a.l))) : 1; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }

// ---------- Prise de service ----------
function nouveauService(o) {
  const P = PROGRAMMES[o.prog]; S = { o, P, t: o.h0 * 3600, t0: o.h0 * 3600, fin: o.h1 * 3600, vit: 1, ag: [], vrais: [], fiches: [], file: [], conv: null, canal: 'PC', journal: [], radio: [], reps: [], clos: [], couv: { ok: 0, tot: 0 }, tabOk: 0, tabN: 0, rates: 0, fuites: 0, prochPl: o.h0 * 3600 + 200 };
  Champ.c.clear(); const sp = Object.keys(P.s);
  for (const k of sp) for (const h of P.s[k][1].split(/[\s,;]+/)) { const m = h.match(/^(\d{1,2})[:h](\d{2})$/); if (m) S.reps.push({ k, t: m[1] * 3600 + m[2] * 60, d: P.s[k][0] * 60, ok: 0, n: 0 }); } S.reps.sort((a, b) => a.t - b.t); Flux.init();
  o.sec.slice(0, sp.length).forEach((n, i) => ajoutAg(n, 'sec', 'pc', sp[i], i)); o.secu.forEach((n, i) => ajoutAg(n, 'secu', POSTES_SECU[i % POSTES_SECU.length], null, i + 20)); if (on('incendie')) (o.inc?.length ? o.inc : EQUIPE.incendie).forEach((n, i) => ajoutAg(n, 'inc', POSTES_INC[i % POSTES_INC.length], null, i + 40));
  Plan.init();
  // début en cours de journée : chacun est déjà à sa place
  for (const a of S.ag) if (a.role === 'sec') { const b = Plan.reps(a).find(r => S.t >= Plan.arr(r) - 60 && S.t < Plan.fin(r) - 300); if (b) { a.titu = b.k; placer(a, a.titu); a.etat = 'poste'; a.canal = a.titu; a.fait = b; a.tab = { etat: 'poste', lieu: a.titu, de: a.titu, canal: a.titu, t: S.t }; } }
  Moyens.init(); if (o.re) Re.debut(); else S.plan = []; Inc.init(); planifier('med', .5); planifier('secu', .6); noter('PC', `Prise de service. ${S.ag.filter(a => a.role === 'sec').length} secouristes, ${o.secu.length} agents de sécurité. ${S.reps.length} représentations.`);
}
function ajoutAg(nom, role, lieu, titu, idx) { const c = role === 'secu' ? 'SECU' : role === 'inc' ? 'INC' : 'PC', a = { id: 'g' + UID++, nom, role, titu, idx, sx: genre(nom), etat: role === 'sec' ? 'pc' : 'libre', lieu, canal: c, chem: null, fait: 0, mission: null }; placer(a, lieu); a.tab = { etat: a.etat, lieu, de: lieu, canal: c, t: S.t }; S.ag.push(a); }
// Fréquences choisies par l'opérateur : une intervention toutes les N minutes en moyenne, 0 = aucune
function planifier(g, m = 1) { const f = +(g === 'med' ? S.o.fMed : S.o.fSecu), t = f ? S.t + f * 60 * m * (.55 + Math.random() * .9) : 1e12; if (g === 'med') S.prochain = t; else S.prochSecu = t; }
const placer = (a, k) => { a.x = L(k).x; a.y = L(k).y; a.lieu = k; };
const nomCanal = c => c === 'PC' ? 'Secours' : c === 'SECU' ? 'Sécurité' : c === 'INC' ? 'Incendie' : c === 'MED' ? 'Médecin' : c === 'TEL' ? 'Téléphone' : court(c);
function noter(qui, x, cls = '') { S.journal.push({ t: S.t, qui, x, cls }); }
function emettre(canal, de, x, moi, ag, net) {
  if (canal === 'TEL' && ag?.idx === 7) { const c = S.conv?.call; if (c) { c.vox ??= [10 + Math.floor(Math.random() * 40), Math.random() < .5 ? 'f' : 'h']; ag = { ...ag, idx: c.vox[0], sx: c.vox[1] }; } } // chaque appelant a sa voix
  if (!moi && !net && ag?.id && canal !== 'TEL') { ag.der = x; x = Re.brouille(ag, x); } S.radio.push({ t: S.t, canal, de, x, moi, ix: ag?.idx, sx: ag?.sx, lg: ag?.lg }); if (S.radio.length > 4000) S.radio.shift(); if (ag?._col) { ag._col = 0; S.radio.push({ t: S.t, canal, de: '…', x: 'Deux personnes ont parlé en même temps.' }); }
  if (moi) Son.emet(); else { if (!ag || !Voix.on || !Voix.r.fx) Son.souffle(.14); if (ag) Voix.dire(x, ag.idx, ag.sx, { canal, nom: ag.nom, lg: ag.lg }); } return x; }

// ---------- Canaux ----------
// Les placeurs écoutent aussi le canal d'un spectacle. Le canal « Secours » est réservé aux secouristes.
const partage = c => !['PC', 'SECU', 'INC', 'MED', 'TEL'].includes(c);
function setCanal(a, c, ok = 1) { a.canal = c; if (ok) a.tab.canal = c; }
const domicile = a => a.role === 'secu' ? 'SECU' : a.role === 'inc' ? 'INC' : a.chem && a.apres === 'poste' ? a.dest : a.etat === 'poste' ? a.lieu : 'PC';
function bascule(a, vers, suite, muet) {
  if (!muet) emettre(a.canal, a.nom, `Bien reçu, je passe sur le canal ${nomCanal(vers)}.`, 0, a); const v = S.conv; if (v) v.et = 'attente';
  setTimeout(() => { if (!S) return; setCanal(a, vers); if (S.conv === v) { S.canal = vers; if (v?.call) v.call.canal = vers; } emettre(vers, a.nom, `${a.nom} sur ${nomCanal(vers)}, à l’écoute.`, 0, a); noter(a.nom, `Passe sur le canal ${nomCanal(vers)}.`); if (S.conv === v && suite) setTimeout(() => { if (S.conv === v) suite(); UI.tout(); }, 500); UI.tout(); }, 1300); UI.tout();
}
function surPartage(a, suite) { const v = S.conv; if (!(a.role === 'sec' && partage(a.canal))) return suite(); if (S.o.bascule === 'auto') { bascule(a, 'PC', suite); } else { v.et = 'partage'; v.suite = suite; UI.tout(); } }
function choixPartage(sec) { const v = S.conv; if (!v?.suite) return; const f = v.suite; v.suite = null; if (sec) { emettre(v.ag.canal, 'PC', `${v.ag.nom}, passez sur le canal Secours.`, 1); setTimeout(() => { if (S?.conv === v) bascule(v.ag, 'PC', f); }, 700); v.et = 'attente'; UI.tout(); } else { S.fuites++; noter('PC', `Échange sur une victime maintenu sur le canal ${nomCanal(v.ag.canal)}, partagé avec les placeurs.`, 'al'); f(); UI.tout(); } }

// ---------- File d'appels entrants ----------
function appelAg(a, sujet, texte, o = {}) { if (a.etat === 'abs' || a.muet) return false; if (S.conv?.ag === a && S.conv.et === 'fini') finConv(); if (S.file.some(f => f.ag === a) || S.conv?.ag === a) { if (['poste', 'pc', 'rendu'].includes(sujet)) a.todo = [sujet, texte, o]; return false; } a.todo = null; const c = { id: 'c' + UID++, ag: a, canal: a.canal, sujet, texte, t: S.t, rel: 0, ...o }; S.file.push(c); a.attend = c.id; Son.appel(); S.radio.push({ t: S.t, canal: a.canal, de: a.nom, x: `PC pour ${a.nom}.` }); UI.sale = 1; return true; }
function appelTel(de, texte, o = {}) { S.file.push({ id: 'c' + UID++, tel: de, canal: 'TEL', texte, t: S.t, rel: 0, ...o }); Son.tel(); UI.sale = 1; }
function repondre(id) {
  const c = S.file.find(f => f.id === id); if (!c) return; if (S.conv) finConv(); S.file = S.file.filter(f => f !== c); S.canal = c.canal; S.dt = (S.dt || 0) + S.t - c.t; S.dn = (S.dn || 0) + 1; const v = S.conv = { ag: c.ag, call: c, et: 'dit', tel: c.tel }, a = c.ag;
  const parle = () => { Re.entendu(c, emettre(c.canal, a?.nom || c.tel, c.texte, 0, a || { idx: 7, sx: 'f', lg: c.lg || undefined })); c.dit = 1; if (c.stat) Releves.entendu(c); if (c.dem) c.dem.ent = 1; v.et = 'dit'; if (c.vrai) annoncer(c.vrai, a, c.tel); UI.tout(); };
  if (a) a.attend = 0; const conf = a?.role === 'sec' && partage(c.canal) && ['inter', 'bilan', 'attente', 'fin'].includes(c.sujet);
  emettre(c.canal, 'PC', a ? (conf && S.o.bascule === 'auto' ? `${a.nom} pour le PC, passez sur le canal Secours.` : `${a.nom} pour le PC, parlez.`) : c.canal === 'TEL' ? 'PC secours, j’écoute.' : 'PC secours, parlez.', 1);
  setTimeout(() => { if (S?.conv !== v) return; if (conf) { if (S.o.bascule !== 'auto') emettre(c.canal, a.nom, 'J’ai une information au sujet d’une victime. Quel canal ?', 0, a); surPartage(a, parle); } else parle(); }, 700); UI.tout();
}
function acquitter(neg) {
  const v = S.conv, c = v?.call; if (!c || c.ack) return; c.ack = 1; if (neg) { emettre(c.canal, 'PC', 'Négatif, restez en poste, je vous rappelle.', 1); c.non?.(); }
  else { emettre(c.canal, 'PC', c.ag ? `Bien reçu ${c.ag.nom}.` : c.dem ? 'Bien reçu, je m’occupe des écrans.' : c.stat ? (c.vrai ? 'Bien reçu, j’envoie la sécurité.' : 'Bien reçu, c’est noté.') : partage(c.canal) ? 'Bien reçu, je déclenche un secouriste.' : c.info ? 'Bien reçu, je m’en occupe.' : 'Bien reçu, j’envoie quelqu’un.', 1); c.oui?.(); }
  if (S.o.assiste && c.tabl && !neg) { noterTab(c.ag, c.tabl); } v.et = c.bilan ? 'orient' : 'fini'; UI.tout();
}
function finConv() { const c = S.conv?.call; if (c && !c.ack) { if (c.dit) { c.ack = 1; c.oui?.(); } else { S.file.unshift(c); if (c.ag) { c.ag.attend = c.id; c.canal = c.ag.canal; } } } const a = S.conv?.ag; S.conv = null; if (a && a.role === 'sec' && a.canal === 'PC' && !a.reste && !(a.etat === 'inter' && a.vr && !a.vr.fini) && domicile(a) !== 'PC') { emettre('PC', a.nom, `Je repasse sur le canal ${nomCanal(domicile(a))}.`); setCanal(a, domicile(a)); } UI.sale = 1; }
function repeter() { const c = S.conv?.call, a = S.conv?.ag; if (c && !c.ack || c && !a) { emettre(c.canal, 'PC', 'Répétez.', 1); const x = c.ag && Math.random() < .2 ? Re.brouille(c.ag, c.texte) : c.texte; Re.entendu(c, x); emettre(c.canal, c.ag?.nom || c.tel, 'Je répète. ' + x, 0, c.ag || { idx: 7, sx: 'f', lg: c.lg || undefined }, 1); UI.tout(); } else if (a?.der) { emettre(a.canal, 'PC', 'Répétez.', 1); emettre(a.canal, a.nom, 'Je répète. ' + a.der, 0, a, 1); UI.tout(); } }

// ---------- Appels sortants ----------
const surCanal = (a, canal) => a.canal === canal && a.etat !== 'abs' && !a.muet;
function contacter(a, canal = a.tab.canal, suite) {
  const w = S.file.find(f => f.ag === a); if (w && w.canal === canal && !suite) return repondre(w.id); if (S.conv) { if (S.conv.ag === a && a.canal === 'PC') canal = 'PC'; finConv(); if (a.canal === a.tab.canal && canal !== a.canal && !w) canal = a.canal; } S.canal = canal; emettre(canal, 'PC', `${a.nom} pour le PC.`, 1); UI.tout();
  const v = S.conv = { ag: a, et: 'attente', canal }; setTimeout(() => { if (S.conv !== v) return; if (!surCanal(a, canal)) { emettre(canal, '…', 'Aucune réponse sur ce canal.'); noter(a.nom, `Appelé sur le canal ${nomCanal(canal)}, sans réponse.`, 'al'); S.conv = null; S.rates++; UI.tout(); return; } const ok = () => { v.et = 'libre'; if (suite) setTimeout(() => { if (S.conv === v) suite(); }, 600); UI.tout(); };
    if (a.role === 'sec' && partage(canal)) { if (S.o.bascule === 'auto') { emettre(canal, a.nom, `${a.nom}, j’écoute. Je passe sur le canal Secours.`, 0, a); bascule(a, 'PC', ok, 1); } else { emettre(canal, a.nom, `${a.nom}, j’écoute.`, 0, a); if (suite) surPartage(a, ok); else ok(); } } else { emettre(canal, a.nom, `${a.nom}, j’écoute.`, 0, a); ok(); } UI.tout(); }, 850);
}
const dit = (a, x) => emettre(a.canal, a.nom, x, 0, a), pcDit = (a, x) => emettre(S.canal, 'PC', x, 1);
// Après un ordre accepté : le tableau attend la mise à jour correspondante
function fait(t) { const v = S.conv; if (!v) return; v.et = 'fini'; v.tabl = t; if (S.o.assiste) noterTab(v.ag, t); }
function engager(a, f) {
  if (!f || f.clos || !f.lieu) return; contacter(a, a.tab.canal, () => {
    pcDit(a, `Départ en intervention, ${L(f.lieu).n}. ${f.genre === 'maj' ? 'Événement majeur, plusieurs victimes' : f.genre === 'secu' ? f.motif || 'Demande de sécurité' : (f.statut ? STATUT[f.statut] + ', ' + (MOTIFS[f.motif]?.toLowerCase() || 'motif à préciser') : MOTIFS[f.motif] || 'Motif à préciser')}.`);
    setTimeout(() => {
      if (a.etat === 'inter' && a.vr && !a.vr.fini) { dit(a, `Négatif, je suis déjà en intervention ${au(a.lieu)}.`); return UI.tout(); } if (a.gui) { dit(a, 'Négatif, je guide les secours.'); return UI.tout(); } if (a.conduit) { dit(a, `Négatif, je conduis ${Moyens.art(a.conduit)}.`); return UI.tout(); }
      const rep = a.etat === 'poste' && S.reps.find(r => r.k === a.lieu && S.t > r.t - 900 && S.t < r.t + r.d); S.file = S.file.filter(x => x.ag !== a); a.attend = 0; const min = Math.max(1, Math.round(Champ.metres(a, L(f.lieu)) / COURSE / 60));
      dit(a, `Bien reçu, je pars. J’y suis dans ${min} minute${min > 1 ? 's' : ''}.${rep ? ` Attention, ${court(a.lieu)} n’a plus de secouriste.` : ''}`); partir(a, f.lieu, COURSE, 'inter'); a.fi = f.id; a.vr = f.vr; if (!f.eng.includes(a.id)) f.eng.push(a.id); f.tE ??= S.t; noter(a.nom, `Engagé sur l’intervention ${f.no}, ${L(f.lieu).n}.`); fait({ etat: 'inter', lieu: f.lieu }); UI.tout();
    }, 900); UI.tout();
  });
}
function ordre(a, k, arg) {
  const v = S.conv; if (!v || v.ag !== a || v.et === 'attente') return;
  if (a.conduit && ['couvrir', 'pc', 'guide', 'conduire'].includes(k)) { pcDit(a, 'Êtes-vous disponible ?'); dit(a, `Négatif, je conduis ${Moyens.art(a.conduit)}.`); return UI.tout(); }
  if (k === 'conduire') return Moyens.demander(a, arg);
  if (k === 'canal') { const vers = arg || 'PC'; if (vers === a.canal) return UI.info(`${a.nom} est déjà sur ce canal.`); emettre(a.canal, 'PC', `${a.nom}, passez sur le canal ${nomCanal(vers)}.`, 1); a.reste = vers !== domicile(a); v.et = 'attente'; setTimeout(() => { if (S?.conv === v) bascule(a, vers, () => { v.et = 'libre'; }); }, 700); return UI.tout(); }
  if (k === 'planif') { Plan.parRadio(a); return UI.tout(); }
  if (k === 'pos') { pcDit(a, 'Votre position ?'); dit(a, phrasePos(a)); }
  else if (k === 'couvrir') { pcDit(a, `Allez prendre le poste ${au(arg)}.`); if (a.etat === 'inter' && a.vr && !a.vr.fini) dit(a, 'Négatif, je suis en intervention.'); else if (a.role !== 'sec') dit(a, `Je suis ${a.role === 'inc' ? 'équipier incendie' : 'agent de sécurité'}, il vous faut un secouriste.`); else { dit(a, `Bien reçu, je pars pour ${L(arg).n} et je passe sur ce canal.`); if (!Plan.donner(a, arg)) a.mission = arg; partir(a, arg, MARCHE * 1.3, 'poste'); if (S.o.bascule !== 'auto' && a.canal !== 'PC') setCanal(a, arg); fait({ etat: 'route', lieu: arg }); } }
  else if (k === 'pc') { pcDit(a, a.role === 'sec' ? 'Rentrez au PC.' : 'Reprenez votre secteur.'); if (a.etat === 'inter' && a.vr && !a.vr.fini) dit(a, 'Négatif, je suis en intervention.'); else { dit(a, 'Bien reçu.'); retour(a); fait({ etat: 'route', lieu: a.dest }); } }
  else if (k === 'pause' || k === 'reappro') {
    pcDit(a, k === 'pause' ? 'Rentrez au PC et prenez votre pause, trente minutes.' : 'Passez à l’infirmerie compléter votre matériel.'); if (a.etat === 'inter' && a.vr && !a.vr.fini) { dit(a, 'Négatif, je suis en intervention.'); return UI.tout(); }
    const seul = a.etat === 'poste' && S.reps.some(r => r.k === a.lieu && S.t > r.t - 900 && S.t < r.t + r.d), av = a.lieu; dit(a, `${k === 'pause' ? 'Bien reçu, merci.' : 'Bien reçu, j’y passe.'}${seul ? ` Attention, ${court(av)} n’a plus de secouriste.` : ''}`); a.todo = null; a.mission = null; a.vr = a.gui = null; const l = k === 'pause' ? 'pc' : 'infirmerie';
    if (a.lieu === l && !a.chem) { a.dest = l; a.apres = k; arrivee(a); } else partir(a, l, MARCHE, k); fait({ etat: k === 'pause' ? 'pause' : 'route', lieu: l, canal: 'PC' }); a.reste = 1; setCanal(a, 'PC', S.o.assiste);
  }
  else if (k === 'bilan2') { const i = a.vr; pcDit(a, 'Refaites-moi un bilan de la victime.'); if (!i?.v || !i.bil) dit(a, 'Je n’ai pas encore terminé le premier bilan.'); else { const x = on('evol') && S.t - (i.bils?.at(-1).t ?? i.bil) > 90 ? Re.evolue(i) + ' ' : ''; i.entendu = bilanTexte(i.v); emettre(a.canal, a.nom, x + i.entendu, 0, a, 1); if (S.sel) $('pan')._f = ''; } v.et = 'libre'; }
  else if (k === 'guide') { pcDit(a, 'Allez à l’accès secours pour guider l’ambulance du SAMU.'); if (a.vr && !a.vr.fini && a.etat === 'inter') dit(a, 'Négatif, je suis en intervention.'); else { dit(a, 'Bien reçu, j’y vais.'); a.gui = arg; a.vr = null; partir(a, 'acces', COURSE, 'libre'); fait({ etat: 'route', lieu: 'acces' }); const f = S.fiches.find(x => x.id === arg); if (f && !f.eng.includes(a.id)) f.eng.push(a.id); } }
  UI.tout();
}
// Ce qu'un agent voit de l'affluence autour de lui, d'après la même scène que les caméras
function foule(a) { if (a.etat === 'pc') return 'Je suis au PC, je ne vois pas les allées d’ici.'; if (a.chem) return 'Je suis en déplacement, je ne peux pas compter précisément.'; if (!CAMERAS[a.lieu]) return 'C’est calme autour de moi.'; const s = Cam.scene(a.lieu); return `${s.n < 7 ? 'Très peu de monde, moins de dix personnes dans les allées' : s.n < 26 ? `Une ${s.n < 13 ? 'dizaine' : s.n < 18 ? 'quinzaine' : 'vingtaine'} de personnes dans les allées, ça circule bien` : `Beaucoup de monde, une ${s.n < 36 ? 'trentaine' : 'quarantaine'} de personnes autour de moi${s.att > .3 ? ', ça fait la queue' : ''}`}${s.pub > .8 ? ', le public est en tribune' : ''}.`; }
const phrasePos = a => a.chem ? `Je suis en déplacement vers ${L(a.dest).n}, encore ${duree((a.chem.at(-1).l - a.pl) * METRE / a.vt)}.` : a.etat === 'inter' ? `En intervention ${au(a.lieu)}.` : `Je suis ${au(a.lieu)}.`;
function partir(a, k, v, apres) { a.chem = Champ.chemin(a, L(k)); a.pl = 0; a.vt = v; a.dest = k; a.apres = apres; a.etat = apres === 'inter' ? 'inter' : 'route'; }
function retour(a) { if (a.etat === 'abs') return; a.fi = a.vr = a.gui = a.conduit = null; a.bord = 0; if (a.ss || a.gpo) Inc.quitte(a); if (a.role === 'inc') { partir(a, Inc.poste(a), MARCHE, 'libre'); if (S.o.assiste) noterTab(a, { etat: 'route', lieu: a.dest }); return; } if (a.role === 'secu') { partir(a, POSTES_SECU[(a.idx - 20) % POSTES_SECU.length], MARCHE, 'libre'); if (S.o.assiste) noterTab(a, { etat: 'route', lieu: a.dest }); return; } const r = Plan.cours(a); a.reste = 0; a.mission = null; if (r) { const s = r.k; a.fait = r; partir(a, s, MARCHE, 'poste'); if (a.canal !== s && S.conv?.ag !== a) { emettre(a.canal, a.nom, `Je repasse sur le canal ${nomCanal(s)}.`); setCanal(a, s); } } else { a.mission = null; partir(a, 'pc', MARCHE, 'pc'); setCanal(a, 'PC'); } if (S.o.assiste) noterTab(a, { etat: 'route', lieu: a.dest }); }
function noterTab(a, o) { const T = a.tab, p = posNotee(a); if ('lieu' in o && o.lieu !== T.lieu) { T.de = T.lieu; } a.tab = { ...T, ...o, t: S.t, px: p.x, py: p.y, ch: null }; UI.sale = 1; }
// Position estimée d'après le tableau (le PC n'a pas de GPS)
function posNotee(a) { const T = a.tab, l = L(T.lieu); if (T.etat !== 'route' && T.etat !== 'inter' || T.px === undefined) return { x: l.x, y: l.y }; T.ch ||= Champ.chemin({ x: T.px, y: T.py }, l); return surChemin(T.ch, (S.t - T.t) * (T.etat === 'inter' ? COURSE : MARCHE) / METRE); }

// ---------- Interventions réelles ----------
function creerVrai(lieu, sc, ag) { const v = victime(sc, lieu); const nd = Math.floor(Math.random() * sc.dit.length); if (sc.p) v.pl = accord(sc.pl[nd], v.sx); const i = { id: 'v' + UID++, genre: 'med', sc, lieu, v, dit: accord(sc.dit[nd], v.sx), circ: circonstance(sc, lieu, v), t0: S.t, et: 'attente', ag: [], ori: null, o0: sc.o }; S.vrais.push(i); if (IA.pret() && S.o.histoires) IA.histoire(i).then(x => { i.hist = x; }); return i; }
function declareAuto(a, sc) { const i = creerVrai(a.lieu, sc); i.auto = 1; i.ag.push(a.id); a.vr = i; a.etat = 'inter'; i.et = 'route'; i.tA = S.t + ent(60, 120); const go = () => { i.annonce = S.t; }; appelAg(a, 'inter', `Je pars en intervention ${au(a.lieu)}. ${quiDe(i.v)[0].toUpperCase() + quiDe(i.v).slice(1)} ${i.dit}.${i.circ}`, { vrai: i, oui: go, tabl: { etat: 'inter', lieu: a.lieu } }); return i; }
const phraseAlerte = i => `${quiDe(i.v)[0].toUpperCase() + quiDe(i.v).slice(1)} ${i.dit}, ici ${au(i.lieu)}.${i.circ} Vous pouvez envoyer quelqu’un ?`;
function genererMed() {
  if (Math.random() < .22 && alertePlaceur()) return;
  const h = S.t / 3600, sais = S.P.froid ? 'froid' : 'chaud', postes = S.ag.filter(a => a.role === 'sec' && a.etat === 'poste' && !a.attend && !a.muet && S.conv?.ag !== a); const auto = postes.length && Math.random() < .5, a = auto ? pick(postes) : null;
  const l = SCM.filter(s => (!s.saison || s.saison === sais && (sais === 'froid' || h > 11.5 && h < 18)) && (auto ? (s.ou === 'spec' || s.ou === 'tout') && (!s.li || s.li.includes(a.lieu)) : s.qui !== 'a' && s.ou !== 'spec')), sc = Tirage.choisir(l);
  if (a) return declareAuto(a, sc);
  const cand = Object.keys(LIEUX).filter(k => sc.li ? sc.li.includes(k) : sc.ou === 'resto' ? L(k).t === 'resto' : sc.ou === 'zone' ? L(k).t === 'zone' : ['zone', 'resto'].includes(L(k).t)); const k = pick(cand), i = creerVrai(k, sc); alerter(i, phraseAlerte(i));
}
function alerter(i, x, net) { if (!net && on('appelants')) { const r = Math.random(); if (r < .38) { Re.difficile(i); if (Math.random() < .3) Re.doublon(i); return; } if (r > .75) Re.doublon(i); } const s = S.ag.filter(a => a.role === 'secu' && a.etat === 'libre' && !a.attend && S.conv?.ag !== a && Champ.metres(a, L(i.lieu)) < 300); if (s.length && Math.random() < .5) { const a = pick(s); if (appelAg(a, 'alerte', x, { vrai: i, tabl: { etat: 'libre', lieu: i.lieu } })) partir(a, i.lieu, COURSE, 'libre'); } else appelTel(L(i.lieu).t === 'resto' ? L(i.lieu).n : 'Accueil, ' + court(i.lieu), 'Bonjour. ' + x, { vrai: i }); }
function alertePlaceur(k, sc) { const R = S.reps.filter(r => S.t > r.t - 1500 && S.t < r.t + r.d); if (!R.length && !k) return false; k ||= pick(R).k; const l = SCM.filter(s => s.qui === 'v' && ['spec', 'tout'].includes(s.ou) && !s.saison && s.g > 1); sc ||= Tirage.choisir(l); const i = creerVrai(k, sc); appelTel('Placeur ' + court(k), `Placeur ${court(k)} pour le PC. ${quiDe(i.v)[0].toUpperCase() + quiDe(i.v).slice(1)} ${i.dit}, ${pick(['tribune haute', 'tribune basse', 'à l’entrée des tribunes', 'dans la file d’attente'])}.${sc.c === 'ma' ? '' : i.circ}`, { vrai: i, canal: k }); return true; }
const PLACEURS = ['Tribune de gauche complète, orientez vers la droite.', 'Ouverture des portes.', 'Il reste une trentaine de places en haut.', 'Deux fauteuils roulants à placer en bas, je les accompagne.', 'Fin de l’installation, portes fermées.', 'Allée centrale dégagée.', 'On ouvre la sortie côté village.', 'La file d’attente arrive jusqu’au portique.'];
function genererSecu(sc, k) { let t = 0; const c = SCS.map(s => [s, t += s.m === 'Départ de feu' && on('incendie') ? 0 : s.w]), r = Math.random() * t; sc ||= c.find(x => x[1] >= r)[0]; k ||= pick(Object.keys(LIEUX).filter(k => ['zone', 'resto', 'spec'].includes(L(k).t) && (L(k).t !== 'spec' || S.P.s[k]))); const i = { id: 'v' + UID++, genre: 'secu', sc, lieu: k, t0: S.t, et: 'attente', ag: [] }; S.vrais.push(i); appelTel(court(k), `Bonjour, ici ${L(k).n}. ${sc.dit({ p: pick(['Noé', 'Lina', 'Gabin', 'Jade']), a: ent(4, 9), v: pick(['manteau rouge', 'bonnet bleu', 'pull rayé', 'veste jaune']) })}`, { vrai: i }); }
function arrivee(a) {
  const k = a.dest; placer(a, k); a.chem = null; if (a.apres === 'doute') return Inc.arrivee(a); if (['cle', 'conduit'].includes(a.apres)) { a.etat = 'inter'; return Moyens.auVolant(a); } a.etat = a.apres;
  if (a.apres === 'inter') { const f = S.fiches.find(x => x.id === a.fi); if (f) lier(f); const i = f?.vr; a.vr = i; if (f) f.tP ??= S.t; if (!i || i.lieu !== k || i.fini) { a.perdu = S.t + 50; return; } i.ag.push(a.id); if (a.role === 'sec') i.manq = 0; dit(a, `PC pour ${a.nom}, je suis sur place, ${L(k).n}.`); noter(a.nom, `Sur place, ${L(k).n}.`); if (i.genre === 'maj') Maj.arrive(i, a); else if (i.genre === 'secu') { if (a.role === 'secu') { i.et = 'place'; i.tA ??= S.t; i.tF ??= S.t + i.sc.du * 60 * (.7 + Math.random() * .5); } else if (i.et === 'attente') a.dem = 'C’est pour la sécurité, pas pour moi. Vous pouvez envoyer un agent ?'; } else if (a.role === 'sec') { if (i.et === 'attente') { i.et = 'place'; i.tA = S.t; i.tB = S.t + ent(70, 150); } else i.renf = 1; } else { i.secu = 1; if (i.et === 'attente') a.dem = 'La victime a besoin d’un secouriste, je sécurise en attendant.'; } if (a.dem) { dit(a, a.dem); a.dem = 0; } }
  else if (a.apres === 'poste') { appelAg(a, 'poste', `Je suis en poste ${au(k)}, à l’écoute sur ce canal.`, { tabl: { etat: 'poste', lieu: k } }); }
  else if (a.apres === 'pc') appelAg(a, 'pc', 'Je suis de retour au PC.', { tabl: { etat: 'pc', lieu: 'pc' } });
  else if (a.apres === 'pause') { a.tPa = S.t + 1800; a.reste = 0; dit(a, `Je suis au PC, en pause jusqu’à ${heure(a.tPa)}.`); if (S.o.assiste) noterTab(a, { etat: 'pause', lieu: 'pc' }); } else if (a.apres === 'reappro') { a.etat = 'libre'; a.reste = 0; a.tRe = S.t + 180; dit(a, 'Je suis à l’infirmerie, je complète mon sac.'); if (S.o.assiste) noterTab(a, { etat: 'libre', lieu: k }); }
  else if (a.gui || a.gpo) { dit(a, `PC pour ${a.nom}, en place à l’accès secours.`); if (S.o.assiste) noterTab(a, { etat: 'libre', lieu: k }); } else if (S.o.assiste) noterTab(a, { etat: 'libre', lieu: k });
  UI.sale = 1;
}
function chefDe(i) { return S.ag.find(a => i.ag.includes(a.id) && a.role === (i.genre === 'secu' ? 'secu' : 'sec') && a.vr === i); }
function majVrai(i) {
  if (i.genre === 'maj') return Maj.avancer(i);
  const a = chefDe(i); if (i.fini) return; const g = i.genre === 'med' ? i.sc.g : 3, age = S.t - i.t0;
  if (i.et === 'attente') { const f = S.fiches.find(x => x.vr === i); if (!i.rel && !i.med && age > (g === 1 ? 240 : 540)) { i.rel = 1; i.tard = 1; appelTel(court(i.lieu), `C’est encore nous, ${L(i.lieu).n}. Personne n’est arrivé${i.genre === 'med' && g < 3 ? ', et ça ne va pas mieux' : ''} !`, { vrai: i }); Son.alerte(); } if (age > 2100 && !f?.eng.length && !i.med) { i.fini = S.t; i.perdu = 1; noter('PC', `${L(i.lieu).n} : personne n’est venu, l’appelant s’est débrouillé seul.`, 'al'); if (f) clore(f, 1); } return; }
  if (i.genre === 'secu') { if (a && i.tF && S.t > i.tF && !i.dem) { i.dem = 1; const fin = () => { i.fini = S.t; retourLibre(a); }; if (!appelAg(a, 'fin', i.sc.ok + ' Je suis de nouveau disponible.', { oui: fin, tabl: { etat: 'libre', lieu: i.lieu } })) i.dem = 0; } return; }
  if (!a) return; if (on('evol')) Re.surveille(i, a);
  if (i.et === 'route' && S.t > i.tA) { i.et = 'place'; i.tB = S.t + ent(80, 170); }
  if (i.et === 'place' && S.t > i.tB) { Re.consomme(i, a); if (appelAg(a, 'bilan', bilanTexte(i.v) + (i.hist ? ' Circonstances : ' + i.hist : '') + (i.sc.r && !i.renf ? ' Je demande un secouriste en renfort' + (i.sc.m === 'arret' ? ' et la sécurité pour écarter le public.' : '.') : i.sc.s && !i.secu ? ' Il me faut la sécurité pour écarter le public.' : '') + (g === 1 && !i.med && Moyens.de('med').i !== i ? ' Je demande l’équipe médicale.' : '') + ' J’attends vos instructions.', { bilan: 1, vrai: i, oui: () => { i.bil = S.t; } })) { i.et = 'bilan'; i.tI = S.t; if (a.besoin) { dit(a, a.besoin); a.besoin = 0; } } }
  if (i.et === 'bilan' && !i.ori && S.t - i.tI > (g === 1 ? 260 : 480) && !i.imp) { i.imp = 1; appelAg(a, 'attente', g < 3 ? 'J’attends toujours vos instructions, la victime ne va pas mieux.' : 'Qu’est-ce que je fais de la victime ?', { bilan: 1, vrai: i }); }
  if (i.et === 'soins' && S.t > i.tS) { if (g < 3 && !i.aggr) { i.aggr = 1; i.et = 'bilan'; i.ori = null; i.tI = S.t; appelAg(a, 'attente', i.med ? 'Le médecin constate une dégradation, il demande le 15 tout de suite.' : 'L’état de la victime se dégrade, il me faut le 15 tout de suite.', { bilan: 1, vrai: i }); Son.alerte(); } else terminer(i, a, 'Soins terminés, la victime repart sur ses deux jambes.'); }
  if (i.et === 'infirm' && !a.chem && a.lieu === 'infirmerie') { if (g === 1 && !i.aggr) { i.aggr = 1; i.et = 'bilan'; i.ori = null; i.tI = S.t; appelAg(a, 'attente', 'À l’infirmerie, la victime se dégrade. L’infirmière demande le 15.', { bilan: 1, vrai: i }); } else terminer(i, a, 'Victime confiée à l’infirmière.'); }
  if (i.amb && !i.amb.la && S.t > i.amb.t) { i.amb.la = 1; const gu = S.ag.find(x => x.gui && x.lieu === 'acces' && !x.chem); const m = Champ.metres(L('acces'), L(a.lieu)) / 3.2; i.amb.t2 = S.t + m + (gu ? 40 : 330); i.guide = !!gu; noter('SAMU', `Ambulance à l’accès secours, ${gu ? gu.nom + ' la guide' : 'personne pour la guider'}.`, gu ? '' : 'al'); if (gu) { dit(gu, `L’ambulance est là, je l’emmène ${au(a.lieu)}.`); gu.gui = null; partir(gu, a.lieu, 3.2, 'libre'); } else appelTel('Ambulance du SAMU', 'Bonjour, on est à votre accès secours et il n’y a personne pour nous guider.', { info: 1 }); }
  if (i.amb?.t2 && S.t > i.amb.t2 && i.et !== 'evac') { i.et = 'evac'; i.tV = S.t + 420; dit(a, `PC pour ${a.nom}, le SAMU est arrivé, je leur transmets le bilan.`); }
  if (i.et === 'evac' && S.t > i.tV) terminer(i, a, 'Victime évacuée par le SAMU.');
}
function terminer(i, a, x) { if (appelAg(a, 'fin', x + (a.role === 'sec' ? ' Intervention terminée, je suis disponible.' : ''), { vrai: i, oui: () => { i.fini = S.t; for (const b of S.ag) if (b.vr === i && b !== a && !b.conduit) retour(b); retour(a); } })) i.et = 'clot'; }
function retourLibre(a) { if (a.etat === 'abs') return; a.vr = a.fi = null; a.etat = 'libre'; for (const b of S.ag) if (b !== a && b.etat === 'inter' && b.vr?.fini) retour(b); setTimeout(() => { if (S && !a.vr && !a.gui && !a.chem) retour(a); }, 9000); }
function orienter(i, k, dire = 1, moy = 'pied') {
  const a = chefDe(i); if (!a || i.fini || ['evac', 'clot'].includes(i.et) || i.ori === k && (k !== 'infirm' || i.moy === moy)) return 0; if (!['bilan', 'soins', 'infirm', 'attente15', 'transp'].includes(i.et)) { UI.info('Attendez d’abord le bilan du secouriste.'); return 0; }
  if (k === 'infirm') {
    if (i.et === 'infirm') { UI.info('La victime est déjà en route vers l’infirmerie.'); return 0; } if (moy !== 'pied' && !Moyens.libre(moy)) { UI.info(`${MOYENS[moy].n} indisponible : ${bas1(Moyens.statut(Moyens.de(moy)))}.`); return 0; }
    const non = Moyens.refus(i, moy); if (non) { S.canal = a.canal; if (dire) emettre(a.canal, 'PC', `${a.nom}, transport à l’infirmerie ${VEHIC[moy]}.`, 1); setTimeout(() => { if (S) { dit(a, non); UI.tout(); } }, 800); UI.tout(); return 0; }
  }
  if (['transp', 'infirm'].includes(i.et)) Moyens.annuler(i); i.moy = k === 'infirm' ? moy : null; i.ori = k; i.ori1 ??= k; i.tO ??= S.t; const c = S.file.find(f => f.ag === a); if (c) { S.file = S.file.filter(f => f !== c); a.attend = 0; }
  const T = { place: 'soins sur place, puis vous me rappelez.', infirm: moy === 'pied' ? 'accompagnez la victime à l’infirmerie, à pied.' : `restez avec la victime, on vient vous chercher avec ${Moyens.art(moy)}.`, samu: 'j’appelle le 15, restez avec la victime.' }; if (dire) { S.canal = a.canal; emettre(a.canal, 'PC', `${a.nom}, ${T[k]}`, 1); setTimeout(() => { if (S) { dit(a, { place: 'Bien reçu, je m’en occupe.', infirm: moy === 'pied' ? 'Bien reçu, on se met en route doucement.' : `Bien reçu, j’attends ${moy === 'golf' ? 'la golfette' : 'l’ambulance'}.`, samu: 'Bien reçu, je reste avec la victime et je surveille.' }[k]); UI.tout(); } }, 800); }
  if (k === 'place') { i.et = 'soins'; i.tS = S.t + ent(300, 560); } if (k === 'infirm' && moy !== 'pied') Moyens.transport(i, moy, a); else if (k === 'infirm') { i.et = 'infirm'; partir(a, 'infirmerie', .95, 'inter'); a.apres = 'soin'; if (S.o.assiste) noterTab(a, { etat: 'inter', lieu: 'infirmerie' }); } if (k === 'samu') { i.et = 'attente15'; if (a.chem) { a.chem = null; } } if (S.conv?.ag === a) S.conv.et = 'fini'; UI.tout(); return 1;
}
function appeler15(f) {
  const i = f.vr, dem = [['age', 'son âge'], ['motif', 'le motif'], ['conscience', 'l’état de conscience'], ['ventilation', 'la ventilation']].filter(([k]) => !f[k]).map(x => x[1]); S.canal = 'TEL'; if (S.conv) finConv(); emettre('TEL', 'PC', `Bonjour, PC secours du parc. ${f.age ? `Victime de ${f.age} ans` : 'Une victime'}, ${MOTIFS[f.motif]?.toLowerCase() || 'motif non précisé'}, ${CONSC[f.conscience]?.toLowerCase() || 'conscience non précisée'}, ventilation ${VENT[f.ventilation]?.toLowerCase() || 'non précisée'}.`, 1); const v = { idx: 5, sx: 'f' };
  setTimeout(() => { if (!S) return; if (dem.length) { emettre('TEL', 'SAMU', `Il me manque ${dem.join(', ')}. Demandez à votre secouriste et rappelez-moi.`, 0, v); } else if (!i || i.genre === 'secu') emettre('TEL', 'SAMU', 'Je n’ai pas assez d’éléments, rappelez-moi avec un bilan.', 0, v); else if (i.amb) emettre('TEL', 'SAMU', `L’équipe est déjà partie, arrivée vers ${heure(i.amb.t)}.`, 0, v); else if (i.sc.g === 3) { i.avis = 1; emettre('TEL', 'SAMU', 'Pas besoin d’ambulance. Un passage à l’infirmerie et une surveillance suffisent.', 0, v); if (i.et === 'attente15') { i.et = 'bilan'; i.ori = null; i.tI = S.t; } } else { const m = i.sc.g === 1 ? ent(9, 13) : ent(11, 16); i.amb = { t: S.t + m * 60 }; i.t15 = S.t; f.t15 = S.t; emettre('TEL', 'SAMU', `Je vous envoie ${i.sc.g === 1 ? 'une équipe médicale et une ambulance' : 'une ambulance'}, arrivée dans ${m} minutes à votre accès secours. Faites-la guider.`, 0, v); noter('SAMU', `Ambulance prévue à ${heure(i.amb.t)} pour l’intervention ${f.no}.`); if (i.ori !== 'samu' && chefDe(i)) orienter(i, 'samu'); } S.canal = 'TEL'; UI.tout(); }, 1300); UI.tout();
}

// ---------- Fiches ----------
// Ce que le PC a appris à la radio ou au téléphone : seules ces interventions peuvent être rattachées à une fiche
function annoncer(i, a, tel) { if (!i.su) { i.su = S.t; i.src = a?.nom || tel; } if (a) { a.ann = i; a.annT = S.t; } for (const f of S.fiches) if (!f.clos && !f.vr) lier(f); }
const libreDeFiche = (i, f) => i.su && !i.perdu && !S.fiches.some(x => x !== f && x.vr === i);
// La fiche est créée à la main : elle rejoint l'intervention réelle d'après la personne assignée, sinon d'après le lieu noté
function lier(f) {
  const v = f.vr; if (f.clos || v && (v.lieu === f.lieu || v.ag.length || f.eng.some(id => S.ag.find(a => a.id === id)?.ann === v))) return;
  const c = f.lieu ? S.vrais.filter(i => i.lieu === f.lieu && libreDeFiche(i, f)) : [], pts = i => (i.fini ? 0 : 8) + (i.genre === f.genre ? 4 : 0) + (f.motif && (i.genre === 'med' ? motifBon(i.sc, f.motif) : i.sc.m === f.motif) ? 2 : 0); c.sort((x, y) => pts(y) - pts(x) || x.t0 - y.t0);
  f.vr = c[0] || null; for (const a of S.ag) if (a.fi === f.id && f.eng.includes(a.id)) a.vr = f.vr; const m = Moyens.de('med'); if (m.f === f.id) m.i = f.vr;
}
// Personnes qui ont annoncé une intervention encore sans fiche
const annonceurs = f => S.ag.filter(a => a.ann && a.etat !== 'abs' && !f.eng.includes(a.id) && S.t - a.annT < 3600 && (f.vr ? f.vr === a.ann : libreDeFiche(a.ann, f))).sort((x, y) => (y.ann.lieu === f.lieu) - (x.ann.lieu === f.lieu) || y.annT - x.annT);
function assigner(a, f) {
  const i = a?.ann; if (!i || !f || f.clos || f.eng.includes(a.id)) return; if (f.vr !== i) { if (f.vr || !libreDeFiche(i, f)) return; f.vr = i; const m = Moyens.de('med'); if (m.f === f.id) m.i = i; }
  f.eng.push(a.id); f.tE ??= i.auto ? i.t0 : S.t; noter('PC', `${a.nom} : ${a.sx === 'f' ? 'assignée' : 'assigné'} à l’intervention ${f.no}, qu’${a.sx === 'f' ? 'elle' : 'il'} a annoncée.`);
  if (a.role === 'secu' && a.vr !== i && !i.fini) { a.fi = f.id; a.vr = i; emettre(a.canal, 'PC', `${a.nom}, vous êtes sur l’intervention ${f.no}, ${L(i.lieu).n}.`, 1); dit(a, 'Bien reçu, je reste dessus.'); if (a.chem || a.lieu !== i.lieu) partir(a, i.lieu, COURSE, 'inter'); else { a.dest = i.lieu; a.apres = 'inter'; arrivee(a); } }
  UI.tout();
}
function ouvrirFiche(i, ag) { let f = i && S.fiches.find(x => x.vr === i); if (f) { S.sel = f.id; return f; } f = { id: 'f' + UID++, no: S.fiches.length + 1, vr: i || null, genre: i?.genre || 'med', t: S.t, eng: ag ? [ag.id] : [], lieu: '', statut: '', nom: '', prenom: '', age: '', motif: '', conscience: '', ventilation: '', fr: '', spo2: '', fc: '', ta: '', eva: '', notes: '', tE: ag ? S.t : null }; S.fiches.push(f); S.sel = f.id; noter('PC', `Intervention ${f.no} ouverte.`); if (S.o.assiste && i) { f.lieu = i.lieu; f.statut = i.v?.qui || ''; f.motif = i.genre === 'secu' ? i.sc.m : i.sc.m; } UI.tout(); return f; }
function recopier(f) { const v = f.vr?.v; if (!v || !f.vr.bil) return; Object.assign(f, { statut: v.qui, nom: v.nom, prenom: v.pre, age: String(v.age), motif: f.vr.sc.m, conscience: v.b.c, ventilation: v.b.v, fr: String(v.b.fr), spo2: String(v.b.spo2), fc: String(v.b.fc), ta: v.b.ta, eva: String(v.b.eva), notes: v.pl + ' ' + v.atcd }); }
function changerLieu(f, k) { const av = f.lieu; f.lieu = k; if (av && av !== k && k) Moyens.suivre(f, k); if (av && av !== k) for (const a of S.ag) if (a.fi === f.id && a.etat === 'inter') { emettre(a.canal, 'PC', `${a.nom}, nouveau lieu : ${L(k).n}.`, 1); a.perdu = 0; partir(a, k, COURSE, 'inter'); dit(a, 'Bien reçu, j’y vais.'); } }
function proxi(a, b) { a = norm(a); b = norm(b); if (a === b) return 1; if (Math.abs(a.length - b.length) > 1 || a.length < 4) return 0; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (++e > 1) return 0; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } } return 1; }
function clore(f, force) {
  const i = f.vr; if (!force && i && !i.fini) { UI.info('L’intervention n’est pas terminée : attendez le compte rendu.'); return; } f.clos = S.t; const D = [], add = (l, v, m) => D.push([l, v, m]);
  const B = i?.bils?.length ? i.bils : i?.v ? [i.v.b] : [], un = f1 => B.some(f1);
  if (!i || i.perdu) { add(i ? 'Personne n’a été envoyé' : 'Fiche sans suite', 0, i ? 100 : 0); }
  else if (i.genre === 'maj') Maj.noter(i, add);
  else if (i.genre === 'secu') { const r = (i.tA - i.t0) / 60 / i.sc.dl; add(`Arrivée en ${duree(i.tA - i.t0)}`, r <= 1 ? 50 : r <= 1.6 ? 30 : 10, 50); add('Lieu', f.lieu === i.lieu ? 25 : 0, 25); add('Nature des faits', f.motif === i.sc.m ? 25 : 8, 25); }
  else {
    const v = i.v, tx = v.nom === '' ? 0 : proxi(f.nom, v.nom) * 6 + proxi(f.prenom, v.pre) * 4 + (+f.age === v.age ? 6 : 0) + (f.statut === v.qui ? 4 : 0); add('Identité de la victime', tx, 20);
    add('Bilan noté', (motifBon(i.sc, f.motif) ? 5 : 0) + (un(b => f.conscience === b.c) ? 4 : 0) + (un(b => f.ventilation === b.v) ? 4 : 0) + (f.spo2 !== '' && un(b => +f.spo2 === b.spo2) ? 2 : 0) + (f.fc !== '' && un(b => +f.fc === b.fc) ? 2 : 0) + (f.eva !== '' && un(b => +f.eva === b.eva) || !v.b.eva ? 3 : 0), 20);
    if (i.auto) add('Prise en compte', i.annonce && i.annonce - i.t0 < 120 ? 15 : 6, 15); else { const d = (i.tA - i.t0) / 60, m = { 1: 5, 2: 8, 3: 12 }[i.sc.g]; add(`Secouriste sur place en ${duree(i.tA - i.t0)} (visé ${m} min)`, d <= m ? 15 : d <= m * 1.6 ? 9 : 2, 15); }
    const o = i.ori1; add('Orientation : ' + (ORIENT[o] || 'aucune').toLowerCase() + (o === 'infirm' && i.moy ? ' ' + VEHIC[i.moy] : ''), o === i.o0 ? 25 : i.o0 !== 'samu' && o !== 'samu' ? 14 : i.o0 === 'samu' ? (i.aggr ? 4 : 8) : 12, 25); if (i.comp) add('Décision revue après l’aggravation', i.ori === 'samu' ? 10 : 0, 10); if (i.sc.o === 'samu') add('SAMU guidé', i.guide ? 10 : 0, 10); if (i.sc.g === 1) add('Équipe médicale déclenchée', i.med ? 5 : 0, 5); if (i.sc.r) add('Renfort envoyé', i.renf ? 5 : 0, 5); if (i.sc.s) add('Sécurité envoyée', i.secu ? 5 : 0, 5);
  }
  if (i?.tard) D.push(['Appelant relancé', -8]); const m = D.reduce((s, d) => s + (d[2] || 0), 0); f.note = m ? Math.max(0, Math.min(100, Math.round(D.reduce((s, d) => s + d[1], 0) / m * 100))) : null; f.det = D; if (S.sel === f.id) S.sel = null; noter('PC', `Intervention ${f.no} close.`); UI.note(f); UI.tout();
}

// ---------- Boucle ----------
function avancer(dr) {
  if (!S || !S.vit || S.stop || S.prise) return; const dt = Math.min(6, dr * (S.conv && S.conv.et !== 'fini' ? Math.min(1, S.vit * 4) : 4 * S.vit)); S.t += dt; const t = S.t;
  for (const a of S.ag) {
    if (a.chem) { a.pl += dt * a.vt * Re.allure(a) / METRE; const p = surChemin(a.chem, a.pl); a.x = p.x; a.y = p.y; if (a.pl >= a.chem.at(-1).l) { if (a.apres === 'soin') { placer(a, 'infirmerie'); a.chem = null; a.etat = 'inter'; } else arrivee(a); } }
    if (a.todo) appelAg(a, ...a.todo);
    if (a.perdu && t > a.perdu) { a.perdu = 0; dit(a, `PC pour ${a.nom}, je ne trouve personne ${au(a.lieu)}. Vous pouvez repréciser le lieu ?`); noter(a.nom, 'Ne trouve personne sur place.', 'al'); Son.alerte(); a.fb = t + 400; }
    if (a.fb && t > a.fb) { a.fb = 0; if (a.etat === 'inter' && !a.chem && !(a.vr && a.vr.ag.includes(a.id) && !a.vr.fini)) retour(a); }
    if (a.role === 'sec' && !a.attend && S.conv?.ag !== a && !a.mission) {
      Plan.agir(a);
    } else if (a.mission && a.etat === 'poste' && !a.attend && S.conv?.ag !== a && !S.reps.some(r => r.k === a.mission && t < Plan.fin(r) && t > Plan.arr(r) - 3600)) finPoste(a);
  }
  Moyens.avancer(dt); Re.avancer(dt); Flux.tic(); Inc.tic(dt); Releves.tic(); Ecrans.demandes();
  const cv = S.conv; if (cv?.et === 'fini' && (!cv.call || cv.call.ack)) { const w = cv.call?.tabl || cv.tabl; if (!w || Object.entries(w).every(([k, v]) => cv.ag.tab[k] === v)) { cv.tf ??= t; if (t - cv.tf > 14) finConv(); } }
  for (const i of [...S.vrais]) majVrai(i);
  // relances des appels laissés sans réponse
  for (const c of [...S.file]) if (t - c.t > 100 * (c.rel + 1)) { c.rel++; if (c.rel < 3) { if (c.ag) { Son.appel(); S.radio.push({ t, canal: c.canal, de: c.ag.nom, x: `PC pour ${c.ag.nom}, vous me recevez ?` }); } else Son.tel(); } else if (c.ag) { S.file = S.file.filter(x => x !== c); c.ag.attend = 0; S.rates++; noter(c.ag.nom, `Appel sans réponse. ${{ depart: 'Parti sans accord du PC.', poste: 'En poste, non signalé.', bilan: 'Attend des instructions.', inter: 'Déjà en intervention.' }[c.sujet] || ''}`, 'al'); c.oui?.(0); } else if (!c.info && c.rel > 5) { S.file = S.file.filter(x => x !== c); S.rates++; if (c.vrai) c.vrai.tard = 1; noter('Téléphone', `${c.tel} a raccroché, sans réponse.`, 'al'); if (c.vrai && !S.fiches.some(f => f.vr === c.vrai)) { c.vrai.fini = t; } } else if (c.info && c.rel > 3) S.file = S.file.filter(x => x !== c); UI.sale = 1; }
  // couverture des spectacles
  for (const r of S.reps) { const la = S.ag.some(a => a.role === 'sec' && a.lieu === r.k && !a.chem && ['poste', 'inter'].includes(a.etat)) ; if (!r.av && t > r.t - 420 && t < r.t && !la) { r.av = 1; const e = S.ag.some(a => a.role === 'sec' && a.dest === r.k && a.chem); if (!e) appelTel('Régie ' + court(r.k), `On démarre dans sept minutes et je n’ai pas de secouriste ${au(r.k)}.`, { info: 1 }); } if (t > r.t && t < r.t + r.d) { r.n += dt; if (la) r.ok += dt; r.la = la; } else if (t >= r.t + r.d && r.n && !r.fin) { r.fin = 1; const c = r.ok / r.n; S.couv.tot++; S.couv.ok += c; noter('Régie', `${court(r.k)} de ${heure(r.t)} : secouriste présent ${Math.round(c * 100)} % du temps.`, c < .8 ? 'al' : ''); } }
  if (t > S.prochain && S.auto !== false && t < S.fin - 900) { if (S.vrais.filter(i => !i.fini && i.genre === 'med').length < Math.max(2, Math.ceil(60 / S.o.fMed))) genererMed(); planifier('med'); }
  if (t > S.prochSecu && S.auto !== false && t < S.fin - 900) { if (S.vrais.filter(i => !i.fini && i.genre === 'secu').length < Math.max(2, Math.ceil(45 / S.o.fSecu))) genererSecu(); planifier('secu');
  }
  if (t > S.prochPl) { S.prochPl = t + ent(120, 420); const R = S.reps.filter(r => t > r.t - 1500 && t < r.t + r.d + 400); if (R.length) { const k = pick(R).k; S.radio.push({ t, canal: k, de: 'Placeur ' + court(k), x: pick(PLACEURS), pl: 1 }); } }
  if (Math.floor(t / 180) !== Math.floor((t - dt) / 180)) for (const a of S.ag) if (a.role === 'sec') { S.tabN++; const T = a.tab; if (T.etat === a.etat && T.lieu === (a.chem ? a.dest : a.lieu) && T.canal === a.canal) S.tabOk++; }
  if (t > S.fin && (!S.vrais.some(i => !i.fini) || t > S.fin + 3600)) UI.fin();
}
function finPoste(a) { appelAg(a, 'retour', `Fin de représentation ${au(a.lieu)}, rien à signaler. Je rentre au PC et je repasse sur Secours.`, { oui: (ok = 1) => { a.mission = null; setCanal(a, 'PC', ok); partir(a, 'pc', MARCHE, 'pc'); }, tabl: { etat: 'route', lieu: 'pc' } }); }

// ---------- Compréhension de ce que dit l'opérateur (clavier ou micro) ----------
function trouverLieu(n) { let b = null, s = 0; for (const [k, l] of Object.entries(LIEUX)) { if (k === 'mystere' && !S.P.s.mystere) continue; const m = norm(l.n + ' ' + (l.c || '')).split(' ').filter(w => w.length > 3 && !['spectacle', 'mystere', 'dernier', 'secret'].includes(w)); const c = m.filter(w => n.includes(w)).length / Math.max(1, new Set(m).size) + (n.includes(norm(l.n)) ? 1 : 0); if (c > s) { s = c; b = k; } } return s >= .34 ? b : null; }
function parler(txt) {
  const n = norm(txt); if (!n || !S) return;
  if (S.prise) { const a = S.ag.find(a => new RegExp('\\b' + norm(a.nom) + '\\b').test(n)); return a ? Re.essai(a) : UI.info('Prise de poste : appelez chaque secouriste par son prénom.'); }
  const cc = S.conv?.call; if (cc?.dit && !cc.ack && /reformul/.test(n)) return Re.reformuler();
  if (cc?.tel && cc.dit && !cc.ack) { if (cc.regie) { const x = /annul/.test(n) ? 'ann' : /(retard|repouss|report|decal)/.test(n) ? 'ret' : /(maintien|maintenir|maintenez|oui)/.test(n) ? 'oui' : 0; if (x) return Re.repondreRegie(x); } const q = /(ou (es|etes|est)|endroit|lieu|voyez|autour|where|donde)/.test(n) ? 'ou' : /(calme|respirez|rassur)/.test(n) ? 'calme' : /(repond|conscien|age|respire)/.test(n) ? 'etat' : /(passe|arrive|quoi|probleme|happen)/.test(n) ? 'quoi' : 0; if (q && Re.question(q)) return; }
  if (S.canal === 'MED' && !S.conv && !S.file.some(f => f.canal === 'MED') && !/(declench|depart|intervention)/.test(n)) return Moyens.causer(txt, n);
  if (/(equipe medicale|medecin)/.test(n) && !/canal/.test(n) && !/\?/.test(txt) && /(pour|envoie|declench|part|depart|intervention|besoin)/.test(n)) { const O = S.fiches.filter(f => !f.clos && f.genre === 'med' && !f.vr?.fini), l = trouverLieu(n), vr = S.conv?.ag?.vr || S.conv?.call?.vrai, f = O.find(f => l && f.lieu === l) || vr && O.find(f => f.vr === vr) || O.find(f => f.id === S.sel) || (O.length === 1 ? O[0] : null); if (S.conv) emettre(S.canal, 'PC', txt.trim(), 1); return Moyens.medecin(f); }
  const cible = S.ag.find(a => new RegExp('\\b' + norm(a.nom) + '\\b').test(n)); let v = S.conv; const dire = () => { emettre(S.canal, 'PC', txt.trim(), 1); };
  if (cible && (!v || v.ag !== cible)) { const w = S.file.find(f => f.ag === cible); if (w) return repondre(w.id); return contacter(cible, S.canal); }
  if (!v) { if (S.file.length && /(ecoute|parlez|allo|bonjour|recu|pour le pc)/.test(n)) return repondre((S.file.find(f => f.canal === S.canal) || S.file[0]).id); dire(); emettre(S.canal, '…', 'Personne ne répond. Commencez par le nom de la personne.'); return UI.tout(); }
  const a = v.ag, c = v.call, i = a?.vr || c?.vrai, ou = trouverLieu(n);
  if (c?.bilan || i?.et === 'bilan') { const moy = /golfette/.test(n) ? 'golf' : /ambulance/.test(n) ? 'amb' : 'pied', k = /(\b15\b|samu|quinze)/.test(n) ? 'samu' : moy !== 'pied' || /(infirmerie)/.test(n) ? 'infirm' : /evacu/.test(n) ? 'samu' : /(soin|sur place|repart)/.test(n) ? 'place' : null; if (k && i && a) { if (c && !c.ack) { c.ack = 1; c.oui?.(); } dire(); if (orienter(i, k, 0, moy)) setTimeout(() => { dit(a, 'Bien reçu, je fais ça.'); UI.tout(); }, 700); return; } }
  if (/(canal|passe[zr]? sur|bascul)/.test(n) && a) { const k = /secours/.test(n) ? 'PC' : /securite/.test(n) ? 'SECU' : /medecin|medical/.test(n) ? 'MED' : /incendie/.test(n) && S.inc ? 'INC' : ou; if (k) { if (v.suite && k === 'PC') return choixPartage(1); if (v.et === 'libre' || v.et === 'fini') { v.et = 'libre'; return ordre(a, 'canal', k); } } }
  if (/repet/.test(n)) return repeter(); if (a?.role === 'sec' && v.et !== 'attente' && (!c || c.ack)) { if (/(pause|repas|manger)/.test(n) && !/\?/.test(txt)) return ordre(a, 'pause'); if (/(reapprovision|materiel|complete[rz]|recharg)/.test(n) && !/\?/.test(txt)) return ordre(a, 'reappro'); if (/(nouveau bilan|refais|refaites|bilan complementaire)/.test(n)) return ordre(a, 'bilan2'); } if (/^(negatif|non)\b/.test(n) && c?.neg && !c.ack) return acquitter(true); if (c && !c.ack && /(recu|compris|copi|ok|d accord|parfait|merci|entendu)/.test(n)) return acquitter();
  if (/(terminé|termine|fin de communication|a plus tard)/.test(n)) { dire(); return finConv(); } dire(); if (!a) return UI.tout();
  if (/(position|ou (es|etes|en es|en etes)|vous etes ou)/.test(n)) { setTimeout(() => { dit(a, phrasePos(a)); UI.tout(); }, 500); return; }
  if (a.role === 'inc' && /(doute|detect|alarme|feu|incendie|fumee|verif|va |allez|rends|rendez)/.test(n) && !/\?/.test(txt)) { const l = Inc.alarmes().filter(s => !s.al.eng && !s.al.vu), k = ou && Inc.site(ou) ? ou : l.length === 1 ? l[0].k : null; if (k) { S.radio = S.radio.filter(m => !(m.moi && m === S.radio.at(-1))); return Inc.ordre(a, k); } }
  if (a.role === 'sec' && /(golfette|ambulance)/.test(n)) { const k = /golfette/.test(n) ? 'golf' : 'amb'; if (Moyens.de(k).et === 'cond') return Moyens.demander(a, k, 1); }
  if (/(intervention|depart|rends|rendez|va |allez|file)/.test(n) && ou) { const f = S.fiches.find(f => !f.clos && f.lieu === ou && !f.eng.includes(a.id)); if (f) { S.conv = null; return engager(a, f); } if (/(poste|spectacle|couvr|remplac)/.test(n) && S.P.s[ou]) return ordre(a, 'couvrir', ou); }
  if (/(poste|spectacle|couvr|remplac)/.test(n) && ou && S.P.s[ou]) return ordre(a, 'couvrir', ou); if (/(rentr|retour|revien).*(pc|secteur|poste)/.test(n)) return ordre(a, 'pc');
  const q = i?.v && i.bil ? [[/(nom|identite|appelle|prenom|age)/, `${i.v.nom} ${i.v.pre}, ${i.v.age} ans.`], [/(tension|pouls|saturation|constante|frequence)/, `Saturation ${i.v.b.spo2}, pouls ${i.v.b.fc}, tension ${i.v.b.ta}, fréquence ${i.v.b.fr}.`], [/(conscien|respir|ventil)/, `${CONSC[i.v.b.c]}, ventilation ${VENT[i.v.b.v].toLowerCase()}.`], [/(allergi|traitement|antecedent)/, i.v.atcd], [/(douleur|mal)/, `Douleur ${i.v.b.eva} sur 10. ${i.v.pl}`]].find(x => x[0].test(n)) : null; if (q) { setTimeout(() => { dit(a, q[1]); UI.tout(); }, 600); return UI.tout(); }
  UI.tout(); const fa = `${phrasePos(a)} ${i?.v ? `Intervention : ${quiDe(i.v)} ${i.dit}.${i.circ} ${i.hist || ''} ${i.bil ? bilanTexte(i.v) : 'Le bilan n’est pas encore fait.'}` : 'Rien à signaler.'} Affluence : ${foule(a)}`;
  const quest = /\?/.test(txt) || /^(combien|quel|quelle|qui|quand|comment|pourquoi|est ce|y a t|avez|as tu|tu as|vous avez)/.test(n), sans = !i && /(combien|monde|foule|affluence|frequentation|allee)/.test(n) ? foule(a) : i?.v && !i.bil ? 'Je vous donne le bilan dès que je l’ai.' : quest ? 'Je n’ai pas l’information. Je me renseigne et je vous rappelle.' : 'Bien reçu.', can = S.canal, info = x => { emettre(can, '…', x); UI.tout(); };
  if (IA.pret()) { const long = setTimeout(() => info('L’IA prépare la réponse. La première peut prendre une minute.'), 5000); IA.radio(a, txt, fa).then(r => { clearTimeout(long); if (!r) info(`Réponse écrite, IA non connectée : ${IA.err || 'réponse vide'}.`); dit(a, r || sans); UI.tout(); }); } else setTimeout(() => { dit(a, sans); UI.tout(); }, 600);
}
