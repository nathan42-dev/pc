// Sécurité incendie : détection, levée de doute, évacuation, pompiers, onglet et carte.
// Ce que le système affiche (détecteurs, alarmes) est séparé de la réalité (S.inc.feux), que seules les caméras et les équipiers voient.
const TYPES_DET = { opt: ['Détecteur de fumée', 'det'], lin: ['Détecteur de fumée, grand volume', 'det'], th: ['Détecteur de chaleur', 'det'], flm: ['Détecteur de flammes', 'det'], gaz: ['Capteur de gaz', 'cap'], tmp: ['Capteur de température', 'cap'], dm: ['Bouton manuel', 'dm'] };
const ETATS_DET = { ok: ['En veille', 'ver', '#1d8a4f'], al: ['En alarme', 'rou', '#d3122c'], panne: ['En panne', 'ora', '#d98a10'], hs: ['Hors service', 'dim', '#8b938e'] };
const FAUSSES = [ // [local ou type, ce que l'équipier trouve]
  [/gaz/, 'Un brûleur était resté ouvert. J’ai coupé le gaz et j’aère'], [/tmp/, 'La ventilation du local était arrêtée, il fait très chaud. Je l’ai relancée'], [/dm/, 'Quelqu’un a appuyé sur le bouton, sans raison', 'Un enfant a appuyé sur le bouton', 'Le bouton a été heurté par un chariot'],
  [/Cuisine/, 'C’est la vapeur d’une friteuse qui est montée sur le détecteur', 'Un four ouvert trop vite a fait monter la chaleur'], [/scène|Salle, côté|salle$/, 'C’est la machine à fumée du spectacle'], [/flammes/, 'C’est un effet de flammes du spectacle, il est maîtrisé'], [/Loges/, 'C’est la vapeur d’un fer à repasser', 'C’est de la laque, juste sous le détecteur'], [/artisans/, 'C’est la fumée de la forge, le vent l’a rabattue'], [/machinerie/, 'Un moteur a chauffé, ça sent le chaud. Je l’ai arrêté'], [/./, 'Il y a de la poussière sur le détecteur', 'Un insecte est entré dans le détecteur', 'Des travaux ont soulevé de la poussière']
];
const FEUX = [[/électrique/, 'une armoire électrique brûle'], [/machinerie/, 'un moteur brûle'], [/flammes/, 'une fuite a pris feu sur un brûleur'], [/Cuisine/, 'une friteuse est en feu'], [/Réserve|Boutiques/, 'des cartons brûlent'], [/Loges/, 'des costumes brûlent'], [/scène/, 'un rideau brûle'], [/./, 'des matériaux brûlent']];
const FEUX_EXT = ['une poubelle brûle', 'un étalage en bois brûle', 'des bottes de paille brûlent', 'une guirlande électrique a mis le feu à une bâche'];

