// Moyens du parc, basés à l'infirmerie : golfette, ambulance, équipe médicale. Vitesses et délais : MOYENS dans config.js.
const bas1 = x => x[0].toLowerCase() + x.slice(1);
const VEHIC = { pied: 'à pied', golf: 'en golfette', amb: 'en ambulance' };
const SUITES = [['place', 'Soins sur place'], ['infirm|pied', 'Infirmerie à pied, accompagnée'], ['infirm|golf', 'Infirmerie en golfette'], ['infirm|amb', 'Infirmerie en ambulance'], ['samu', 'Appel du 15 et évacuation']];
const Moyens = {
  init() { S.moy = Object.entries(MOYENS).map(([k, d], n) => ({ k, nom: d.n, et: 'base', x: L('infirmerie').x, y: L('infirmerie').y, lieu: 'infirmerie', chem: null, dest: null, i: null, f: null, cond: null, voix: { idx: 30 + n, sx: 'f' } })); },
  de: k => S.moy.find(m => m.k === k), art: k => k === 'golf' ? 'la golfette' : 'l’ambulance',
  libre(k) { return this.de(k).et === 'base'; }, chauffeur(m) { return S.ag.find(a => a.id === m.cond); },
  min(k, lieu) { const d = MOYENS[k]; return Math.max(1, Math.round((d.prep + Champ.metres(L('infirmerie'), L(lieu)) / d.v) / 60)); },
  // Pour un véhicule : le secouriste va d'abord le chercher à l'infirmerie
  minAvec(k, a, lieu) { return Math.max(1, Math.round(Champ.metres(posNotee(a), L('infirmerie')) / COURSE / 60)) + this.min(k, lieu); },
  reste(m) { return Math.max(1, Math.round(((m.et === 'prep' ? m.tD - S.t : 0) + (m.chem ? (m.chem.at(-1).l - m.pl) * METRE : Champ.metres(m, L(m.dest))) / MOYENS[m.k].v) / 60)); },
  statut(m) { const c = this.chauffeur(m)?.nom, q = c ? ` (${c})` : ''; return m.et === 'base' ? 'À l’infirmerie, disponible' : m.et === 'cond' ? 'Réservée, sans conducteur' : m.et === 'cle' ? `À l’infirmerie, ${c} vient la prendre` : m.et === 'remise' ? 'À l’infirmerie, remise en état' : ['prep', 'aller'].includes(m.et) ? `En route vers ${court(m.dest)}, ${this.reste(m)} min${q}` : m.et === 'place' ? 'Sur place, ' + court(m.lieu) + q : m.et === 'charge' ? `Transporte la victime, infirmerie dans ${this.reste(m)} min${q}` : `Rentre à l’infirmerie, ${this.reste(m)} min${q}`; },
  dire(m, x) { emettre('MED', m.nom, x, 0, m.voix); },
  aller(m, k, et) { m.chem = Champ.chemin(m, L(k)); m.pl = 0; m.dest = k; m.et = et; const c = this.chauffeur(m); if (c) { placer(c, m.lieu); c.x = m.x; c.y = m.y; partir(c, k, MOYENS[m.k].v, 'conduit'); c.etat = 'inter'; c.bord = 1; } },
  rentrer(m, x) {
    if (['base', 'remise', 'retour'].includes(m.et)) return; m.i = m.f = null; if (m.k === 'med') { if (x) this.dire(m, x); if (m.et === 'prep') { m.et = 'base'; m.dest = null; } else this.aller(m, 'infirmerie', 'retour'); return; }
    const c = this.chauffeur(m); if (c) { c.vr = null; dit(c, `Bien reçu, transport annulé${['cle', 'prep'].includes(m.et) ? '.' : `, je ramène ${this.art(m.k)}.`}`); } if (['cond', 'cle', 'prep'].includes(m.et)) { m.et = 'base'; m.dest = m.cond = null; if (c) retour(c); return; } this.aller(m, 'infirmerie', 'retour');
  },
  // Ce que le secouriste refuse, au vu de l'état de la victime
  refus(i, moy) {
    const a = chefDe(i); if (a?.lieu === 'infirmerie' && !a.chem) return 'Nous sommes déjà à l’infirmerie.';
    if (moy === 'pied' && i.sc.g < 3) return 'Négatif, la victime n’est pas en état de marcher. Il me faut un véhicule.';
    if (moy === 'pied' && /appui|jambe/.test(i.v.pl)) return 'Négatif, la victime ne peut pas poser le pied. Il me faut un véhicule.';
    if (moy === 'golf' && i.sc.g < 3) return 'Négatif, la victime doit rester allongée. Il me faut l’ambulance, pas la golfette.'; return '';
  },
  transport(i, k, a) { const m = this.de(k); Object.assign(m, { i, f: null, et: 'cond', dest: a.lieu, tDem: S.t, rap: 0, cond: null }); i.et = 'transp'; i.tT = S.t; noter('PC', `${m.nom} demandée ${au(a.lieu)}, conducteur à désigner.`); },
  // Aucun conducteur attitré : le PC désigne un secouriste, qui passe prendre le véhicule à l'infirmerie
  candidats(m) { return S.ag.filter(a => a.role === 'sec' && !['inter', 'abs', 'pause'].includes(a.tab.etat) && !m.i?.ag.includes(a.id) && !a.conduit).map(a => ({ a, n: this.minAvec(m.k, a, m.dest), sp: a.tab.etat === 'poste' && S.reps.some(r => r.k === a.tab.lieu && S.t > r.t - 900 && S.t < r.t + r.d) })).sort((x, y) => x.n - y.n || x.sp - y.sp).slice(0, 5); },
  demander(a, k, dejaDit) {
    const m = this.de(k); if (m.et !== 'cond') return UI.info(`${m.nom} : ${bas1(this.statut(m))}.`); if (!dejaDit) pcDit(a, `Allez prendre ${this.art(k)} à l’infirmerie, une victime à chercher ${au(m.dest)}.`);
    if (a.role !== 'sec') { dit(a, 'Je suis agent de sécurité, il vous faut un secouriste.'); return UI.tout(); } if (a.conduit || a.etat === 'inter' && a.vr && !a.vr.fini) { dit(a, 'Négatif, je suis déjà en intervention.'); return UI.tout(); }
    const rep = a.etat === 'poste' && S.reps.some(r => r.k === a.lieu && S.t > r.t - 900 && S.t < r.t + r.d), av = a.lieu, n = Math.max(1, Math.round(Champ.metres(a, L('infirmerie')) / COURSE / 60)) + this.min(k, m.dest);
    dit(a, `Bien reçu, je récupère ${this.art(k)}. Auprès de la victime dans ${n} minutes.${rep ? ` Attention, ${court(av)} n’a plus de secouriste.` : ''}`); noter(a.nom, `Va chercher ${this.art(k)} pour ${L(m.dest).n}.`);
    S.file = S.file.filter(x => x.ag !== a); a.attend = 0; a.todo = null; m.cond = a.id; m.et = 'cle'; a.conduit = k; a.vr = m.i; a.gui = null; partir(a, 'infirmerie', COURSE, 'cle'); a.etat = 'inter'; fait({ etat: 'inter', lieu: m.dest }); UI.tout();
  },
  auVolant(a) { UI.sale = 1; if (a.apres !== 'cle') return; const m = this.de(a.conduit); if (m?.cond !== a.id || m.et !== 'cle') return retour(a); m.et = 'prep'; m.tD = S.t + MOYENS[m.k].prep; dit(a, `PC pour ${a.nom}, je suis à l’infirmerie, je prends ${this.art(m.k)}.`); },
  annuler(i) { for (const m of S.moy) if (m.i === i && m.k !== 'med') this.rentrer(m); const a = chefDe(i); if (a) a.bord = 0; },
  medecin(f) {
    const m = this.de('med'); if (!f || f.clos) return UI.info('Ouvrez d’abord une fiche d’intervention.'); if (!f.lieu) return UI.info('Indiquez d’abord le lieu, à l’étape 1.'); if (m.et !== 'base') return UI.info(`Équipe médicale indisponible : ${bas1(this.statut(m))}.`);
    if (!S.conv) S.canal = 'MED'; Object.assign(m, { f: f.id, i: f.vr, et: 'prep', dest: f.lieu, tD: S.t + MOYENS.med.prep, tA: 0, tR: 0 }); f.tM = S.t; emettre('MED', 'PC', `Équipe médicale pour le PC, départ en intervention, ${L(f.lieu).n}. ${MOTIFS[f.motif] || 'Motif à préciser'}.`, 1);
    noter('PC', `Équipe médicale déclenchée pour l’intervention ${f.no}, ${L(f.lieu).n}.`); setTimeout(() => { if (S && m.f === f.id) { this.dire(m, `Bien reçu, médecin et infirmière partent avec la golfette médicale. Arrivée dans ${this.min('med', f.lieu)} minutes.`); UI.tout(); } }, 1200); UI.tout();
  },
  rappeler() { const m = this.de('med'), i = m.i; if (!S.conv) S.canal = 'MED'; emettre('MED', 'PC', 'Équipe médicale, vous pouvez rentrer à l’infirmerie.', 1); if (m.et === 'place' && i && !i.fini && i.sc.g < 3 && i.med) this.dire(m, 'Négatif, la victime a besoin de nous.'); else if (['base', 'retour'].includes(m.et)) this.dire(m, 'Nous y sommes déjà, ou presque.'); else this.rentrer(m, 'Bien reçu, nous rentrons.'); UI.tout(); },
  // Parler librement sur le canal Médecin
  causer(txt, n) {
    const m = this.de('med'), i = m.i; if (/(rentr|retour|annul)/.test(n)) return this.rappeler(); emettre('MED', 'PC', txt.trim(), 1); const st = `${this.statut(m)}.`, x = /(position|ou (es|etes)|temps|delai|arrive|disponible)/.test(n) ? st : i?.med && !i.fini && /(victime|etat|bilan|avis|comment)/.test(n) ? (i.sc.o === 'samu' ? 'État sérieux, il faut une évacuation par le 15.' : 'État rassurant, rien de grave.') : 'Équipe médicale, bien reçu.';
    if (IA.pret()) IA.radio({ nom: 'Médecin du parc', role: 'med' }, txt, `${st} ${i?.v && i.med ? `Victime : ${bilanTexte(i.v)}` : 'Aucune victime examinée en ce moment.'}`).then(r => { if (S) { this.dire(m, r || x); UI.tout(); } }); else setTimeout(() => { if (S) { this.dire(m, x); UI.tout(); } }, 700); UI.tout();
  },
  suivre(f, k) { const m = this.de('med'); if (m.f !== f.id || !['prep', 'aller'].includes(m.et)) return; emettre('MED', 'PC', `Équipe médicale, nouveau lieu : ${L(k).n}.`, 1); this.dire(m, 'Bien reçu, nous y allons.'); if (m.et === 'prep') m.dest = k; else this.aller(m, k, 'aller'); },
  arrive(m) {
    const k = m.dest, c = this.chauffeur(m); m.x = L(k).x; m.y = L(k).y; m.lieu = k; m.chem = null; UI.sale = 1; if (c) { placer(c, k); c.chem = null; c.bord = 0; c.etat = 'inter'; }
    if (m.et === 'retour' || m.et === 'charge') { const ch = m.et === 'charge'; m.et = ch ? 'remise' : 'base'; m.tD = S.t + 150; m.i = m.cond = m.dest = null; if (c) { c.vr = null; appelAg(c, 'rendu', `${m.nom} rendue à l’infirmerie, je suis de nouveau disponible.`, { oui: () => retour(c) }); } return; }
    m.et = 'place'; if (m.k !== 'med') { m.tC = S.t + MOYENS[m.k].charge; if (c) dit(c, `PC pour ${c.nom}, ${this.art(m.k)} est sur place, ${L(k).n}. On installe la victime.`); return; }
    const f = S.fiches.find(x => x.id === m.f), i = m.i = f?.vr; if (!i || !['med', 'maj'].includes(i.genre) || i.lieu !== k || i.fini || ['infirm', 'clot'].includes(i.et)) { m.tR = S.t + 240; this.dire(m, `Équipe médicale ${au(k)}, nous ne trouvons personne. Vous pouvez repréciser le lieu ?`); noter(m.nom, 'Ne trouve personne sur place.', 'al'); return; }
    i.med = S.t; i.manq = 0; m.tA = i.genre === 'med' ? S.t + ent(90, 150) : 0; this.dire(m, `Équipe médicale sur place, ${L(k).n}. Nous prenons la victime en charge.`); noter(m.nom, `Sur place, ${L(k).n}.`);
  },
  avis(m, i) {
    const o = i.sc.o, ok = i.ori === o, x = ok ? 'Nous avons examiné la victime et nous confirmons votre décision.' : o === 'samu' ? 'La victime doit partir à l’hôpital. Appelez le 15 pour une évacuation.' : o === 'infirm' ? `Rien d’inquiétant dans l’immédiat. Transport à l’infirmerie, ${this.refus(i, 'pied') ? 'en golfette' : 'à pied ou en golfette'}.` : 'Des soins sur place suffisent, la victime pourra repartir.';
    appelTel('Équipe médicale', `Avis du médecin. ${x}${i.et === 'attente' ? ' Il nous faut aussi un secouriste.' : ''}`, { canal: 'MED', vrai: i, info: 1, avis: 1 }); noter(m.nom, x);
  },
  avancer(dt) {
    for (const m of S.moy) {
      if (m.et === 'prep' && S.t > m.tD) this.aller(m, m.dest, 'aller'); if (m.et === 'remise' && S.t > m.tD) { m.et = 'base'; UI.sale = 1; }
      if (m.et === 'cond' && !m.rap && S.t - m.tDem > 360) { const a = m.i && chefDe(m.i); if (a && appelAg(a, 'attente', `J’attends toujours ${this.art(m.k)} pour la victime.`, { vrai: m.i })) m.rap = 1; }
      if (m.chem) { m.pl += dt * MOYENS[m.k].v / METRE; const p = surChemin(m.chem, m.pl); m.x = p.x; m.y = p.y; if (m.pl >= m.chem.at(-1).l) this.arrive(m); }
      if (m.et !== 'place') continue; const i = m.i;
      if (m.k === 'med') { if (m.tR && S.t > m.tR) { m.tR = 0; this.rentrer(m, 'Équipe médicale, nous rentrons à l’infirmerie.'); } else if (i && (i.fini || ['infirm', 'clot'].includes(i.et))) this.rentrer(m, 'Équipe médicale, fin de prise en charge, nous rentrons à l’infirmerie.'); else if (m.tA && S.t > m.tA) { m.tA = 0; this.avis(m, i); } continue; }
      const a = i && chefDe(i); if (!a || i.et !== 'transp') { this.rentrer(m); continue; }
      if (S.t > m.tC && !a.chem) { i.et = 'infirm'; dit(a, `PC pour ${a.nom}, victime installée ${m.k === 'golf' ? 'dans la golfette' : 'dans l’ambulance'}, nous partons à l’infirmerie avec ${this.chauffeur(m)?.nom || 'le conducteur'}.`); noter(a.nom, `Transport à l’infirmerie ${VEHIC[m.k]}.`); partir(a, 'infirmerie', MOYENS[m.k].v, 'inter'); a.apres = 'soin'; a.bord = 1; if (S.o.assiste) { noterTab(a, { etat: 'inter', lieu: 'infirmerie' }); const c = this.chauffeur(m); if (c) noterTab(c, { etat: 'inter', lieu: 'infirmerie' }); } this.aller(m, 'infirmerie', 'charge'); UI.sale = 1; }
    }
  },
  // Boutons communs à la fiche et à l'échange radio
  choix(i) { const f = S.fiches.find(x => x.vr === i), sur = i.ori === 'infirm' ? 'infirm|' + i.moy : i.ori; return SUITES.filter(([k]) => !(k === 'samu' && i.amb)).map(([k, t]) => { const v = k.split('|')[1], occ = v && v !== 'pied' && !this.libre(v) && this.de(v).i !== i; return `<button data-or="${i.id}|${k}" class="${sur === k ? 'on' : ''}" ${occ ? 'disabled' : ''}>${t}${occ ? ' (occupée)' : v === 'golf' ? ' (victime assise)' : v === 'amb' ? ' (assise ou allongée)' : ''}</button>`; }).join('') + (f && !i.amb?.t2 ? this.btMed(f) : ''); },
  conducteur(i) { const m = i.et === 'transp' && this.de(i.moy); if (!m) return ''; if (m.et !== 'cond') return `<p class="ver"><b>${esc(m.nom)} :</b> ${esc(bas1(this.statut(m)))}</p>`; return `<h3>Qui va chercher ${this.art(m.k)} ?</h3><p class="dim">À prendre à l’infirmerie. Temps jusqu’à la victime, d’après votre tableau.</p>${this.candidats(m).map(({ a, n, sp }) => `<button class="ch1" data-cond="${a.id}|${m.k}"><span>${pas(a)}<b>${esc(a.nom)}</b><small${sp ? ' class="ora"' : ''}>${esc(resume(a))}${sp ? ', spectacle en cours ou proche' : ''}</small></span><b>${n} min</b></button>`).join('') || '<p class="rou">Aucun secouriste disponible d’après votre tableau.</p>'}`; },
  btMed(f) { const m = this.de('med'); return m.f === f.id && m.et !== 'base' ? `<p class="ver"><b>Équipe médicale :</b> ${esc(bas1(this.statut(m)))}</p>` : m.et === 'base' ? (f.tM ? '' : `<button data-med="${f.id}">Déclencher l’équipe médicale${f.lieu ? `, sur place en ${this.min('med', f.lieu)} min` : ''}</button>`) : `<p class="dim">Équipe médicale indisponible : ${esc(bas1(this.statut(m)))}.</p>`; },
  liste() { const F = ouvertes().filter(f => f.genre !== 'secu' && f.lieu && !f.vr?.fini); return `<h2>Moyens</h2><div>${S.moy.map(m => `<div class="ag"><div class="r sp"><span><i class="pas moy"></i><b>${esc(m.nom)}</b><br><span class="dim">${esc(this.statut(m))}${m.k === 'med' ? '. Canal Médecin' : ''}</span></span>${m.k === 'med' ? `<span class="r">${m.et === 'base' ? F.slice(0, 3).map(f => `<button class="vert" data-med="${f.id}">Envoyer sur la ${f.no}</button>`).join('') : ['prep', 'aller', 'place'].includes(m.et) ? '<button data-rap="med">Rappeler</button>' : ''}</span>` : ''}</div></div>`).join('')}</div>`; }
};
