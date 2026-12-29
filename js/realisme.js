// Réalisme : prise de poste, radio imparfaite, bilans évolutifs, pauses, imprévus, matériel, météo, régie, appelants difficiles.
// Chaque partie s'active dans Réglages. S.o.re contient les choix du service en cours.
const REALISME = { prise: ['Prise de poste et passation', 'Essai radio, matériel, consignes, puis relève en fin de service'], radio: ['Radio imparfaite', 'Messages hachés, zones d’ombre, batteries'], evol: ['Bilans évolutifs', 'Nouvelles constantes, améliorations, aggravations'], pauses: ['Pauses et fatigue', 'Repas à organiser, relèves'], imprevus: ['Imprévus dans l’équipe', 'Retard, absence, secouriste blessé'], materiel: ['Matériel', 'Sacs, oxygène, défibrillateurs à réapprovisionner'], meteo: ['Météo changeante', 'Pluie, verglas, orage, canicule'], regie: ['Régie des spectacles', 'Retards, arrêts, annulations'], appelants: ['Appelants difficiles', 'Panique, lieu imprécis, langue étrangère, doublons'], majeur: ['Événement majeur', 'Rare : plusieurs victimes à trier'], incendie: ['Sécurité incendie', 'Détecteurs, levées de doute, évacuations'] };
const on = k => !!S?.o.re?.[k], O2 = ['respi', 'thorax', 'arret', 'allergie', 'convulsion', 'avc', 'etouff'], PANS = ['plaie', 'nez', 'brulure', 'piqure', 'tete', 'trauma', 'entorse', 'fracture'];
const Re = {
  // ---------- Début et fin de service ----------
  debut() {
    S.plan = []; S.dae = {}; S.dec = []; S.met = { k: 'calme', t: S.t, T: this.temp('calme') }; for (const k of DAE) if (L(k) && (L(k).t !== 'spec' || S.P.s[k])) S.dae[k] = { ok: 1 };
    for (const a of S.ag) Object.assign(a, { bat: ent(78, 100), rad: 'ok', kit: { o2: 100, pans: 6 }, fat: 0, repas: S.o.h0 >= 13 ? 1 : 0 });
    if (on('meteo')) { const l = Object.keys(METEO).filter(k => METEO[k].f === undefined || METEO[k].f === S.P.froid); let k = pick(l.filter(x => !METEO[x].air)), t = S.t; S.met = { k, t, T: this.temp(k) }; for (let n = 0; n < 3; n++) { t += ent(75, 170) * 60; if (t > S.fin - 1800) break; const s = pick(l.filter(x => x !== k)), h = t; k = s; if (METEO[s].a) S.plan.push({ t: h - 1500, f: () => appelTel('Service météo', `${METEO[s].a} vers ${heure(h)}. Prévenez vos équipes.`, { info: 1 }) }); S.plan.push({ t: h, f: () => this.meteo(s) }); if (METEO[s].air) { const z = h + ent(30, 55) * 60; k = pick(l.filter(x => !METEO[x].air)); const q = k; S.plan.push({ t: z, f: () => { this.meteo(q); appelTel('Service météo', `C’est terminé pour ${{ orage: 'l’orage', vent: 'le vent', neige: 'la neige' }[s]}. ${METEO[q].n[0].toUpperCase() + METEO[q].n.slice(1)} pour la suite.`, { info: 1 }); } }); t = z; } } }
    const pc = S.ag.filter(a => a.role === 'sec' && a.etat === 'pc');
    if (on('imprevus') && pc.length > 3 && Math.random() < .4) { const a = pick(pc), jour = Math.random() < .35; a.etat = 'abs'; const h = S.t + ent(25, 60) * 60; S.plan.push({ t: S.t + ent(40, 200), f: () => appelTel('Service du personnel', jour ? `${a.nom} est malade, ${a.sx === 'f' ? 'elle' : 'il'} ne viendra pas aujourd’hui. Pensez à changer le planning.` : `${a.nom} vient d’appeler, ${a.sx === 'f' ? 'elle' : 'il'} sera en retard. Arrivée vers ${heure(h)}.`, { info: 1 }) }); if (!jour) S.plan.push({ t: h, f: () => { a.etat = 'pc'; a.canal = 'PC'; placer(a, 'pc'); appelAg(a, 'pc', 'Je viens d’arriver au PC, désolé pour le retard.', { tabl: { etat: 'pc', lieu: 'pc', canal: 'PC' } }); } }); }
    if (on('radio') && pc.length) { const d = pc.filter(a => a.etat === 'pc'); if (d.length && Math.random() < .6) pick(d).rad = 'mauvaise'; if (d.length && Math.random() < .5) pick(d).bat = ent(8, 16); }
    if (on('materiel') && pc.length && Math.random() < .6) { const a = pick(pc); Math.random() < .5 ? a.kit.o2 = 30 : a.kit.pans = 1; }
    if (on('prise')) { S.prise = { lu: 0, r: {} }; S.cons = this.consignes(); }
  },
  consignes() {
    const p = S.reps[0], c = [`${S.reps.length} représentations. Première : ${court(p?.k)} à ${heure(p?.t || S.t)}.`, `Météo : ${METEO[S.met.k].n}, ${S.met.T} degrés.${METEO[S.met.k].al < .9 ? ' Allées glissantes, déplacements plus lents.' : ''}`];
    c.push({ calme: 'Journée calme annoncée : beaucoup de tribunes ne seront pas pleines.', normale: 'Fréquentation normale attendue.', forte: 'Forte affluence prévue : attendez-vous à des fermetures de spectacles.' }[S.jour]);
    c.push(pick(['Groupes scolaires attendus dans la matinée : beaucoup d’adolescents.', 'Un car de personnes âgées est attendu en fin de matinée.', 'Travaux près de l’accès secours : faites toujours guider le SAMU.'])); if (S.o.h0 < 13) c.push('Repas : 30 minutes par personne, entre 11 h 30 et 14 h 30.'); return c;
  },
  // Essai radio d'une personne : on apprend l'état de sa radio et de son sac
  essai(a) {
    const P = S.prise; if (!P) return; S.canal = 'PC'; emettre('PC', 'PC', `${a.nom} pour le PC, essai radio. Comment me recevez-vous ?`, 1); P.r[a.id] = { et: '…' };
    setTimeout(() => { if (S?.prise !== P) return; if (a.etat === 'abs' || a.bat < 3) { P.r[a.id] = { et: 'Ne répond pas', al: 1, abs: 1 }; S.radio.push({ t: S.t, canal: 'PC', de: '…', x: `${a.nom} ne répond pas.` }); return UI.tout(); }
      const m = this.manque(a), b = a.bat < 20, r = a.rad !== 'ok'; emettre('PC', a.nom, `${r ? 'Je vous reç… très mal, ça gré…' : b ? 'Je vous reçois bien, mais ma batterie est presque vide.' : pick(['Fort et clair.', 'Je vous reçois cinq sur cinq.', 'Reçu fort et clair.'])} ${m ? `Côté matériel, ${m}.` : 'Sac et oxygène complets.'}`, 0, a, 1); P.r[a.id] = { et: [r ? 'radio défectueuse' : b ? 'batterie faible' : 'radio bonne', m || 'sac complet'].join(', '), radio: r || b, mat: !!m }; UI.tout(); }, 900); UI.tout();
  },
  manque(a) { return a.kit.o2 < 50 && a.kit.pans < 3 ? 'plus d’oxygène ni de pansements' : a.kit.o2 < 50 ? 'ma bouteille d’oxygène est presque vide' : a.kit.pans < 3 ? 'il me manque des pansements' : ''; },
  corriger(a) { const r = S.prise?.r[a.id]; if (!r) return; if (r.radio) { a.rad = 'ok'; a.bat = 100; } if (r.mat) a.kit = { o2: 100, pans: 6 }; emettre('PC', 'PC', `${a.nom}, prenez ${[r.radio && 'une autre radio', r.mat && 'le matériel manquant dans la réserve'].filter(Boolean).join(' et ')}.`, 1); emettre('PC', a.nom, 'C’est fait, tout est bon.', 0, a, 1); S.prise.r[a.id] = { et: 'Corrigé, tout est bon' }; UI.tout(); },
  commencer() { const P = S.prise; if (!P) return; const s = S.ag.filter(a => a.role === 'sec'), n = s.filter(a => P.r[a.id]).length, pb = Object.values(P.r).filter(r => r.radio || r.mat).length; S.pri = { n, tot: s.length, lu: P.lu, pb }; S.prise = null; noter('PC', `Prise de poste : ${n} essais radio sur ${s.length}, consignes ${P.lu ? 'lues' : 'non lues'}${pb ? `, ${pb} défaut non corrigé` : ''}.`, n < s.length || pb ? 'al' : ''); if (!S.vit) S.vit = 1; UI.tout(); },
  vuePrise(p) {
    const P = S.prise, s = S.ag.filter(a => a.role === 'sec'); p._f = null; poser(p, `<h2>Prise de poste</h2><p class="dim">L’heure est arrêtée. Le service commence quand vous le décidez.</p><section class="bl"><h3>1. Consignes du jour</h3><ul>${S.cons.map(c => `<li>${esc(c)}</li>`).join('')}</ul>${P.lu ? '<p class="ver"><b>Consignes lues.</b></p>' : '<button data-pr="lu">J’ai lu les consignes</button>'}</section>
    <section class="bl"><h3>2. Essai radio et matériel</h3>${s.map(a => { const r = P.r[a.id]; return `<div class="r sp li"><span>${pas(a)}<b>${esc(a.nom)}</b><small class="${r?.al || r?.radio || r?.mat ? 'rou' : ''}">${esc(r ? r.et : 'À appeler')}</small></span>${r?.radio || r?.mat ? `<button class="vert" data-prc="${a.id}">Faire corriger</button>` : r && !r.abs ? '' : `<button data-pre="${a.id}">Essai radio</button>`}</div>`; }).join('')}<button data-pr="tous">Appeler tout le monde à la suite</button></section>
    <button class="gros vert" data-pr="go">Commencer le service</button>${s.every(a => P.r[a.id]) && P.lu ? '' : '<p class="dim">Vous pouvez commencer sans avoir tout fait : ce sera noté dans le compte rendu.</p>'}`);
  },
  passation() {
    S.passe = 1; S.stop = 1; const it = [...ouvertes().map(f => `Intervention ${f.no}, ${titreF(f).toLowerCase()}, ${court(f.lieu) || 'lieu à préciser'} : ${nomsDe(f) || 'personne engagé'}`), ...S.ag.filter(a => a.role === 'sec' && this.manque(a)).map(a => `Matériel de ${a.nom} à compléter`), ...Object.entries(S.dae).filter(x => !x[1].ok).map(([k]) => `Défibrillateur à remettre en état, ${L(k).n}`), ...S.ag.filter(a => a.etat === 'abs').map(a => `${a.nom} : ${a.sx === 'f' ? a.ble ? 'blessée en service' : 'absente' : a.ble ? 'blessé en service' : 'absent'}`), ...S.dec.slice(-3).map(d => d.x), ...Inc.alarmes().map(s => `Alarme incendie non terminée, ${L(s.k).n}`), ...Inc.tous().filter(d => ['panne', 'hs'].includes(d.et)).map(d => `Détection ${d.no} ${d.et === 'hs' ? 'hors service' : 'en panne'}, ${L(d.k).n}`)];
    $('rap').hidden = false; $('rapC').innerHTML = `<div><h1 style="font-size:32px;line-height:1.1">Passation</h1><p class="dim">Il est ${heure(S.t)}. L’équipe suivante arrive : cochez ce que vous lui transmettez.</p></div>${it.map((x, n) => `<label class="co"><input type="checkbox" data-pas="${n}">${esc(x)}</label>`).join('') || '<p>Rien à signaler : aucune intervention ouverte, matériel complet.</p>'}<label>Autres consignes pour la relève<textarea id="pasT" rows="4"></textarea></label><div class="r"><button class="gros pri" id="pasF">Transmettre et terminer</button>${S.t < S.fin ? '<button id="pasR">Reprendre le service</button>' : ''}</div>`;
    $('pasF').onclick = () => { const c = [...$('rapC').querySelectorAll('[data-pas]')]; S.pass = { ok: c.filter(x => x.checked).length, tot: c.length, l: it.filter((x, n) => c[n].checked), oubli: it.filter((x, n) => !c[n].checked), t: $('pasT').value.trim() }; noter('PC', `Passation faite : ${S.pass.ok} points transmis sur ${S.pass.tot}.${S.pass.t ? ' ' + S.pass.t : ''}`); $('rap').hidden = true; UI.fin(); };
    if ($('pasR')) $('pasR').onclick = () => { S.passe = S.stop = 0; $('rap').hidden = true; };
  },

  // ---------- Radio imparfaite ----------
  ombre(a) { let b = 0; for (const [k, v] of Object.entries(OMBRES)) { const d = Math.hypot(L(k).x - a.x, L(k).y - a.y) * METRE; if (d < 70) b = Math.max(b, v * (1 - d / 140)); } return b; },
  brouille(a, x) {
    if (!on('radio') || S.prise) return x; a.bat = Math.max(0, a.bat - .25); const q = .05 + this.ombre(a) + (a.bat < 15 ? .3 : 0) + (a.rad !== 'ok' ? .45 : 0), col = S.file.length > 1 && Math.random() < .12, w = x.split(' '); if (w.length < 6 || Math.random() > q && !col) return x; const f = col ? .3 : .15, o = []; let n = 0;
    for (let i = 0; i < w.length; i++) { if (Math.random() < f) { i += ent(0, 2); if (o.at(-1) !== '…') o.push('…'); n++; } else o.push(w[i]); } if (!n) o.splice(ent(1, o.length - 2), 2, '…'); if (col) a._col = 1; return o.join(' ');
  },
  reformuler() { const v = S.conv, c = v?.call; if (!c?.dit) return; const t = (c.entendu || c.texte).replace(/\s*…\s*/g, ' … '); emettre(c.canal, 'PC', `Je reformule : ${t}`, 1); setTimeout(() => { if (S?.conv !== v) return; const bon = !/…/.test(c.entendu || ''); emettre(c.canal, c.ag?.nom || c.tel, bon ? 'C’est bien ça.' : `Non, je corrige. ${c.texte}`, 0, c.ag || { idx: 7, sx: 'f', lg: c.lg || undefined }, 1); if (!bon) this.entendu(c, c.texte); UI.tout(); }, 1100); UI.tout(); },
  entendu(c, x) { c.entendu = x; if (c.stat) Releves.entendu(c); if (c.bilan && c.vrai) c.vrai.entendu = x; },
  radios(a, dt) {
    if (!on('radio') || a.etat === 'abs') return; if (a.etat === 'pc' || a.etat === 'pause') { a.bat = Math.min(100, a.bat + dt * .06); if (a.bat > 60) a.batD = 0; a.rad = 'ok'; } else a.bat = Math.max(0, a.bat - dt / 3600 * 8.5);
    if (a.bat < 14 && !a.batD && a.bat > 0 && a.role === 'sec' && a.etat !== 'inter') { if (appelAg(a, 'info', 'Ma batterie est presque vide. Est-ce que je peux passer en changer au PC ?', { info: 1 })) a.batD = 1; }
    if (a.bat <= 0 && !a.muet) { a.muet = S.t + 260; S.file = S.file.filter(c => c.ag !== a); a.attend = 0; noter(a.nom, 'Radio coupée, batterie vide.', 'al'); }
    if (a.muet && S.t > a.muet) { a.muet = 0; a.bat = 45; a.batD = 1; appelTel(L(a.lieu)?.t === 'spec' ? 'Placeur ' + court(a.lieu) : 'Accueil', `Message de ${a.nom} : sa radio était à plat, on lui en a prêté une. ${a.sx === 'f' ? 'Elle' : 'Il'} est de nouveau joignable.`, { info: 1 }); }
  },

  // ---------- Bilans évolutifs ----------
  evolue(i) {
    const b = i.v.b, av = { ...b }; let s; i.bils ||= [{ t: i.bil, ...b }];
    if (i.sc.m === 'arret') { if (b.fc) { b.fc = ent(88, 112); b.spo2 = Math.min(96, b.spo2 + ent(1, 4)); s = 'Pouls toujours présent, la victime reste inconsciente.'; } else if (Math.random() < (i.med ? .5 : .22)) { Object.assign(b, { fc: ent(92, 116), spo2: ent(84, 90), fr: 10, v: 'gene', ta: '9/5' }); s = 'Le cœur est reparti après un choc.'; } else s = 'Toujours aucun pouls, nous continuons le massage. Un choc délivré.'; }
    else if (i.sc.g < 3 && !i.med) { const k = i.manq ? 2 : 1; b.fc += b.fc < 60 ? -ent(2, 5) : ent(3, 9) * k; b.spo2 = Math.max(80, b.spo2 - ent(1, 2) * k); b.fr += ent(1, 3); if (b.eva) b.eva = Math.min(10, b.eva + ent(0, 1)); if (b.spo2 < 88 && b.c === 'ok') b.c = 'trouble'; s = 'L’état se dégrade doucement.'; }
    else if (i.sc.g < 3) { b.fc += Math.sign(88 - b.fc) * ent(3, 8); b.spo2 = Math.min(97, b.spo2 + ent(1, 2)); if (b.eva) b.eva = Math.max(2, b.eva - ent(1, 2)); s = 'L’état se stabilise avec l’équipe médicale.'; }
    else { b.fc += Math.sign(78 - b.fc) * Math.min(Math.abs(78 - b.fc), ent(5, 12)); b.spo2 = Math.min(99, b.spo2 + 1); b.fr = Math.max(14, b.fr - ent(1, 4)); if (b.eva) b.eva = Math.max(1, b.eva - ent(1, 2)); if (b.v !== 'ok' && b.fr < 21) b.v = 'ok'; if (b.c === 'trouble') b.c = 'ok'; s = 'La victime va mieux.'; }
    i.bils.push({ t: S.t, ...b, s }); return `${s} ${b.fc ? `Saturation ${b.spo2}, pouls ${b.fc}${b.eva ? `, douleur ${b.eva} sur 10` : ''}.` : ''}${av.c !== b.c ? ` ${{ ok: 'Elle est bien consciente et orientée.', trouble: 'Elle devient confuse.', non: 'Elle est inconsciente.' }[b.c]}` : ''}`;
  },
  surveille(i, a) {
    if (!i.bil || ['evac', 'clot', 'infirm'].includes(i.et) || a.attend || a.muet || S.conv?.ag === a || (i.nSv || 0) >= 5 || S.t < (i.tSv ??= i.bil + ent(260, 420))) return; const q = COMPLICATIONS[i.sc.m];
    if (i.sc.g === 3 && q && !i.comp && !i.med && Math.random() < .22) return this.aggraver(i, a); if (i.et === 'soins' && i.tS - S.t < 60) return; const x = this.evolue(i); i.nSv = (i.nSv || 0) + 1; i.tSv = S.t + ent(280, 480); appelAg(a, 'surveillance', `Nouveau bilan. ${x}`, { vrai: i });
  },
  aggraver(i, a = chefDe(i)) {
    if (!a || !i.bil || i.fini || ['evac', 'clot', 'infirm'].includes(i.et)) return 0; const b = i.v.b; i.bils ||= [{ t: i.bil, ...b }]; if (i.et === 'transp') Moyens.annuler(i); const x = COMPLICATIONS[i.sc.m] || 'La victime perd connaissance par moments, son état m’inquiète.'; i.sc = { ...i.sc, g: 2, o: 'samu' }; i.comp = i.aggr = 1; Object.assign(b, { c: 'trouble', v: 'rapide', fc: ent(116, 132), fr: ent(24, 30), spo2: ent(88, 92) }); i.bils.push({ t: S.t, ...b, s: x });
    S.file = S.file.filter(c => c.ag !== a); a.attend = 0; i.et = 'bilan'; i.ori = null; i.tI = S.t; i.imp = 0; i.tSv = S.t + 400; Son.alerte(); return appelAg(a, 'attente', `Attention, l’état s’aggrave. ${x} Saturation ${b.spo2}, pouls ${b.fc}, fréquence ${b.fr}. Qu’est-ce que je fais ?`, { bilan: 1, vrai: i });
  },
  tableBilans(i) { if (!i?.bils || i.bils.length < 2) return ''; return `<table class="ev"><tr><th>Heure</th><th>Sat.</th><th>Pouls</th><th>Fréq.</th><th>Douleur</th></tr>${i.bils.map(b => `<tr><td>${heure(b.t)}</td><td>${b.spo2 || '–'}</td><td>${b.fc || '–'}</td><td>${b.fr || '–'}</td><td>${b.eva || '–'}</td></tr>`).join('')}</table>`; },

  // ---------- Équipe : fatigue, repas, imprévus, matériel ----------
  allure(a) { return a.bord ? 1 : (METEO[S.met?.k]?.al || 1) * (on('pauses') && a.fat > 75 ? .85 : 1); },
  fatigue: a => a.fat > 75 ? 'très fatigué' : a.fat > 50 ? 'fatigué' : 'en forme',
  etatAg(a) { if (a.role !== 'sec') return ''; const l = []; if (on('pauses')) { l.push(accord2(this.fatigue(a), a)); if (!a.repas) l.push('repas à prendre'); } if (on('materiel') && a.kitD) l.push('sac à compléter'); if (on('radio') && a.batD) l.push('batterie faible'); const al = a.kitD || a.batD || a.fat > 75; return l.length ? `<br><span class="${al ? 'ora' : 'dim'}">${esc(l.join(', '))}</span>` : ''; },
  equipe(a, dt) {
    if (a.role !== 'sec' || a.etat === 'abs') return; const libre = !a.attend && S.conv?.ag !== a;
    if (on('pauses')) { a.fat = Math.max(0, Math.min(100, a.fat + dt / 3600 * (a.etat === 'pause' ? -70 : a.etat === 'pc' ? -4 : a.etat === 'inter' ? 26 : a.chem ? 17 : 9))); const h = S.t / 3600;
      if (!a.repas && h > 13.2 && !a.faim && libre && ['pc', 'poste'].includes(a.etat)) { if (appelAg(a, 'info', 'Je n’ai pas encore mangé. Quand est-ce que je peux prendre ma pause ?', { info: 1 })) a.faim = 1; }
      if (a.fat > 78 && !a.fatD && libre && ['pc', 'poste'].includes(a.etat)) { if (appelAg(a, 'info', 'Je commence à fatiguer. Une relève serait la bienvenue quand vous pourrez.', { info: 1 })) a.fatD = 1; }
      if (a.etat === 'pause' && S.t > a.tPa) { a.repas = 1; a.etat = 'pc'; a.fait = null; a.fatD = 0; appelAg(a, 'pc', 'Pause terminée, je suis disponible au PC.', { tabl: { etat: 'pc', lieu: 'pc' } }); } }
    if (on('materiel')) { if (!a.kitD && this.manque(a) && a.etat !== 'inter' && !a.chem && libre) { a.kitD = 1; dit(a, `PC pour ${a.nom}, ${this.manque(a)}. Je dois passer à l’infirmerie pour compléter.`); noter(a.nom, 'Matériel à compléter.', 'al'); } if (a.tRe && S.t > a.tRe) { a.tRe = 0; a.kit = { o2: 100, pans: 6 }; a.kitD = 0; dit(a, 'Matériel complet, je repars.'); retour(a); } }
  },
  consomme(i, a) {
    if (i.mat || !on('materiel') || i.genre !== 'med') return; i.mat = 1; if (PANS.includes(i.sc.m)) a.kit.pans = Math.max(0, a.kit.pans - (i.sc.g < 3 ? 3 : 2)); if (O2.includes(i.sc.m) && i.sc.g < 3) { if (a.kit.o2 < 35) { i.manq = 1; a.besoin = 'Je n’ai plus d’oxygène, il me faut quelqu’un avec une bouteille.'; } a.kit.o2 = Math.max(0, a.kit.o2 - 45); }
    if (i.sc.m === 'arret') { const k = Object.keys(S.dae).filter(k => S.dae[k].ok).sort((x, y) => Champ.metres(L(x), L(i.lieu)) - Champ.metres(L(y), L(i.lieu)))[0]; if (k) { S.dae[k] = { ok: 0 }; noter(a.nom, `Défibrillateur pris à : ${L(k).n}.`); } }
  },
  remettre(k) { const d = S.dae[k]; if (!d || d.ok || d.t) return; d.t = 1; S.canal = S.conv ? S.canal : 'TEL'; emettre('TEL', 'PC', `Infirmerie, le défibrillateur ${au(k)} est à remettre en état.`, 1); emettre('TEL', 'Infirmerie', 'Bien noté, on s’en occupe dans vingt minutes.', 0, { idx: 9, sx: 'f' }); S.plan.push({ t: S.t + 1200, f: () => { S.dae[k] = { ok: 1 }; noter('Infirmerie', `Défibrillateur en service, ${L(k).n}.`); } }); UI.tout(); },
  materielPan() { if (!on('materiel')) return ''; return `<h2>Défibrillateurs</h2><p class="dim">Emplacements fictifs, marqués d’un cœur sur la carte.</p>${Object.entries(S.dae).map(([k, d]) => `<div class="r sp li"><span>${esc(L(k).n)}</span>${d.ok ? '<span class="ver">En service</span>' : d.t ? '<span class="ora">Remise en état demandée</span>' : `<button data-dae="${k}">Faire remettre en état</button>`}</div>`).join('')}`; },
  blesser(a) {
    a ||= pick(S.ag.filter(a => a.role === 'sec' && a.etat === 'poste' && !a.attend && S.conv?.ag !== a && !a.conduit)); if (!a || a.chem || ['abs', 'inter'].includes(a.etat) || a.lieu === 'pc') return 0; const sc = SCM.find(s => s.m === 'entorse' && s.qui === 'v' && !s.li), i = creerVrai(a.lieu, sc); Object.assign(i.v, { qui: 'p', pre: a.nom, sx: a.sx, age: ent(20, 34) }); i.dit = 's’est blessé en service'; a.todo = null; a.vr = null; if (a.muet) a.muet = 0;
    if (!appelAg(a, 'alerte', 'J’ai un problème : je suis tombé et je ne peux plus poser le pied. Il faut quelqu’un pour moi, et une relève sur le poste.', { vrai: i, tabl: { etat: 'abs', lieu: a.lieu } })) { S.vrais = S.vrais.filter(x => x !== i); return 0; } a.etat = 'abs'; a.ble = 1; a.mission = null; noter(a.nom, 'Secouriste blessé en service.', 'al'); return 1;
  },

  // ---------- Météo et régie ----------
  temp(k) { const [a, b, c, d] = METEO[k].t; return S.P.froid ? ent(a, b) : ent(c, d); },
  meteo(k) { S.met = { k, t: S.t, T: this.temp(k) }; noter('Météo', `${METEO[k].n[0].toUpperCase() + METEO[k].n.slice(1)}, ${S.met.T} degrés.`, METEO[k].air ? 'al' : ''); UI.sale = 1; },
  poids: m => METEO[S?.met?.k]?.w?.[m] || 1, texteMeteo: () => S.met ? `${METEO[S.met.k].n}, ${S.met.T} °C` : '',
  enCours: k => S.reps.find(r => r.k === k && S.t >= r.t && S.t < r.t + r.d), suivant: k => S.reps.find(r => r.k === k && r.t > S.t),
  deplacer(k, f) { f(); S.reps.sort((a, b) => a.t - b.t); Plan.completer(); },
  decision(x) { S.dec.push({ t: S.t, x }); noter('Régie', x); },
  btRegie(k) {
    if (!on('regie') || L(k)?.t !== 'spec' || !S.P.s[k]) return ''; const c = this.enCours(k), n = this.suivant(k), a = S.arret?.k === k && S.t - S.arret.t < 1800; const b = []; if (c) b.push(['arr', 'Faire arrêter la représentation']); if (a && !c) b.push(['rep', 'Autoriser la reprise']); if (n && n.t - S.t < 5400) b.push(['ret', `Retarder celle de ${heure(n.t)} de 10 min`], ['ann', `Annuler celle de ${heure(n.t)}`]); return b.length ? `<div class="r">${b.map(([x, t]) => `<button data-reg="${k}|${x}">${t}</button>`).join('')}</div>` : '';
  },
  regie(k, x) {
    const r = x === 'arr' ? this.enCours(k) : this.suivant(k), nom = court(k); if (!r && x !== 'rep') return; if (!S.conv) S.canal = 'TEL'; const dire = (p, rep) => { emettre('TEL', 'PC', p, 1); setTimeout(() => { if (S) { emettre('TEL', 'Régie ' + nom, rep, 0, { idx: 8, sx: 'h' }); UI.tout(); } }, 900); }, inc = S.vrais.some(i => i.lieu === k && !i.fini);
    if (x === 'ret') { const h = r.t + 600; this.deplacer(k, () => { r.t = h; r.av = 0; }); dire(`Régie ${nom}, retardez la représentation de dix minutes.`, `Bien reçu, nouveau départ à ${heure(h)}. ${inc ? 'Je préviens le public.' : 'Je dois donner une raison au public.'}`); this.decision(`${nom} retardé à ${heure(h)}.`); }
    if (x === 'ann') { const h = heure(r.t); this.deplacer(k, () => { S.reps = S.reps.filter(q => q !== r); }); dire(`Régie ${nom}, annulez la représentation de ${h}.`, 'Bien reçu, j’annule et j’oriente le public vers les autres spectacles.'); this.decision(`${nom} de ${h} annulé.`); }
    if (x === 'arr') { S.arret = { k, t: S.t, reste: r.t + r.d - S.t }; this.deplacer(k, () => { r.d = Math.max(60, S.t - r.t); }); dire(`Régie ${nom}, arrêtez la représentation.`, inc ? 'Bien reçu, j’arrête tout, lumières en salle. Le public reste assis.' : 'Bien reçu, j’arrête. Dites-moi vite ce qui se passe.'); this.decision(`${nom} arrêté à ${heure(S.t)}.`); }
    if (x === 'rep' && S.arret) { const a = S.arret; S.arret = null; this.deplacer(k, () => { S.reps.push({ k, t: S.t + 90, d: Math.max(300, a.reste), ok: 0, n: 0, av: 1 }); }); dire(`Régie ${nom}, vous pouvez reprendre.`, 'Merci, on reprend dans une minute.'); this.decision(`${nom} repris à ${heure(S.t + 90)}.`); }
    UI.tout();
  },
  repondreRegie(x) {
    const v = S.conv, c = v?.call; if (!c?.regie || c.ack) return; c.ack = 1; v.et = 'fini'; const r = c.regie, nom = court(r.k), h = heure(r.t); r.dec = x; emettre('TEL', 'PC', { oui: 'Vous pouvez maintenir la représentation.', ret: 'Retardez de quinze minutes, on refait le point.', ann: 'Annulez la représentation.' }[x], 1);
    if (x === 'ret') { this.deplacer(r.k, () => { r.t += 900; r.av = 0; r.q = r.dec = 0; r.nr = (r.nr || 0) + 1; }); this.decision(`${nom} de ${h} retardé de 15 min, ${METEO[S.met.k].n}.`); } if (x === 'ann') { this.deplacer(r.k, () => { S.reps = S.reps.filter(q => q !== r); }); this.decision(`${nom} de ${h} annulé, ${METEO[S.met.k].n}.`); } if (x === 'oui') { this.decision(`${nom} de ${h} maintenu malgré : ${METEO[S.met.k].n}.`); if (Math.random() < .5) S.plan.push({ t: r.t + ent(300, 900), f: () => { if (METEO[S.met.k].air) this.incident(SCM.find(s => s.m === (S.met.k === 'neige' ? 'entorse' : 'tete') && s.ou === 'tout').id, r.k); } }); }
    emettre('TEL', c.tel, 'Bien reçu, je fais le nécessaire.', 0, { idx: 8, sx: 'h' }); UI.tout();
  },

  // ---------- Appelants difficiles ----------
  difficile(i, type) {
    type ||= pick(['panique', 'flou', 'flou', 'etranger']); const w = type === 'etranger' ? pick(['en', 'es']) : 0, Q = LANGUES[w], de = pick(['Visiteur, numéro inconnu', 'Appel depuis un portable']);
    const x = w ? Q.ouv.replace('%s', Q.m[FAMILLE[i.sc.m] || 'autre']) : type === 'panique' ? pick(['Venez vite ! Vite ! Quelqu’un est par terre, je ne sais pas quoi faire !', 'Allô ? Allô ! Il faut quelqu’un tout de suite, ça ne va pas du tout !', 'Au secours ! C’est grave, dépêchez-vous !']) : `Bonjour, ${quiDe(i.v)} ${i.dit}. On est… je ne sais pas trop où, c’est ma première visite.`;
    appelTel(de, x, { vrai: i, dif: type, lg: w, nOu: 0 });
  },
  question(k) {
    const v = S.conv, c = v?.call, i = c?.vrai; if (!c?.tel || !c.dit || c.ack || i?.genre !== 'med') return 0; const Q = LANGUES[c.lg], P = { ou: 'Où êtes-vous exactement ? Que voyez-vous autour de vous ?', quoi: 'Que se passe-t-il ?', etat: 'Est-ce que la personne vous répond ? Quel âge a-t-elle ?', calme: 'Restez calme, je vais vous aider. Respirez.' }; const re = REPERES[i.lieu]; let x;
    if (k === 'ou') { c.nOu = (c.nOu || 0) + 1; x = c.dif === 'panique' && !c.calme ? 'Je ne sais pas ! Il y a plein de monde !' : !c.dif ? `Nous sommes ${au(i.lieu)}.` : c.nOu < 2 || !re && c.nOu < 2 ? Q ? Q.ou.replace('%s', re?.[Q.i] || 'in the park') : `Je suis ${re?.[0] || 'dans une allée'}.` : Q ? Q.ou2.replace('%s', L(i.lieu).n) : `Attendez, je vois un panneau : « ${L(i.lieu).n} ».`; }
    if (k === 'quoi') x = Q ? (c.lg === 'en' ? `Someone ${Q.m[FAMILLE[i.sc.m] || 'autre']}!` : `¡Una persona ${Q.m[FAMILLE[i.sc.m] || 'autre']}!`) : c.dif === 'panique' && !c.calme ? 'Il y a quelqu’un qui va très mal !' : `${quiDe(i.v)[0].toUpperCase() + quiDe(i.v).slice(1)} ${i.dit}.${i.circ}`;
    if (k === 'etat') x = Q ? `${Q.etat[i.v.b.c]} ${Q.age.replace('%s', Math.round(i.v.age / 5) * 5 || 5)}` : `${{ ok: 'Oui, la personne me parle.', trouble: 'Oui, mais ce qu’elle dit n’est pas clair.', non: 'Non, aucune réaction !' }[i.v.b.c]} Je dirais ${Math.round(i.v.age / 5) * 5 || 5} ans.`;
    if (k === 'calme') { c.calme = 1; x = Q ? Q.calme : c.dif === 'panique' ? 'D’accord… d’accord. Je vous écoute.' : 'Oui, merci.'; }
    emettre('TEL', 'PC', P[k], 1); setTimeout(() => { if (S?.conv === v) { emettre('TEL', c.tel, x, 0, { idx: 7, sx: 'f', lg: c.lg || undefined }); UI.tout(); } }, 800); UI.tout(); return 1;
  },
  btQuestions(c) { if (!c?.tel || c.vrai?.genre !== 'med') return ''; return `<div class="g2">${[['ou', 'Où êtes-vous ?'], ['quoi', 'Que se passe-t-il ?'], ['etat', 'La personne répond ?'], ['calme', 'Restez calme']].map(([k, t]) => `<button data-q="${k}">${t}</button>`).join('')}</div>`; },
  doublon(i) { S.plan.push({ t: S.t + ent(50, 170), f: () => { if (!i.fini && !['infirm', 'clot', 'evac'].includes(i.et)) appelTel(pick(['Visiteur, numéro inconnu', 'Boutique', 'Accueil']), `Bonjour, il y a ${pick(['une personne qui ne va pas bien', 'quelqu’un par terre', 'un attroupement autour d’une personne'])} ${REPERES[i.lieu]?.[0] || au(i.lieu)}. Vous êtes au courant ?`, { vrai: i, dbl: 1 }); } }); },

  // ---------- Déclenchement à la demande (exercices et formateur) ----------
  incident(id, lieu, dif) { const sc = SCM.find(s => s.id === id); if (!sc) return; const a = S.ag.find(a => a.role === 'sec' && a.etat === 'poste' && a.lieu === lieu && !a.attend && !a.muet && S.conv?.ag !== a); if (a && !dif) return declareAuto(a, sc); if (L(lieu).t === 'spec' && !dif) return alertePlaceur(lieu, sc); const i = creerVrai(lieu, sc); dif ? this.difficile(i, dif) : alerter(i, phraseAlerte(i), 1); return i; },
  cmd(c) {
    if (!S || !jeu) return; if (c.lieu !== undefined && !LIEUX[c.lieu] || c.a === 'meteo' && !Object.hasOwn(METEO, c.k) || c.a === 'secu' && !SCS[c.n] || c.a === 'maj' && !Object.hasOwn(MAJEURS, c.type) || c.a === 'vit' && ![0, .25, 1, 2, 4].includes(+c.v)) return; if (c.a === 'message') { c.de = String(c.de || '').slice(0, 60); c.x = String(c.x || '').slice(0, 400); if (!c.x) return; } const g = S.ag.find(a => a.id === c.ag), h = { med: () => this.incident(c.id, c.lieu, c.dif), secu: () => genererSecu(SCS[c.n], c.lieu), maj: () => Maj.creer(c.type, c.lieu), meteo: () => this.meteo(c.k), blesse: () => this.blesser(g), radio: () => { if (g) { g.bat = 0; g.muet = 0; } }, brouillee: () => { if (g) g.rad = 'mauvaise'; }, message: () => appelTel(c.de || 'Accueil', c.x, { info: 1 }), aggrave: () => { const i = S.vrais.find(i => i.id === c.i); i && this.aggraver(i); }, vit: () => { S.vit = +c.v; }, auto: () => { S.auto = !!c.v; }, feu: () => { if (S.inc) Inc.generer(['fausse', 'feu', 'visuel'].includes(c.type) ? c.type : 'fausse', c.lieu); } }[c.a]; if (h) { h(); noter('Formateur', 'Événement déclenché.'); UI.tout(); }
  },

  // ---------- À chaque pas de temps ----------
  avancer(dt) {
    if (!S.o.re) return; for (const p of S.plan.filter(p => S.t > p.t)) { S.plan = S.plan.filter(x => x !== p); p.f(); } for (const a of S.ag) { this.radios(a, dt); this.equipe(a, dt); }
    if (on('regie') && METEO[S.met.k].air) for (const r of S.reps) if (!r.q && PLEIN_AIR.includes(r.k) && r.t > S.t + 120 && r.t < S.t + 1500) { r.q = 1; appelTel('Régie ' + court(r.k), `On a ${{ orage: 'l’orage', vent: 'des rafales', neige: 'de la neige sur la piste' }[S.met.k] || 'une mauvaise météo'}. ${r.nr >= 2 ? 'On a déjà reporté deux fois, le public s’impatiente. Je joue ou j’annule' : 'Est-ce que je maintiens'} la représentation de ${heure(r.t)} ?`, { info: 1, regie: r }); }
    if (Math.floor(S.t / 900) === Math.floor((S.t - dt) / 900) || S.t > S.fin - 3600 || S.t < S.t0 + 3600 || S.auto === false) return; if (on('majeur') && !S.majFait && Math.random() < .007) Maj.creer(); if (on('imprevus') && !S.bles && Math.random() < .007 && this.blesser()) S.bles = 1;
  },
  // Rideau de pluie, neige, brouillard sur l'image des caméras
  dessineMeteo(c, W, H, T) {
    const k = S.met?.k; if (!k || k === 'calme' || k === 'vent') return; if (k === 'pluie' || k === 'orage') { c.fillStyle = k === 'orage' ? 'rgba(20,28,40,.34)' : 'rgba(40,52,60,.16)'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(210,225,232,.32)'; c.lineWidth = Math.max(1, W / 900); c.beginPath(); for (let i = 0; i < 90; i++) { const x = ((i * 7919) % 1000) / 1000 * W, y = (((i * 104729) % 1000) / 1000 * H + T * H * 1.7) % H; c.moveTo(x, y); c.lineTo(x - W * .006, y + H * .045); } c.stroke(); if (k === 'orage' && T % 9 < .12) { c.fillStyle = 'rgba(235,240,255,.55)'; c.fillRect(0, 0, W, H); } }
    if (k === 'neige' || k === 'verglas') { const g = c.createLinearGradient(0, H * .5, 0, H); g.addColorStop(0, 'rgba(236,243,247,0)'); g.addColorStop(.25, `rgba(236,243,247,${k === 'neige' ? .42 : .2})`); g.addColorStop(1, `rgba(236,243,247,${k === 'neige' ? .5 : .24})`); c.fillStyle = g; c.fillRect(0, H * .5, W, H * .5); } if (k === 'neige') { c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 110; i++) { const y = (((i * 104729) % 1000) / 1000 * H + T * H * .16 * (1 + i % 3 * .4)) % H, x = ((i * 7919) % 1000) / 1000 * W + Math.sin(T + i) * W * .012; c.beginPath(); c.arc(x, y, W * (.0013 + i % 3 * .0007), 0, 7); c.fill(); } }
    if (k === 'brouillard') { c.fillStyle = 'rgba(205,211,212,.52)'; c.fillRect(0, 0, W, H); } if (k === 'canicule') { c.fillStyle = 'rgba(255,190,90,.09)'; c.fillRect(0, 0, W, H); }
  }
};
const accord2 = (t, a) => a.sx === 'f' ? t.replace(/fatigué/, 'fatiguée') : t;