const Inc = {
  sel: null, dev: null, conf: null,
  // ---------- Mise en place ----------
  init() {
    if (!on('incendie')) { S.inc = null; return; } const I = S.inc = { s: {}, feux: [], hist: [], pan: S.t + ent(50, 110) * 60, prol: 0 }; let no = 0; this.sel = this.dev = this.conf = null;
    for (const [k0, mod] of Object.entries(DETECTION)) {
      const k = k0 === 'triomphe' && S.P.s.mystere ? 'mystere' : k0; if (!L(k)) continue; no++; const r = Cam.alea('i' + k), n = MODELES_DET[mod].length, dec = r() * 6.28, D = MODELES_DET[mod].map(([l, t], i) => { const a = dec + i / n * 6.283, d = 17 + (i % 2) * 9 + r() * 3; return { id: k + i, k, no: String(no).padStart(2, '0') + '-' + String(i + 1).padStart(2, '0'), l, t, dx: Math.cos(a) * d, dy: Math.sin(a) * d, et: 'ok', b: 23 + r() * 7 }; }); I.s[k] = { k, no, D, al: null, ev: null };
    }
    this.planifier(.7);
  },
  planifier(m = 1) { const f = +(S.o.fInc ?? 45); S.prochInc = f ? S.t + f * 60 * m * (.55 + Math.random() * .9) : 1e12; },
  site(k) { return S?.inc?.s[k] || (k === 'triomphe' || k === 'mystere' ? S?.inc?.s.mystere || S?.inc?.s.triomphe : null); }, sites() { return Object.values(S?.inc?.s || {}); },
  tous() { return this.sites().flatMap(s => s.D); }, alarmes() { return this.sites().filter(s => s.al).sort((a, b) => a.al.t0 - b.al.t0); }, d(id) { return this.tous().find(d => d.id === id); },
  tempo: () => (+S.o.tempo || INCENDIE.tempo) * 60, feu(k) { return S?.inc?.feux.find(f => f.k === k && f.et === 'feu'); },
  local(al) { const l = [...new Set(al.devs.map(i => this.d(i).l))]; return l.length ? l.map((x, i) => i ? x[0].toLowerCase() + x.slice(1) : x).join(' et ') : al.ou || 'lieu à préciser'; },
  // Pour la radio : « Les Vikings, local machinerie »
  dit(s) { const al = s.al, l = this.local(al); return `${L(s.k).n}${al.devs.length ? ', ' + l.toLowerCase() : ''}`; },

  // ---------- Déclenchements ----------
  generer(type, k) {
    const libres = this.sites().filter(s => !s.al && !s.ev && !this.feu(s.k)); let s = k ? this.site(k) : null; if (k && (!s || s.al)) return 0; const r = Math.random(); type ||= r < .74 ? 'fausse' : r < .88 ? 'feu' : 'visuel';
    if (type === 'visuel') { const c = libres.filter(x => CAMERAS[x.k] && ['zone', 'resto'].includes(L(x.k).t)); s ||= pick(c); if (!s) return 0; S.inc.feux.push({ id: 'i' + UID++, k: s.k, ext: 1, x: pick(FEUX_EXT), t0: S.t, int: .06, tx: .3 / (ent(6, 10) * 60), et: 'feu' }); return 1; }
    const c = (s ? [s] : libres).flatMap(x => x.D.filter(d => d.et === 'ok' && (type !== 'feu' || TYPES_DET[d.t][1] === 'det'))); if (!c.length) return 0; const d = pick(c);
    if (type === 'feu') { S.inc.feux.push({ id: 'i' + UID++, k: d.k, l: d.l, x: FEUX.find(f => f[0].test(d.l))[1], t0: S.t, int: .05, tx: .3 / (ent(5, 11) * 60), et: 'feu' }); return 1; }
    const F = FAUSSES.find(f => f[0].test(d.t) || f[0].test(d.l)); this.alarme(d, { cause: pick(F.slice(1)) }); return 1;
  },
  alarme(d, o = {}) {
    const s = this.site(d.k); if (d.et === 'hs' || d.et === 'panne') return; d.et = 'al'; d.ta = S.t; UI.sale = 1; noter('Détection incendie', `${L(s.k).n}, ${d.l.toLowerCase()} : ${TYPES_DET[d.t][0].toLowerCase()} ${d.no} en alarme.`, 'al');
    if (s.al) { if (!s.al.devs.includes(d.id)) { s.al.devs.push(d.id); s.al.ack = 0; } } else { this.ouvrir(s, { ...o, devs: [d.id] }); } this.son(1);
  },
  ouvrir(s, o) { s.al = { id: 'a' + UID++, t0: S.t, fin: S.t + this.tempo(), devs: [], ack: 0, ...o }; s.sig = 0; if (this.conf) this.conf = null; },
  // Alerte donnée par le PC, d'après une caméra ou un appel
  alertePC(k, evac) { const s = this.site(k); if (!s) return; if (!s.al) { this.ouvrir(s, { pc: 1, ack: 1, ou: 'signalé par le PC' }); noter('PC', `Alarme incendie donnée par le PC, ${L(s.k).n}.`, 'al'); } if (evac) this.evacuer(s.k, 0); this.sel = s.k; UI.tout(); },

  // ---------- Équipiers ----------
  equipe() { return S.ag.filter(a => a.role === 'inc'); },
  tri(k) { return this.equipe().filter(a => a.tab.etat !== 'abs').map(a => ({ a, m: Champ.metres(posNotee(a), L(k)) })).sort((x, y) => (x.a.tab.etat === 'inter') - (y.a.tab.etat === 'inter') || x.m - y.m); },
  envoyer(a, k) { contacter(a, undefined, () => this.ordre(a, k)); if (etroit()) voir('r'); },
  occupe(a) { const s = a.ss && this.site(a.ss.k); return a.ss ? `Négatif, je suis déjà engagé${a.sx === 'f' ? 'e' : ''} ${au(s.k)}.` : a.gpo ? 'Négatif, je guide les pompiers.' : ''; },
  ordre(a, k) {
    const s = this.site(k); if (!s) return; pcDit(a, s.al ? `Levée de doute, ${this.dit(s)}.` : `Allez vérifier s’il y a un feu, ${L(s.k).n}.`);
    setTimeout(() => { if (!S) return; if (a.role !== 'inc') { dit(a, 'Je ne suis pas équipier incendie.'); return UI.tout(); } const non = this.occupe(a); if (non) { dit(a, non); return UI.tout(); }
      if (!s.al) this.ouvrir(s, { pc: 1, ack: 1, ou: 'vérification demandée' }); const min = Math.max(1, Math.round(Champ.metres(a, L(s.k)) / COURSE / 60)); dit(a, `Bien reçu, levée de doute ${au(s.k)}. J’y suis dans ${min} minute${min > 1 ? 's' : ''}.`); a.ss = { k: s.k, f: 'doute' }; s.al.eng = a.id; s.al.tE ??= S.t; partir(a, s.k, COURSE, 'doute'); noter(a.nom, `Part en levée de doute, ${L(s.k).n}.`); fait({ etat: 'inter', lieu: s.k }); UI.tout(); }, 800); UI.tout();
  },
  verifier(a, id) { const d = this.d(id); contacter(a, undefined, () => { pcDit(a, `Allez remettre en état le ${TYPES_DET[d.t][0].toLowerCase()} ${d.no}, ${L(d.k).n}, ${d.l.toLowerCase()}.`); setTimeout(() => { if (!S) return; const non = this.occupe(a); if (non) dit(a, non); else { dit(a, 'Bien reçu, j’y vais.'); a.ss = { k: d.k, f: 'verif', d: id }; d.rep = a.id; partir(a, d.k, MARCHE, 'doute'); fait({ etat: 'inter', lieu: d.k }); } UI.tout(); }, 800); UI.tout(); }); if (etroit()) voir('r'); },
  arrivee(a) { a.etat = 'inter'; const j = a.ss; if (!j) return retour(a); if (j.f === 'verif') { dit(a, `PC pour ${a.nom}, je suis ${au(j.k)}, je regarde ce détecteur.`); j.fin = S.t + ent(110, 200); } else { const s = this.site(j.k); if (!s.al) { dit(a, 'L’alarme est réarmée et je ne vois rien d’anormal. Je reprends mon secteur.'); return retour(a); } dit(a, `PC pour ${a.nom}, je suis sur place, ${L(s.k).n}. Je cherche.`); s.al.tA ??= S.t; noter(a.nom, `Sur place, ${L(s.k).n}.`); j.fin = S.t + ent(...INCENDIE.levee); } UI.sale = 1; },
  quitte(a) { const s = this.site(a.ss?.k); if (s?.al?.eng === a.id) s.al.eng = null; if (a.ss?.d) { const d = this.d(a.ss.d); if (d) d.rep = 0; } a.ss = null; a.gpo = 0; },
  poste: a => POSTES_INC[(a.idx - 40) % POSTES_INC.length],
  agir(a) {
    const j = a.ss; if (!j?.fin || a.chem) return; const s = this.site(j.k), al = s.al, base = { etat: 'route', lieu: this.poste(a) };
    if (j.f === 'verif') { if (S.t > j.fin) { const d = this.d(j.d); d.et = 'ok'; dit(a, `Le ${TYPES_DET[d.t][0].toLowerCase()} ${d.no} est remis en service. Je reprends mon secteur.`); noter(a.nom, `Remis en service : ${d.no}, ${L(d.k).n}.`); retour(a); } return; }
    if (!al) return retour(a); const F = this.feu(s.k);
    if (!j.rap && S.t > j.fin) {
      const res = !F ? 'faux' : F.int < .38 ? 'petit' : 'grand', x = !F ? `Levée de doute faite. ${al.cause || 'Je ne vois ni feu ni fumée'}. Il n’y a pas de feu, vous pouvez réarmer.` : res === 'petit' ? `Feu confirmé, ${F.x}. Il est encore petit, je l’attaque à l’extincteur.` : `Feu confirmé, ${F.x}, et il y a trop de fumée pour moi ! Faites évacuer et appelez les pompiers.`;
      if (appelAg(a, 'doute', x, { oui: () => { al.su = S.t; al.res = res; noter(a.nom, `Levée de doute, ${L(s.k).n} : ${F ? 'feu confirmé' : 'pas de feu'}.`, F ? 'al' : ''); if (!F) retour(a); }, tabl: F ? undefined : base })) { j.rap = res; al.vu = S.t; if (res === 'petit') { F.ext0 = S.t; F.baisse = F.int / ent(90, 170); F.par = a.nom; } if (F) Son.alerte(); }
    } else if (j.rap === 'petit' && !F && al.res === 'petit' && !j.dit) { if (appelAg(a, 'fin', 'Feu éteint. J’ai aéré et surveillé, il n’y a plus de risque. Vous pouvez réarmer.', { oui: () => { al.res = 'eteint'; retour(a); }, tabl: base })) j.dit = 1; }
    else if (j.rap === 'grand' && al.res === 'eteint') { dit(a, 'Les pompiers ont terminé, je reprends mon secteur.'); retour(a); }
  },

  // ---------- Évacuation ----------
  evacuer(k, auto, tout) {
    const s = this.site(k); if (!s || s.ev) return; if (!s.al) this.ouvrir(s, { pc: 1, ack: 1, ou: tout ? 'évacuation du parc' : 'évacuation demandée par le PC', tout }); const c = Re.enCours(s.k), pub = (Cam.affluence(s.k).pub || 0) > .1; s.ev = { t0: S.t, auto, d: (L(s.k).t === 'spec' ? 210 + (PLACES[s.k] || 2000) / 25 : ent(110, 200)) }; this.conf = null; this.sirene();
    noter(auto ? 'Détection incendie' : 'PC', `Évacuation ${auto ? 'automatique, aucune vérification dans le délai' : 'déclenchée par le PC'}, ${L(s.k).n}.`, 'al');
    if (c) { S.arret = { k: s.k, t: S.t, reste: c.t + c.d - S.t }; Re.deplacer(s.k, () => { c.d = Math.max(60, S.t - c.t); }); Re.decision(`${court(s.k)} arrêté à ${heure(S.t)}, évacuation incendie.`); } if ((c || pub) && !tout) appelTel('Régie ' + court(s.k), 'L’alarme d’évacuation sonne ! J’arrête tout, j’allume la salle et on fait sortir le public.', { info: 1 }); UI.sale = 1;
  },
  evacuerTout() { this.conf = null; for (const s of this.sites()) this.evacuer(s.k, 0, 1); Ecrans.afficher({ m: 'evac' }, ECRANS.map(e => e.id)); noter('PC', 'Évacuation générale du parc.', 'al'); UI.tout(); },
  // Part du public déjà sortie, 0 à 1
  part(k) { const z = Cam.loin?.sc?.[k]?.f; if (Cam.loin) return z?.[2] ? z[2] / 100 : null; const e = this.site(k)?.ev; return e ? Math.min(1, (S.t - e.t0) / e.d * (S.ecr?.[Ecrans.proche(k).id]?.m === 'evac' ? 1.35 : 1)) : null; },
  finEvac(k) { const s = this.site(k); if (!s?.ev || !this.sur(s)) return; s.al.ev = { t: s.ev.t0, auto: s.ev.auto, fin: S.t }; s.ev = null; noter('PC', `Fin de l’évacuation, ${L(s.k).n}. Le public peut revenir.`); UI.tout(); },
  sur: s => ['faux', 'eteint'].includes(s.al?.res) || s.al?.tout && !Inc.feu(s.k),
  rearmer(k) {
    const s = this.site(k), al = s?.al; if (!al || s.ev) return; const ok = this.sur(s), F = this.feu(s.k); for (const i of al.devs) { const d = this.d(i); if (d.et === 'al') d.et = 'ok'; }
    if (al.pomp && !al.pomp.t2 && !F) noter('PC', 'Pompiers prévenus que l’alerte est levée.'); if (!al.tout || F) S.inc.hist.push({ k: s.k, t0: al.t0, t: S.t, ou: this.local(al), pc: al.pc, tE: al.tE, tA: al.tA, vu: al.vu, res: ok ? al.res : 'non', limite: al.fin, ev: al.ev, t18: al.t18, feu: !!al.feu }); noter('PC', `Système réarmé, ${L(s.k).n}${ok ? '' : ', sans vérification'}.`, ok ? '' : 'al'); s.al = null;
    if (!ok && al.devs.length) { const d = this.d(al.devs[0]), c = al.cause; s.re = { t: S.t + ent(35, 70), d: d.id, cause: c }; } UI.tout();
  },

  // ---------- Pompiers ----------
  appeler18(k) {
    const s = this.site(k), al = s?.al; if (!al || al.pomp) return; if (S.conv) finConv(); S.canal = 'TEL'; const conf = ['petit', 'grand'].includes(al.res), v = { idx: 6, sx: 'h' };
    emettre('TEL', 'PC', `Bonjour, PC secours du parc. ${conf ? 'Feu confirmé' : 'Alarme incendie, feu non confirmé'}, ${this.dit(s)}. ${s.ev ? 'L’évacuation est en cours.' : 'Pas d’évacuation pour l’instant.'}`, 1);
    setTimeout(() => { if (!S || s.al !== al || al.pomp) return; if (!conf && !s.ev && !al.pc) emettre('TEL', 'Pompiers', 'Faites d’abord vérifier sur place, et rappelez-nous tout de suite si le feu est confirmé.', 0, v); else { const m = ent(...INCENDIE.pompiers); al.pomp = { t: S.t + m * 60 }; al.t18 = S.t; emettre('TEL', 'Pompiers', `Bien reçu, les engins partent. Arrivée dans ${m} minutes à votre accès secours, faites-nous guider.`, 0, v); noter('Pompiers', `Arrivée prévue à ${heure(al.pomp.t)}, ${L(s.k).n}.`); } UI.tout(); }, 1300); if (etroit()) voir('r'); UI.tout();
  },
  guider(a, k) { contacter(a, undefined, () => { pcDit(a, 'Allez à l’accès secours pour guider les pompiers.'); const non = a.ss ? this.occupe(a) : a.etat === 'inter' && a.vr && !a.vr.fini ? 'Négatif, je suis en intervention.' : ''; if (non) dit(a, non); else { dit(a, 'Bien reçu, j’y vais.'); a.gpo = k; a.vr = null; partir(a, 'acces', COURSE, 'libre'); fait({ etat: 'route', lieu: 'acces' }); } UI.tout(); }); if (etroit()) voir('r'); },
  pompiers(s) {
    const p = s.al.pomp, F = this.feu(s.k); if (!p.la && S.t > p.t) { p.la = S.t; const gu = S.ag.find(a => a.gpo && a.lieu === 'acces' && !a.chem); p.guide = !!gu; p.t2 = S.t + Champ.metres(L('acces'), L(s.k)) / 3.6 + (gu ? 30 : 280); noter('Pompiers', `À l’accès secours, ${gu ? gu.nom + ' les guide' : 'personne pour les guider'}.`, gu ? '' : 'al'); if (gu) { dit(gu, `Les pompiers sont là, je les emmène ${au(s.k)}.`); gu.gpo = 0; partir(gu, s.k, 3.6, 'libre'); p.gu = gu.id; } else appelTel('Pompiers', 'On est à votre accès secours et il n’y a personne pour nous guider.', { info: 1 }); }
    if (p.t2 && !p.tr && S.t > p.t2) { p.tr = S.t; noter('Pompiers', `Sur place, ${L(s.k).n}.`); const gu = S.ag.find(a => a.id === p.gu); if (gu && !gu.chem && gu.etat === 'libre') retour(gu); if (F) { F.baisse = F.int / (120 + F.int * 420); F.par = 'Pompiers'; } }
    if (p.tr && !F && !p.fin && S.t > p.tr + 90) { p.fin = S.t; appelTel('Chef des pompiers', s.al.feu ? 'Le feu est éteint, on a tout vérifié. Vous pouvez arrêter l’évacuation et réarmer.' : 'On a fait le tour, il n’y a pas de feu. Vous pouvez réarmer.', { info: 1, oui: () => { if (s.al) { s.al.res = s.al.feu ? 'eteint' : 'faux'; s.al.vu ??= S.t; } } }); } if (p.fin && S.t > p.fin + 420 && !this.sur(s)) s.al.res = 'eteint';
  },

  // ---------- À chaque pas de temps ----------
  tic(dt) {
    const I = S.inc; if (!I) return; const t = S.t;
    if (t > S.prochInc && S.auto !== false && t < S.fin - 1500) { if (this.alarmes().length < 2 && I.feux.filter(f => f.et === 'feu').length < 2) this.generer(); this.planifier(); }
    if (t > I.pan && S.auto !== false) { I.pan = t + ent(90, 200) * 60; const d = pick(this.tous().filter(d => d.et === 'ok')); if (d && +S.o.fInc) { d.et = 'panne'; Son.ok(); noter('Détection incendie', `${TYPES_DET[d.t][0]} ${d.no} en panne, ${L(d.k).n}, ${d.l.toLowerCase()}.`, 'al'); UI.sale = 1; } }
    for (const f of I.feux) {
      if (f.et !== 'feu') continue; f.int = Math.min(1, f.int + (f.baisse ? -f.baisse : f.tx) * dt); if (f.int <= .01) { f.et = 'eteint'; f.tf = t; noter(f.par || 'Incendie', `Feu éteint, ${L(f.k).n}.`); UI.sale = 1; continue; } if (f.baisse) continue; const s = this.site(f.k); if (s.al) s.al.feu = 1;
      const lib = s.D.filter(d => d.et === 'ok'); if (!f.ext) { const D = lib.filter(d => d.l === f.l && TYPES_DET[d.t][1] === 'det'); if (f.int > .08 && D.length && !f.d1) { f.d1 = 1; this.alarme(D[0]); s.al.feu = 1; } if (f.int > .34 && !f.d2) { f.d2 = 1; const d = lib.find(d => TYPES_DET[d.t][1] === 'det'); if (d) { this.alarme(d); s.al.feu = 1; } } }
      // Personne n'a réagi : un témoin téléphone ou appuie sur un bouton
      if (f.int > .42 && !f.tem) { f.tem = 1; if (!s.al) { const b = lib.find(d => d.t === 'dm'); if (b && Math.random() < .5) { this.alarme(b); s.al.feu = 1; } else appelTel(court(s.k), `Il y a de la fumée ${au(s.k)}, ${f.x} ! Il faut quelqu’un tout de suite !`, { info: 1, oui: () => { if (!s.al) s.sig = S.t; } }); } }
      if (f.int > .72 && !f.vic && (this.part(s.k) ?? 0) < .8) { f.vic = 1; const m = SCM.find(x => x.m === 'respi' && x.ou === 'spec'); alerter(creerVrai(s.k, { ...m, dit: ['tousse beaucoup après avoir respiré de la fumée'], pl: ['A respiré de la fumée pendant plusieurs minutes, gorge irritée.'], p: undefined }), `Quelqu’un a respiré de la fumée, ici ${au(s.k)}. Vous pouvez envoyer un secouriste ?`, 1); }
      if (f.int >= 1 && !s.al?.pomp) { if (!s.al) { this.ouvrir(s, { pc: 0, ou: 'feu signalé par des témoins' }); s.al.feu = 1; } s.al.pomp = { t: t + ent(...INCENDIE.pompiers) * 60 }; noter('Pompiers', `Appelés par un témoin pour un feu ${au(s.k)}.`, 'al'); }
    }
    for (const s of Object.values(I.s)) {
      if (s.re && t > s.re.t) { const q = s.re; s.re = null; const d = this.d(q.d); if (!s.al && d.et === 'ok') this.alarme(d, { cause: q.cause }); }
      const al = s.al, ev = s.ev; if (al) { if (this.feu(s.k)) al.feu = 1; if (!al.vu && !ev && t > al.fin) this.evacuer(s.k, 1); if (al.pomp) this.pompiers(s); }
      if (ev) { if (!ev.fini && this.part(s.k) >= 1) { ev.fini = t; if (!al?.tout) appelTel(L(s.k).t === 'spec' ? 'Placeur ' + court(s.k) : 'Responsable, ' + court(s.k), `Évacuation terminée ${au(s.k)}. Tout le monde est dehors, personne ne manque à l’appel.`, { info: 1 }); else UI.sale = 1; } for (const r of S.reps) if (r.k === s.k && r.t > t && r.t - t < 120) { Re.deplacer(r.k, () => { r.t += 600; r.av = 0; }); noter('Régie', `${court(r.k)} retardé à ${heure(r.t)}, évacuation incendie en cours.`); } }
    }
    for (const a of S.ag) if (a.role === 'inc') this.agir(a); this.son();
  },
  valeur(d) { const f = this.feu(d.k), al = d.et === 'al'; if (d.t === 'gaz') return (al ? 22 : 0) + ' %'; return Math.round(d.b + 2 * Math.sin(S.t / 1900 + d.b) + (f && !f.ext && f.l === d.l ? f.int * 130 : al ? 41 : 0)) + ' °C'; },
  son(force) { const n = performance.now(); if (!force && (n < (this.ts || 0) || !this.alarmes().some(s => !s.al.ack))) return; this.ts = n + 3200; for (const x of [0, .22, .44]) Son.n(1900, x, .13, .022, 'square'); },
  sirene() { for (let i = 0; i < 9; i++) { Son.n(554, i * .5, .1, .05, 'triangle'); Son.n(440, i * .5 + .1, .4, .05, 'triangle'); } },

  // ---------- Consigne du bandeau ----------
  consigne() {
    if (!S.inc) return null; const v = k => ({ inc: k, b: 'Ouvrir' }), A = this.alarmes().filter(s => !s.al.tout);
    for (const s of A) { const al = s.al, n = court(s.k); if (al.res === 'grand' && !s.ev) return ['u', `Feu confirmé, ${n} : déclenchez l’évacuation.`, v(s.k)]; if (al.res === 'grand' && !al.pomp) return ['u', `Feu confirmé, ${n} : appelez les pompiers.`, v(s.k)]; }
    for (const s of A) { const al = s.al; if (!al.eng && !al.vu && !al.pomp?.la) return ['u', `Alarme incendie, ${this.dit(s)} : envoyez un équipier.${s.ev ? '' : ` Évacuation dans ${duree(al.fin - S.t)}.`}`, v(s.k)]; }
    for (const s of A) if (s.al.pomp && !s.al.pomp.la && !S.ag.some(a => a.gpo)) return ['u', `Pompiers à ${heure(s.al.pomp.t)} : envoyez quelqu’un les guider.`, v(s.k)];
    const g = this.sites().find(s => s.sig && !s.al); if (g) return ['u', `Fumée signalée, ${court(g.k)} : donnez l’alarme incendie.`, v(g.k)];
    for (const s of A) if (this.sur(s)) return ['', s.ev ? `${court(s.k)} : le danger est écarté, vous pouvez arrêter l’évacuation.` : `${court(s.k)} : vous pouvez réarmer le système incendie.`, v(s.k)]; return null;
  },
  bandeau() {
    const b = $('balf'), A = this.alarmes().filter(s => !s.al.tout), E = this.sites().filter(s => s.ev); b.hidden = !A.length && !E.length; $('app').classList.toggle('fe', this.couche()); if (b.hidden) return; const s = A.find(s => !s.al.vu && !s.ev) || A[0] || E[0]; b.dataset.inc = s.k; b.classList.toggle('cli', !s.al.vu || s.al.res === 'grand');
    b.textContent = E.length > 3 ? 'Évacuation du parc' : `${s.ev ? 'Évacuation' : s.al.res === 'faux' || s.al.res === 'eteint' ? 'À réarmer' : s.al.feu && s.al.su ? 'Feu' : 'Alarme feu'} : ${court(s.k)}${!s.ev && !s.al.vu ? ', ' + this.reste(s) : ''}${A.length > 1 ? ` (+${A.length - 1})` : ''}`;
  },
  reste(s) { const r = Math.max(0, Math.ceil(s.al.fin - S.t)); return Math.floor(r / 60) + ' min ' + String(r % 60).padStart(2, '0'); },

  // ---------- Onglet ----------
  phase(s) { const al = s.al; if (!al) { const p = s.D.filter(d => d.et !== 'ok').length; return s.sig ? ['Fumée signalée', 'rou'] : p ? [`${p} élément${p > 1 ? 's' : ''} à revoir`, 'ora'] : ['En veille', 'ver']; } if (s.ev) return [s.ev.fini ? 'Évacué' : 'Évacuation en cours', 'rou']; return { faux: ['Pas de feu, à réarmer', 'ora'], eteint: ['Feu éteint, à réarmer', 'ora'], petit: ['Feu attaqué à l’extincteur', 'rou'], grand: ['Feu confirmé', 'rou'] }[al.res] || (al.eng ? ['Équipier envoyé', 'ora'] : ['Alarme, personne envoyé', 'rou']); },
  pan() {
    if (!S.inc) return '<h2>Incendie</h2><p>La sécurité incendie est coupée. Activez-la dans Réglages, partie Réalisme, puis démarrez un nouveau service.</p>';
    const s = this.sel && this.site(this.sel); if (s) return this.fiche(s); const T = this.tous(), N = e => T.filter(d => d.et === e).length, A = this.alarmes(), li = s => { const [x, c] = this.phase(s); return `<button class="inl" data-ins="${s.k}"><i class="${c}"></i><span><b>${esc(L(s.k).n)}</b><small>${s.D.length} éléments</small></span><span class="${c}">${x}</span></button>`; }, Z = this.sites(), gr = (t, f) => { const l = Z.filter(s => f(L(s.k).t)); return `<h3>${t}</h3><div>${l.map(li).join('')}</div>`; }, nev = Z.filter(s => s.ev).length, P = T.filter(d => ['panne', 'hs'].includes(d.et));
    return `<div class="r sp"><h2>Sécurité incendie</h2></div><div class="ch ch3"><div><b class="${N('al') ? 'rou' : ''}">${N('al')}</b>en alarme</div><div><b class="${N('panne') ? 'ora' : ''}">${N('panne')}</b>en panne</div><div><b>${N('hs')}</b>hors service, sur ${T.length}</div></div>
    ${A.filter(s => !s.al.tout).map(s => { const [x, c] = this.phase(s); return `<button class="k inc" data-ins="${s.k}"><b>${esc(L(s.k).n)}</b><span>${esc(this.local(s.al))}, à ${heure(s.al.t0)}</span><span class="${c}">${x}${!s.al.vu && !s.ev ? `. Évacuation dans <em data-tps="${s.k}"></em>` : ''}</span></button>`; }).join('') || '<p class="dim">Aucune alarme. Touchez un lieu, ici ou sur la carte, pour voir ses détecteurs.</p>'}
    ${P.length ? `<h3>À remettre en état</h3>${P.map(d => this.ligne(d, 1)).join('')}` : ''}
    <h3>Équipiers incendie</h3>${this.equipe().map(a => `<div class="r sp li"><span>${pas(a)}<b>${esc(a.nom)}</b><small>${esc(resume(a))}</small></span><button data-app="${a.id}">Appeler</button></div>`).join('')}
    ${gr('Spectacles', t => t === 'spec')}${gr('Restaurants', t => t === 'resto')}${gr('Parcours, villages et bâtiments', t => !['spec', 'resto'].includes(t))}
    ${S.inc.hist.length ? `<h3>Alarmes traitées</h3>${[...S.inc.hist].reverse().slice(0, 12).map(h => `<p class="jl"><span class="dim">${heure(h.t0)}</span> <b>${esc(court(h.k))}</b> ${esc(h.ou)} : ${this.RES[h.res]}${h.ev ? h.ev.auto ? ', évacuation automatique' : ', évacuation' : ''}.</p>`).join('')}` : ''}
    <h3>Tout le parc</h3>${nev > 3 ? `<button data-ina="finTout">Arrêter l’évacuation du parc</button>` : this.conf === 'tout' ? '<p class="rou">Toutes les sirènes vont sonner et tous les spectacles vont s’arrêter.</p><div class="r"><button class="pri" data-ina="tout">Confirmer l’évacuation du parc</button><button data-ina="non">Annuler</button></div>' : '<button data-ina="conf|tout">Évacuer tout le parc</button>'}<p class="dim pt">Installation fictive. Lieux et détecteurs se modifient dans js/config.js.</p>`;
  },
  RES: { faux: 'pas de feu', eteint: 'feu éteint', non: 'réarmé sans vérification' },
  ligne(d, lieu) { const [n, c] = ETATS_DET[d.et], cap = TYPES_DET[d.t][1] === 'cap', q = this.equipe().find(a => a.id === d.rep); return `<div class="ind ${this.dev === d.id ? 'o' : ''}"><i class="f-${TYPES_DET[d.t][1]} e-${d.et}"></i><span><b>${esc(lieu ? court(d.k) + ', ' + d.l.toLowerCase() : d.l)}</b><small>${TYPES_DET[d.t][0]} ${d.no}${cap ? `, <em data-val="${d.id}"></em>` : ''}</small></span><span class="${c}">${d.et === 'panne' && q ? 'Réparation' : n}</span>${d.et === 'panne' ? q ? '' : `<button data-ina="rep|${d.id}">Réparer</button>` : d.et === 'al' ? '' : `<button data-ina="hs|${d.id}">${d.et === 'hs' ? 'Remettre' : 'Couper'}</button>`}</div>`; },
  fiche(s) {
    const al = s.al, [x, c] = this.phase(s), F = this.conf === s.k, t = this.tri(s.k), eq = S.ag.find(a => a.id === al?.eng), b = []; let h = `<h2>${esc(L(s.k).n)}</h2><div class="r inh"><button data-ins="">Tous les lieux</button><button data-ina="carte|${s.k}">Carte</button><button data-vc="${s.k}">Caméra</button></div><b class="${c}">${x}</b>`;
    const evac = F ? `<p class="rou">Les sirènes vont sonner${L(s.k).t === 'spec' ? ' et le spectacle va s’arrêter' : ''}. Confirmez-vous ?</p><div class="r"><button class="pri gros" data-ina="evac|${s.k}">Oui, évacuer</button><button data-ina="non">Annuler</button></div>` : `<button class="pri" data-ina="conf|${s.k}">Déclencher l’évacuation</button>`;
    if (!al) h += `<section class="bl"><h3>Vous voyez de la fumée ou un feu ?</h3><button class="vert" data-ina="alerte|${s.k}">Donner l’alarme et envoyer un équipier</button>${evac}</section>`;
    else {
      h += `<section class="bl inb ${c}">${al.devs.length || al.ou ? `<p><b>${esc(this.local(al))}</b><br><span class="dim">${al.devs.length ? al.devs.map(i => TYPES_DET[this.d(i).t][0] + ' ' + this.d(i).no).join(', ') + ', ' : ''}à ${heure(al.t0)}</span></p>` : ''}${!al.vu && !s.ev ? `<p class="n rou" style="font-size:22px;font-weight:700">Évacuation dans <em data-tps="${s.k}"></em></p>` : ''}${s.ev ? `<p>${s.ev.fini ? `Tout le monde est dehors depuis ${heure(s.ev.fini)}.` : `Public sorti : <em data-evp="${s.k}"></em>`}</p>` : ''}
      ${al.ack ? '' : `<button data-ina="ack|${s.k}">Couper le bip</button>`}${!al.vu && !s.ev && eq && !al.pro ? `<button data-ina="prol|${s.k}">Prolonger de 3 minutes, équipier en route</button>` : ''}</section>`;
      if (this.sur(s)) h += `<button class="gros vert" data-ina="${s.ev ? 'fin' : 'rearm'}|${s.k}">${s.ev ? 'Arrêter l’évacuation' : 'Réarmer le système'}</button>`;
      else {
        h += eq ? `<p>${pas(eq)}<b>${esc(eq.nom)}</b> ${al.res ? 'est sur place.' : al.tA ? 'cherche sur place et va vous appeler.' : 'est en route et vous appellera.'}</p>` : `<h3>Envoyer un équipier vérifier</h3><div class="pile">${t.map(({ a, m }) => `<button class="ch1" data-ino="${a.id}|${s.k}"><span>${pas(a)}<b>${esc(a.nom)}</b><small>${esc(resume(a))}</small></span><b>${Math.max(1, Math.round(m / COURSE / 60))} min</b></button>`).join('')}</div>`;
        if (!s.ev) h += evac; if (al.pomp) h += `<p class="ora"><b>${al.pomp.tr ? 'Pompiers sur place.' : al.pomp.la ? 'Pompiers dans le parc.' : `Pompiers à ${heure(al.pomp.t)}.`}</b></p>${al.pomp.la || S.ag.some(a => a.gpo) ? '' : S.ag.filter(a => ['secu', 'inc'].includes(a.role) && a.tab.etat !== 'inter').map(a => ({ a, m: Champ.metres(posNotee(a), L('acces')) })).sort((x, y) => x.m - y.m).slice(0, 3).map(({ a }) => `<button data-ina="gui|${s.k}|${a.id}">${esc(a.nom)} guide les pompiers</button>`).join('')}`; else h += `<button data-ina="18|${s.k}">Appeler les pompiers (18)</button>`;
      }
      const e = Ecrans.proche(s.k); if ((s.ev || ['petit', 'grand'].includes(al.res)) && !['evac', 'eviter'].includes(S.ecr[e.id]?.m)) h += `<button data-ina="ecr|${s.k}">Afficher « Zone à éviter » sur les écrans voisins</button>`; if (!this.sur(s) && !s.ev) h += `<button data-ina="rearm|${s.k}">Réarmer sans attendre la vérification</button>`;
    }
    return h + `<h3>Détecteurs, capteurs et boutons</h3><div>${s.D.map(d => this.ligne(d)).join('')}</div>`;
  },
  // Valeurs qui bougent sans refaire l'onglet
  vif(p) { if (!S.inc) return; const m = (e, x) => { if (e.textContent !== x) e.textContent = x; }; for (const e of p.querySelectorAll('[data-tps]')) { const s = this.site(e.dataset.tps); if (s?.al) m(e, this.reste(s)); } for (const e of p.querySelectorAll('[data-evp]')) m(e, Math.floor((this.part(e.dataset.evp) || 0) * 100) + '\u00a0%'); for (const e of p.querySelectorAll('[data-val]')) m(e, this.valeur(this.d(e.dataset.val))); },
  ouvrirLieu(k, dev) { const s = this.site(k); if (!s) return UI.info('Aucun détecteur à cet endroit.'); this.sel = s.k; this.dev = dev || null; this.conf = null; voir('inc'); $('pan').scrollTop = 0; if (dev) $('pan').querySelector('.ind.o')?.scrollIntoView({ block: 'center' }); },
  clic(d) {
    if (d.inc !== undefined) { this.ouvrirLieu(d.inc); return 1; } if ('ins' in d) { this.sel = d.ins || null; this.dev = this.conf = null; if (d.ins) this.montrer(d.ins); UI.tout(); $('pan').scrollTop = 0; return 1; } if (d.ino) { const [a, k] = d.ino.split('|'); this.envoyer(S.ag.find(x => x.id === a), k); return 1; } if (!d.ina) return 0; const [o, k, q] = d.ina.split('|'), s = this.site(k);
    ({ ack: () => { s.al.ack = 1; }, prol: () => { s.al.pro = 1; s.al.fin += 180; S.inc.prol++; noter('PC', `Délai avant évacuation prolongé de 3 minutes, ${L(s.k).n}.`); }, conf: () => { this.conf = k; }, non: () => { this.conf = null; }, evac: () => this.evacuer(k, 0), alerte: () => this.alertePC(k), fin: () => this.finEvac(k), rearm: () => this.rearmer(k), 18: () => this.appeler18(k), gui: () => this.guider(S.ag.find(a => a.id === q), k), carte: () => { $('app').dataset.cen = 'carte'; this.montrer(k); }, tout: () => this.evacuerTout(),
      finTout: () => { for (const s of this.sites()) if (s.ev && this.sur(s)) { s.ev = null; if (s.al?.tout) { for (const i of s.al.devs) this.d(i).et = 'ok'; s.al = null; } } Ecrans.retirer(ECRANS.filter(e => S.ecr[e.id]?.m === 'evac').map(e => e.id)); noter('PC', 'Fin de l’évacuation du parc.'); }, ecr: () => Ecrans.afficher({ m: 'eviter', k: s.k }, [...ECRANS].sort((a, b) => Math.hypot(L(a.l).x - L(k).x, L(a.l).y - L(k).y) - Math.hypot(L(b.l).x - L(k).x, L(b.l).y - L(k).y)).slice(0, 2).map(e => e.id)),
      hs: () => { const e = this.d(k); e.et = e.et === 'hs' ? 'ok' : 'hs'; noter('PC', `${TYPES_DET[e.t][0]} ${e.no} ${e.et === 'hs' ? 'mis hors service' : 'remis en service'}, ${L(e.k).n}.`, e.et === 'hs' ? 'al' : ''); }, rep: () => { const e = this.d(k), a = this.tri(e.k).find(x => !x.a.ss && !x.a.gpo && x.a.tab.etat !== 'inter')?.a; a ? this.verifier(a, k) : UI.info('Aucun équipier incendie disponible pour l’instant.'); } }[o])?.(); UI.tout(); return 1;
  },

  // ---------- Carte ----------
  couche: () => !!S?.inc && jeu && tab === 'inc' && (innerWidth > 1120 || $('app').dataset.v === 'inc'),
  montrer(k) { const p = L(k); vue.z = Math.max(vue.z, 1.7); vue.x = p.x; vue.y = p.y; vue.borne(); },
  carte(c, V, pi, txt, T) {
    const z = V.z, cli = Math.floor(T * 2.5) % 2, o = V.E({ x: 0, y: 0 }); c.fillStyle = Apparence.k === 'nuit' ? 'rgba(12,15,17,.35)' : 'rgba(255,255,255,.42)'; c.fillRect(o.x, o.y, 1485 * z, 2070 * z);
    for (const s of this.sites()) { const e = V.E(L(s.k)), al = s.al, r = 33 * z, [, cl] = this.phase(s), co = { rou: '#d3122c', ora: '#d98a10', ver: '#1d8a4f' }[cl]; if (e.x < -80 || e.y < -80 || e.x > V.w + 80 || e.y > V.h + 80) continue;
      c.globalAlpha = al ? .3 : .13; c.fillStyle = co; c.beginPath(); c.arc(e.x, e.y, r, 0, 7); c.fill(); c.globalAlpha = 1; c.lineWidth = this.sel === s.k ? 3 : 1.5; c.strokeStyle = this.sel === s.k ? '#1b56b0' : co; c.stroke(); if (al && !al.vu && cli) { c.lineWidth = 5; c.strokeStyle = '#d3122c'; c.beginPath(); c.arc(e.x, e.y, r + 5, 0, 7); c.stroke(); }
      const g = Math.max(2, Math.min(9, 6 * z)); for (const d of s.D) { const x = e.x + d.dx * z, y = e.y + d.dy * z, f = TYPES_DET[d.t][1], a = d.et === 'al'; c.fillStyle = a && cli ? '#ff6b7b' : ETATS_DET[d.et][2]; c.strokeStyle = this.dev === d.id ? '#ffd84a' : '#fff'; c.lineWidth = this.dev === d.id ? 3 : z > .8 ? 1.5 : .7; c.beginPath(); const q = a ? g * 1.35 : g; if (f === 'det') c.arc(x, y, q, 0, 7); else if (f === 'dm') c.rect(x - q * .9, y - q * .9, q * 1.8, q * 1.8); else { c.moveTo(x, y - q * 1.25); c.lineTo(x + q * 1.25, y); c.lineTo(x, y + q * 1.25); c.lineTo(x - q * 1.25, y); c.closePath(); } c.fill(); c.stroke(); if (z > 1.1) { c.fillStyle = '#fff'; c.font = `700 ${Math.round(q * 1.25)}px system-ui,sans-serif`; c.fillText({ opt: 'F', lin: 'F', th: 'C', flm: 'f', gaz: 'G', tmp: 'T', dm: '!' }[d.t], x, y + .5); pi.push({ x, y, ind: d.id, k: s.k }); } }
      pi.push({ ...e, ins: s.k }); if (z > .62 || al || this.sel === s.k) txt(court(s.k), e.x, e.y - r - 10, 14); if (al) txt(this.phase(s)[0], e.x, e.y + r + 11, 13, 700, '#b80f2a'); }
    for (const a of S.ag) { if (a.role !== 'inc' && !a.gpo) continue; const p = posNotee(a), e = V.E(p), im = !['route', 'inter'].includes(a.tab.etat); c.font = '700 14px "Sofia Sans Semi Condensed",system-ui,sans-serif'; const W = c.measureText(a.nom).width + 16, Y = im ? e.y + 33 * z + 20 : e.y - 12; c.fillStyle = a.role === 'inc' ? '#b4530f' : '#1b56b0'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.roundRect(e.x - W / 2, Y, W, 23, 4); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillText(a.nom, e.x, Y + 12); pi.unshift({ x: e.x, y: Y + 11, a }); }
  },
  // Rappel sur la carte ordinaire
  repere(c, V, pi, T) { for (const s of this.alarmes()) { if (s.al.tout) continue; const e = V.E(L(s.k)), x = e.x + 22, y = e.y - 2; c.fillStyle = Math.floor(T * 2.5) % 2 ? '#d3122c' : '#ff7a1a'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 15); c.bezierCurveTo(x + 13, y - 4, x + 11, y + 11, x, y + 11); c.bezierCurveTo(x - 11, y + 11, x - 11, y - 1, x - 4, y - 5); c.bezierCurveTo(x - 3, y - 9, x - 2, y - 11, x, y - 15); c.fill(); c.stroke(); pi.unshift({ x, y, ins: s.k }); } },

  // ---------- Image des caméras ----------
  vu(k) { const f = this.feu(k), s = this.site(k); if (!f && !s?.ev && !s?.al?.pomp?.tr) return null; const i = f ? f.ext ? f.int : Math.max(0, (f.int - .3) / .7) : 0; return [Math.round(i * 100), f?.ext ? 1 : 0, Math.round((this.part(k) || 0) * 100), s?.al?.pomp?.tr ? 1 : 0]; },
  // Fumée et flammes par-dessus l'image, placées dans la scène
  fumee(c, G, C, f, T, nuit) {
    const i = f[0] / 100; if (i < .04) return; const e = f[1], x0 = e ? C.ix + 6.4 : C.ix - 5, z0 = e ? C.iz + 5.5 : C.iz + 19, y0 = e ? .5 : 3.4, G0 = e ? 1 : 1.9; c.save();
    const halo = (p, r, a, b) => { const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); };
    const n = Math.round(22 + i * 26); for (let j = n - 1; j >= 0; j--) { const a = (T * .11 + j * .618) % 1, q = Math.sin(j * 12.9) * .5, x = x0 + (q * .9 + a * (2.4 + q) + Math.sin(T * .7 + j) * .25 * a) * G0, y = y0 + a * (3.6 + 9 * i) * G0, p = G.P(x, y, z0 + q); if (!p) continue; const s = Math.round((118 - 62 * i + 60 * a + (j % 5) * 7) * (1 - nuit * .55)), o = Math.sin(Math.min(1, a * 4) * 1.57) * (1 - a) * (.5 + .4 * i); halo(p, p[2] * (.45 + a * 2.1) * (.7 + i * .8) * G0, `rgba(${s},${s},${s + 3},${o.toFixed(3)})`, `rgba(${s},${s},${s + 3},0)`); }
    if (e || i > .35) { c.globalCompositeOperation = 'lighter'; const h = (e ? .5 : .3) + i * 2.1, m = 9 + Math.round(i * 12); for (let j = 0; j < m; j++) { const a = (T * 1.25 + j * .618) % 1, q = Math.sin(j * 7.7), p = G.P(x0 + q * (.22 + .8 * i) * (1 - a * .6), y0 - .25 + a * h * G0, z0 - .1); if (!p) continue; halo(p, p[2] * (.24 + .4 * i) * (1.15 - a) * G0, `rgba(255,${Math.round(190 - 120 * a)},${Math.round(70 - 60 * a)},${(.75 * (1 - a)).toFixed(3)})`, 'rgba(255,80,10,0)'); } const p = G.P(x0, y0 + .4, z0); if (p) halo(p, p[2] * (1.2 + 3 * i) * G0, `rgba(255,140,50,${(.1 + .16 * nuit).toFixed(3)})`, 'rgba(255,120,40,0)'); }
    c.restore();
  },

  // ---------- Compte rendu ----------
  bilan() { const H = [...S.inc?.hist || [], ...this.alarmes().filter(s => !s.al.tout).map(s => ({ k: s.k, t0: s.al.t0, ou: this.local(s.al), tE: s.al.tE, tA: s.al.tA, vu: s.al.vu, res: s.al.res || 'encours', limite: s.al.fin, ev: s.ev ? { auto: s.ev.auto, t: s.ev.t0 } : s.al.ev, t18: s.al.t18 }))].sort((a, b) => a.t0 - b.t0); return { H, ok: H.filter(h => h.vu && h.vu <= h.limite).length, ev: H.filter(h => h.ev).length, auto: H.filter(h => h.ev?.auto).length }; },
  mots(h) { return `${heure(h.t0)} ${L(h.k).n}, ${h.ou.toLowerCase()} : ${{ ...this.RES, encours: 'non terminée', petit: 'feu en cours', grand: 'feu en cours' }[h.res]}. ${h.tE ? `Équipier parti à ${heure(h.tE)}` : 'Aucun équipier envoyé'}${h.vu ? `, vérifié à ${heure(h.vu)}` : ''}${h.ev ? `, évacuation ${h.ev.auto ? 'automatique' : 'déclenchée par le PC'} à ${heure(h.ev.t)}` : ''}${h.t18 ? `, pompiers appelés à ${heure(h.t18)}` : ''}.`; }
};
