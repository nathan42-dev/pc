// Annonces des placeurs juste avant chaque séance, et relevés remplis à la main par le PC (ce sont eux qui comptent à la fin).
const FERMETURES = { vert: ['Vert', '#1d7a4a', '#fff', 'pas ou peu de personnes refusées'], jaune: ['Jaune', '#f0c419', '#1a1500', 'nombre moyen de personnes refusées'], rouge: ['Rouge', '#c4122f', '#fff', 'beaucoup de personnes refusées'], violet: ['Violet', '#6b2a8f', '#fff', 'encore plus de monde refusé, sans agressivité'], noir: ['Noir', '#111', '#fff', 'énormément de monde refusé, visiteurs agressifs, sécurité à envoyer'] };
const Releves = {
  cap: r => PLACES[r.k] || 2000,
  // Réalité, connue des placeurs, figée au moment de l'annonce
  reel(r) { if (r.reel) return r.reel; const q = Flux.dem(r), u = Math.max(0, q - 1) * (1 - .6 * Flux.ferme(r.k)), ferme = q >= .965, x = { taux: Math.min(100, Math.round(q * 100)), ferme, ref: Math.round(this.cap(r) * u / 10) * 10, coul: !ferme ? '' : u <= .04 ? 'vert' : u <= .12 ? 'jaune' : u <= .22 ? 'rouge' : u <= .34 && Flux.hz('n' + r.id) > .3 || u <= .28 ? 'violet' : 'noir' }; if (S.t > r.t - 130) r.reel = x; return x; },
  // Estimation des capteurs, un peu fausse
  err(r) { const e = Flux.hz('capteur' + r.k + Math.round((r.h0 ?? r.t) / 60)); return e < .25 ? 0 : (e - .62) * .17; },
  cam(r) { const q = Flux.dem(r), t = Math.min(1, Math.min(1, q) * (1 + this.err(r))), u = Math.max(0, q - 1) * (1 + 4 * this.err(r)), ferme = t >= .98; return { taux: Math.floor(t * 100), pers: Math.round(this.cap(r) * t / 5) * 5, ferme, coul: ferme ? u <= .04 ? 'vert' : u <= .12 ? 'jaune' : u <= .22 ? 'rouge' : 'violet' : '' }; },
  texte(r, x) {
    const n = L(r.k).n, d = `Ici les placeurs, ${n}. Taux de remplissage : ${x.taux} %.`; if (!x.ferme) return `${d} Spectacle non fermé, il reste ${x.taux < 75 ? 'pas mal de' : 'quelques'} places en tribune.`;
    return `${d} Spectacle fermé, fermeture ${{ vert: 'verte. Presque personne refusé.', jaune: 'jaune. Un nombre moyen de personnes refusées.', rouge: 'rouge. Beaucoup de personnes refusées.', violet: 'violette. Énormément de personnes refusées, mais ça reste calme.', noir: 'noire. Énormément de monde refusé, des visiteurs très mécontents et agressifs. Il nous faut la sécurité tout de suite.' }[x.coul]}`;
  },
  tic() { for (const r of S.reps) if (!r.ann && S.t > r.t - 110 && S.t < r.t + 300) { r.ann = 1; this.annoncer(r); } for (const r of S.reps) if (!r.camF && S.t > r.t - 5 && S.t < r.t + 600) r.camF = this.cam(r); },
  annoncer(r) {
    const x = this.reel(r), k = r.k; let i; if (x.coul === 'noir') { i = { id: 'v' + UID++, genre: 'secu', sc: SCS.find(s => s.m === NOIR), lieu: k, t0: S.t, et: 'attente', ag: [], noir: 1 }; S.vrais.push(i); S.plan.push({ t: S.t + ent(480, 720), f: () => this.degenere(i, k) }); Son.alerte(); }
    S.file.push({ id: 'c' + UID++, tel: 'Placeur ' + court(k), canal: k, texte: this.texte(r, x), t: S.t, rel: 0, info: i ? 0 : 1, stat: r.id, ...(i ? { vrai: i } : {}) }); S.radio.push({ t: S.t, canal: k, de: 'Placeur ' + court(k), x: 'PC pour les placeurs.' }); Son.appel(); UI.sale = 1;
  },
  // Fermeture noire sans sécurité sur place : la situation peut dégénérer
  degenere(i, k) { if (i.tA || i.fini && !i.perdu) return; if (Math.random() < .75) { noter('Placeurs', `${L(k).n} : la foule refusée s’en prend aux placeurs, personne de la sécurité sur place.`, 'al'); Re.incident(SCM.find(s => ['trauma', 'plaie', 'tete'].includes(s.m) && s.ou === 'tout')?.id || SCM.find(s => s.m === 'chute').id, k); } if (!S.vrais.some(x => x !== i && !x.fini && x.genre === 'secu' && x.lieu === k)) appelTel('Placeur ' + court(k), `Ça dégénère ${au(k)}, des gens forcent l’entrée et il n’y a toujours pas de sécurité !`, { vrai: i }); },
  entendu(c) { const r = Plan.id(c.stat); if (r) r.ent = c.entendu || c.texte; },
  fic(r) { return r.fic ||= { taux: '', pers: '', ferme: '', coul: '', obs: '', val: 0 }; },
  past(c) { const f = FERMETURES[c]; return f ? `<span class="pst" style="background:${f[1]};color:${f[2]}">${f[0]}</span>` : ''; },
  court(r) { const f = r.fic; return !f?.val ? '' : `${f.taux} %, ${f.ferme === 'oui' ? `fermé ${this.past(f.coul)}` : 'non fermé'}`; },
  liste() { return S.reps.filter(r => !r.sansFic && S.t > r.t - 1500); },
  pan() {
    const r = S.rel && S.rel !== 'liste' && Plan.id(S.rel); if (r) return this.fiche(r); const l = this.liste(), V = l.filter(r => r.fic?.val), n = Flux.nb;
    return `<div class="r sp"><h2>Relevés des spectacles</h2><button data-rlv="">Retour aux capteurs</button></div><p class="dim">Remplissez un relevé par séance d’après l’annonce des placeurs. Ce sont ces chiffres qui comptent pour l’affluence finale.</p><div class="ch ch3"><div><b>${n(V.reduce((s, r) => s + (+r.fic.pers || 0), 0))}</b>spectateurs relevés</div><div><b>${V.length} / ${l.filter(r => S.t > r.t).length || V.length}</b>relevés faits</div><div><b>${V.filter(r => r.fic.ferme === 'oui').length}</b>séances fermées</div></div><div>${[...l].reverse().map(r => `<div class="r sp li"><span><b>${heure(r.t)}, ${esc(court(r.k))}</b><small>${r.fic?.val ? 'Relevé : ' + this.court(r) : r.ent ? 'Annonce reçue, à noter' : S.t < r.t ? 'Annonce juste avant le début' : 'Pas de relevé'}</small></span><button class="${r.fic?.val ? '' : r.ent ? 'vert' : ''}" data-rlv="${r.id}">${r.fic?.val ? 'Modifier' : 'Remplir'}</button></div>`).join('') || '<p class="vide">Aucune séance pour l’instant.</p>'}</div>`;
  },
  fiche(r) {
    const f = this.fic(r), c = r.camF || this.cam(r), ch = (k, n, x = '') => `<label>${n}<input data-rlf="${k}" value="${esc(f[k])}" autocomplete="off" ${x}></label>`;
    return `<div class="r sp"><h2>${esc(court(r.k))}, ${heure(r.t)}</h2><button data-rlv="liste">Tous les relevés</button></div>${r.ent ? `<blockquote><b>Annonce des placeurs</b><br>${esc(r.ent)}</blockquote>` : `<p class="dim">${S.t < r.t - 110 ? 'Les placeurs vous appelleront juste avant le début.' : 'Vous n’avez pas entendu l’annonce des placeurs pour cette séance.'}</p>`}
    <section class="bl"><h3>Valeurs de la caméra</h3><p>${S.t < r.t - 330 ? 'Entrée du public en cours, valeurs à venir.' : `${c.taux} %, ${Flux.nb(c.pers)} spectateurs, ${c.ferme ? `sans doute fermé ${this.past(c.coul)}` : 'places restantes'}`}</p><button data-rlc="${r.id}" ${S.t < r.t - 330 ? 'disabled' : ''}>Remplir avec les valeurs de la caméra</button></section>
    <div class="g2">${ch('taux', 'Taux de remplissage, en %', 'inputmode="decimal"')}${ch('pers', `Spectateurs, sur ${Flux.nb(this.cap(r))}`, 'inputmode="numeric"')}</div><label>Spectacle fermé ?<select data-rlf="ferme">${opt({ oui: 'Oui', non: 'Non, il reste des places' }, f.ferme, 'Choisir')}</select></label>
    ${f.ferme === 'oui' ? `<div class="fmc" role="group" aria-label="Couleur de fermeture">${Object.entries(FERMETURES).map(([k, x]) => `<button data-rlk="${k}" class="${f.coul === k ? 'sl' : ''}" aria-pressed="${f.coul === k}"><i style="background:${x[1]}"></i><span><b>${x[0]}</b><small>${x[3][0].toUpperCase() + x[3].slice(1)}</small></span></button>`).join('')}</div>` : ''}${ch('obs', 'Observations')}
    <button class="gros vert" data-rls="${r.id}">${f.val ? 'Mettre à jour le relevé' : 'Enregistrer le relevé'}</button>${f.val ? `<p class="ver">Enregistré à ${heure(f.val)}.</p>` : ''}`;
  },
  clic(d) {
    if ('rlv' in d) { S.rel = d.rlv || null; $('pan')._h = ''; voir('flux'); $('pan').scrollTop = 0; return true; } const r = S.rel && Plan.id(S.rel); if (!r) return false; const f = this.fic(r);
    if (d.rlc) { const c = r.camF || this.cam(r); Object.assign(f, { taux: String(c.taux), pers: String(c.pers), ferme: c.ferme ? 'oui' : 'non', coul: c.coul }); } else if (d.rlk) f.coul = d.rlk;
    else if (d.rls) { const t = +String(f.taux).replace(',', '.'); if (f.taux === '' || !(t >= 0 && t <= 100)) { UI.info('Indiquez un taux entre 0 et 100.'); return true; } if (!f.ferme) { UI.info('Indiquez si le spectacle est fermé.'); return true; } if (f.ferme === 'oui' && !f.coul) { UI.info('Choisissez la couleur de fermeture.'); return true; } if (f.ferme !== 'oui') f.coul = ''; f.val = S.t; noter('PC', `Relevé ${court(r.k)} de ${heure(r.t)} : ${f.taux} %, ${Flux.nb(+f.pers || 0)} spectateurs, ${f.ferme === 'oui' ? 'fermé ' + FERMETURES[f.coul][0].toLowerCase() : 'non fermé'}.${f.obs ? ' ' + f.obs : ''}`); UI.info('Relevé enregistré.'); S.rel = 'liste'; } else return false; $('pan')._h = ''; UI.pan(); if (d.rls) $('pan').scrollTop = 0; return true;
  },
  champ(t, fin) {
    const k = t.dataset.rlf, r = k && S.rel && Plan.id(S.rel); if (!r) return !!k; const f = this.fic(r), cap = this.cap(r), nb = x => +String(x).replace(',', '.').replace(/[^\d.]/g, ''); f[k] = t.value.trim(); const o = q => $('pan').querySelector(`[data-rlf=${q}]`); if (k === 'taux') { f.pers = f.taux === '' ? '' : String(Math.round(cap * Math.min(100, nb(f.taux)) / 100)); o('pers').value = f.pers; } if (k === 'pers') { f.taux = f.pers === '' ? '' : String(Math.min(100, Math.round(nb(f.pers) / cap * 100))); f.pers = f.pers && String(Math.round(nb(f.pers))); o('taux').value = f.taux; } if (fin && t.tagName === 'SELECT') { t.blur(); $('pan')._h = ''; UI.pan(); } return true;
  },
  juste(r) { const f = r.fic, x = r.reel; return !!(f?.val && x && Math.abs(+String(f.taux).replace(',', '.') - x.taux) <= 1.5 && (f.ferme === 'oui') === x.ferme && f.coul === x.coul); },
  bilan() { const l = S.reps.filter(r => !r.sansFic && S.t > r.t), V = l.filter(r => r.fic?.val); return { l, V, tot: V.reduce((s, r) => s + (+r.fic.pers || 0), 0), just: V.filter(r => this.juste(r)).length }; }
};
