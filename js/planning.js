// Planning des secouristes. r.sec : affectation décidée par le PC ; r.su : ce que chaque secouriste sait (il suit ce qu'il sait).
const Plan = {
  d: {}, id: id => S.reps.find(r => r.id === id), ag: id => S.ag.find(a => a.id === id), fin: r => r.t + r.d + 240, arr: r => r.t - 1800,
  marche(a, b) { const A = typeof a === 'string' ? L(a) : a, B = L(b), k = [A.x | 0, A.y | 0, B.x, B.y].join(); return this.d[k] ??= Champ.metres(A, B) / MARCHE; },
  init() { this.d = {}; const s = S.ag.filter(a => a.role === 'sec'); for (const r of S.reps) { r.id ||= 'R' + UID++; const t = s.find(a => a.titu === r.k); r.sec = t?.id || null; r.su = t ? { [t.id]: 1 } : {}; } },
  // Séances ajoutées en cours de route (reprise) : même secouriste que la précédente
  completer() { for (const r of S.reps) if (!r.id) { const p = S.reps.filter(x => x.id && x.k === r.k && x.t <= r.t).at(-1); Object.assign(r, { id: 'R' + UID++, sec: p?.sec || null, su: { ...p?.su }, dem: p?.dem, ann: 1, sansFic: 1 }); } },
  reps(a) { return S.reps.filter(r => r.su?.[a.id]); },
  // Pas le temps de repasser par le PC entre deux séances ?
  direct(p, n) { return this.fin(p) + this.marche(p.k, 'pc') + this.marche('pc', n.k) + 300 > n.t - 900; },
  depart(a, r) { return this.arr(r) - this.marche(a, r.k) - 240; },
  // Séance où ce secouriste doit être, ou se rendre, maintenant
  cours(a) { const r = this.reps(a).find(r => S.t < this.fin(r) - 300); return r && S.t >= this.depart(a, r) ? r : null; },
  agir(a) {
    const t = S.t, n = this.reps(a).find(r => t < this.fin(r)); if (n) a.titu = n.k;
    if (a.etat === 'pc') { if (n && a.fait !== n && t < this.fin(n) - 600 && t > this.depart(a, n) - a.idx * 25) { const go = (ok = 1) => { a.fait = n; setCanal(a, n.k, ok); partir(a, n.k, MARCHE, 'poste'); }; appelAg(a, 'depart', `Je pars du PC pour le spectacle ${L(n.k).n} de ${heure(n.t)}. Je passe sur le canal du spectacle.`, { oui: go, non: () => { a.fait = n; }, neg: 1, tabl: { etat: 'route', lieu: n.k } }); } return; }
    if (a.etat !== 'poste' || a.chem) return; if (n && n.k === a.lieu && (a.fait === n || t > this.arr(n) - 1200)) { a.fait = n; return; }
    const p = S.reps.filter(r => r.k === a.lieu && t >= this.fin(r)).at(-1);
    if (n && p && this.direct(p, n)) { if (n.k === a.lieu) { a.fait = n; return; } appelAg(a, 'retour', `Fin de représentation ${au(a.lieu)}, rien à signaler. Je n’ai pas le temps de repasser au PC, j’enchaîne avec ${L(n.k).n} de ${heure(n.t)}.`, { oui: (ok = 1) => { a.fait = n; setCanal(a, n.k, ok); partir(a, n.k, MARCHE, 'poste'); }, tabl: { etat: 'route', lieu: n.k } }); }
    else finPoste(a);
  },
  // ---------- Changements ----------
  ecart(a) { return S.reps.filter(r => S.t < this.fin(r) - 300 && (r.sec === a.id) !== !!r.su?.[a.id]); },
  attente() { return S.ag.filter(a => a.role === 'sec' && a.etat !== 'abs' && this.ecart(a).length); },
  dits(a) { const e = this.ecart(a), x = l => l.map(r => `${court(r.k)} à ${heure(r.t)}`).join(' et '), p = e.filter(r => r.sec === a.id), m = e.filter(r => r.sec !== a.id); return [p.length ? 'vous prenez ' + x(p) : '', m.length ? 'vous ne faites plus ' + x(m) : ''].filter(Boolean).join(', '); },
  changer(r, id) { if (S.t > this.fin(r) - 300) return UI.info('Cette séance est terminée.'); r.sec = id || null; noter('PC', `Planning : ${court(r.k)} de ${heure(r.t)}, ${id ? this.ag(id).nom : 'personne'}.`); UI.tout(); },
  apprendre(a, l = this.ecart(a)) { for (const r of l) if (r.sec === a.id) r.su[a.id] = 1; else delete r.su[a.id]; if (a.fait && !a.fait.su?.[a.id]) a.fait = null; },
  // Le secouriste adapte tout de suite ce qu'il fait. Renvoie sa nouvelle destination
  suivre(a, conv) {
    if (['inter', 'abs', 'pause', 'libre'].includes(a.etat) || a.conduit || a.gui) return null; const ici = a.chem ? a.dest : a.lieu, c = this.cours(a), n = this.reps(a).find(r => S.t < this.fin(r)); a.mission = null; if (c && ici === c.k || !c && n && n.k === ici && S.t > this.arr(n) - 1200) { a.fait = c || n; return null; }
    const va = c ? c.k : 'pc'; if (ici === va) return null; S.file = S.file.filter(x => x.ag !== a); a.attend = 0; a.todo = null; if (c) a.fait = c; partir(a, va, c && S.t > c.t - 900 ? MARCHE * 1.3 : MARCHE, c ? 'poste' : 'pc'); if (!conv) setCanal(a, c ? c.k : 'PC'); return va;
  },
  sansRadio(l) { const A = S.ag.filter(a => a.role === 'sec' && a.etat !== 'abs' && this.ecart(a).some(r => l.includes(r))); for (const a of A) { this.apprendre(a, this.ecart(a).filter(r => l.includes(r))); const v = this.suivre(a); if (v) noterTab(a, { etat: 'route', lieu: v, canal: a.canal }); } if (A.length) { noter('PC', `Planning transmis sans radio à ${A.map(a => a.nom).join(', ')}.`); UI.info(`${A.map(a => a.nom).join(', ')} : planning reçu.`); } UI.tout(); },
  parRadio(a) {
    const x = this.dits(a), v = S.conv; if (!x) return; pcDit(a, `Changement de planning : ${x}.`); this.apprendre(a); const occ = a.etat === 'inter' || a.conduit || a.gui, va = this.suivre(a, 1), n = this.reps(a).find(r => S.t < this.fin(r)); dit(a, `Bien reçu. ${occ ? 'J’y vais dès que j’ai terminé ici.' : va && va !== 'pc' ? `Je pars tout de suite pour ${L(va).n}.` : va === 'pc' ? 'Je rentre au PC.' : n ? `Ma prochaine séance est ${court(n.k)} à ${heure(n.t)}.` : 'Je n’ai plus de séance aujourd’hui.'}`); if (va) { if (S.o.bascule !== 'auto' && a.canal !== 'PC') setCanal(a, va === 'pc' ? 'PC' : va); fait({ etat: 'route', lieu: va }); } else v.et = 'libre';
  },
  // Ordre « Tenir ce poste » : le planning suit
  donner(a, k) { const r = S.reps.find(r => r.k === k && S.t < this.fin(r) - 300); if (!r) return false; r.sec = a.id; r.su[a.id] = 1; a.fait = r; a.mission = null; return true; },
  // ---------- Affichage ----------
  alerte(r) {
    if (S.t > this.fin(r) - 300) return null; const a = this.ag(r.sec); if (!a) return ['Sans secouriste', 'rou']; if (a.etat === 'abs' && a.tab.etat === 'abs') return [`${a.nom} est absent${a.sx === 'f' ? 'e' : ''}`, 'rou'];
    const l = S.reps.filter(x => x.sec === a.id), p = l[l.indexOf(r) - 1]; if (p) { const m = this.fin(p) + (p.k === r.k ? 0 : this.marche(p.k, r.k)); if (r.t < p.t + p.d) return [`En même temps que ${court(p.k)}`, 'rou']; if (m > r.t) return [`Arrivera ${Math.ceil((m - r.t) / 60)} min en retard`, 'rou']; if (this.direct(p, r)) return ['Enchaînement direct', 'ora']; } return null;
  },
  etat(r) { const a = this.ag(r.sec), T = a?.tab; if (S.t > this.fin(r) - 300 || S.t > r.t + r.d) return ['Terminé', 'dim']; const la = T && T.lieu === r.k && T.etat === 'poste'; if (S.t > r.t) return [la ? 'En cours' : 'Joue sans secouriste', la ? 'ver' : 'rou']; if (la) return ['En poste', 'ver']; if (T?.etat === 'route' && T.lieu === r.k) return ['En route', 'ble']; return ['À venir', 'dim']; },
  ligne(r) {
    const al = this.alerte(r), e = this.etat(r), fini = S.t > this.fin(r) - 300, B = S.ag.filter(a => a.role === 'sec' && a.etat !== 'abs' && this.ecart(a).includes(r)), o = { ...Object.fromEntries(S.ag.filter(a => a.role === 'sec').map(a => [a.id, a.nom + (a.tab.etat === 'abs' ? ' (absent)' : '')])) };
    return `<tr class="${fini ? 'fini' : ''}"><td class="n">${heure(r.t)}</td><td><b>${esc(court(r.k))}</b><small>jusqu’à ${heure(r.t + r.d)}</small></td><td>${fini ? esc(this.ag(r.sec)?.nom || 'Personne') : `<select data-pl="${r.id}" aria-label="Secouriste, ${esc(court(r.k))} de ${heure(r.t)}">${opt(o, r.sec, 'Personne')}</select>`}</td><td><span class="${e[1]}">${e[0]}</span>${al ? `<small class="${al[1]}">${esc(al[0])}</small>` : ''}</td></tr>${B.length ? `<tr class="chg"><td colspan="4"><p class="ora">Changement pas encore transmis à ${esc(B.map(a => a.nom).join(' et '))}.</p><div class="r"><button class="vert" data-plt="${r.id}">Transmettre sans radio</button>${B.map(a => `<button data-app="${a.id}">Appeler ${esc(a.nom)}</button>`).join('')}</div></td></tr>` : ''}`;
  },
  table() { return `<div class="tb"><table class="pl"><thead><tr><th>Heure</th><th>Spectacle</th><th>Secouriste</th><th>État</th></tr></thead><tbody>${S.reps.map(r => this.ligne(r)).join('')}</tbody></table></div>`; },
  // Une ligne par secouriste, sur la journée
  frise() {
    const t0 = Math.min(S.t0, S.reps[0]?.t - 2700 || S.t0), t1 = Math.max(S.fin, ...S.reps.map(r => this.fin(r))), x = t => ((t - t0) / (t1 - t0) * 100).toFixed(2), H = []; for (let h = Math.ceil(t0 / 3600); h * 3600 <= t1; h++) H.push(h);
    return `<div class="plf"><div class="plr plh"><span></span><div>${H.map(h => `<u style="left:${x(h * 3600)}%">${h} h</u>`).join('')}</div></div>${S.ag.filter(a => a.role === 'sec').map(a => `<div class="plr"><span><b>${esc(a.nom)}</b><small>${esc(resume(a))}</small></span><div>${S.reps.filter(r => r.sec === a.id).map(r => { const al = this.alerte(r); return `<i class="${S.t > this.fin(r) - 300 ? 'fini' : al?.[1] === 'rou' ? 'pb' : ''}" style="left:${x(this.arr(r))}%;width:${(x(r.t + r.d) - x(this.arr(r))).toFixed(2)}%" title="${esc(court(r.k))}, ${heure(r.t)} à ${heure(r.t + r.d)}${al ? '. ' + esc(al[0]) : ''}"><em style="width:${(1800 / (1800 + r.d) * 100).toFixed(0)}%"></em>${esc(court(r.k))}</i>`; }).join('')}<s style="left:${x(S.t)}%"></s></div></div>`).join('')}</div><p class="dim pt">Partie claire : trajet et installation, 30 minutes avant. Entre deux blocs, le secouriste est au PC.</p>`;
  },
  pan(grand) { const A = this.attente(), v = S.reps.filter(r => S.t < this.fin(r) - 300 && !r.sec).length; return `<div class="r sp"><h2>Planning des secouristes</h2>${grand ? '' : '<button data-plg="1">En grand</button>'}</div>${A.length > 1 ? `<button data-plt="tous">Transmettre tous les changements sans radio</button>` : ''}${v ? `<p class="rou">${v} séance${v > 1 ? 's' : ''} sans secouriste.</p>` : ''}${this.table()}<p class="dim pt">Après chaque séance, le secouriste rentre au PC, sauf « Enchaînement direct » quand il n’a pas le temps.</p>`; },
  grand() { const e = $('plan'); if (e.hidden) return; poser($('planC'), `<div class="r sp"><h1 style="font-size:30px;line-height:1.1">Planning, ${heure(S.t)}</h1><button class="vert" data-plg="0">Fermer</button></div>${this.frise()}${this.pan(1)}`); },
  clic(d) { if (d.plt) { this.sansRadio(d.plt === 'tous' ? [...S.reps] : [this.id(d.plt)]); return true; } if (d.plg) { $('plan').hidden = d.plg !== '1'; $('planC')._h = ''; this.grand(); return true; } return false; },
  champ(t) { if (!t.dataset.pl) return false; t.blur(); this.changer(this.id(t.dataset.pl), t.value); return true; }
};
