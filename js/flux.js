// Comptage des visiteurs par les caméras. Les chiffres viennent de la même affluence que celle visible à l'image.
const Flux = {
  hz(a) { let h = 2166136261 ^ (S.graine || 1); for (const c of String(a)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296; },
  init() { S.graine = 1 + Math.floor(Math.random() * 1e6); S.jourN = Math.round((VISITEURS_JOUR[S.o.prog] || 9000) * (.85 + Math.random() * .3)); S.hist = []; S.ecr = {}; S.reps0 = S.reps.map(r => { r.h0 = r.t; return { k: r.k, t: r.t, r }; }); },
  // Demande pour une représentation : au-delà de 1, il y a plus de monde que de places
  dem(r) { if (r.dem === undefined) { const m = S.reps.filter(x => x.k === r.k).length, x = this.hz(r.k + Math.round((r.h0 ?? r.t) / 60)); r.dem = Math.min(1.35, .5 + .5 * x + (m < 2 ? .3 : m < 3 ? .14 : .04)); } return Math.min(r.dem + (r.boost || 0), .75 * S.jourN / (PLACES[r.k] || 2000)); }, // jamais plus de public que de visiteurs dans le parc
  ferme(k) { return this.eff('acces', k); },
  // Effet d'un message : 0 à 1, plus fort près de l'écran, progressif sur quelques minutes
  eff(m, k, pres = 1) { let v = 0; for (const e of ECRANS) { const x = S.ecr?.[e.id]; if (x?.m === m && (k === undefined || x.k === k)) v = Math.max(v, (pres && Ecrans.proche(k).id !== e.id ? .7 : 1) * Math.min(1, (S.t - x.t0) / 260)); } return v; },
  zone(k) { const x = S.ecr?.[Ecrans.proche(k).id]; return x && (x.m === 'evac' || x.m === 'abri') ? { m: x.m, d: S.t - x.t0 } : null; },
  h: () => S.t / 3600, sg: x => 1 / (1 + Math.exp(-x)),
  entres() { return Math.round(S.jourN * this.sg((this.h() - 10.15) / .42)); },
  sortis() { const D = S.reps.at(-1), f = D ? (D.t + D.d) / 3600 : 19; let s = this.sg((this.h() - f - .15) / .36) * .985 + .015 * Math.max(0, (this.h() - 13) / 6); const E = ECRANS.map(e => S.ecr?.[e.id]).filter(x => x?.m === 'evac'); if (E.length) s = 1 - (1 - Math.min(1, s)) * Math.exp(-Math.max(...E.map(x => S.t - x.t0)) / 1500 * E.length / ECRANS.length); return Math.round(this.entres() * Math.min(1, s)); },
  NIV: [['Fluide', 'ver'], ['Soutenu', 'dim'], ['Dense', 'ora'], ['Saturé', 'rou']], niv: n => n < 15 ? 0 : n < 27 ? 1 : n < 38 ? 2 : 3,
  lieu(k) { const a = Cam.affluence(k), mi = Math.floor(S.t / 60), j = .9 + .2 * this.hz(k + mi); return { ...a, pers: Math.round(a.n * 6.5 * (.95 + .1 * this.hz(k + 'p' + mi))), pass: Math.round(a.n * (1 - a.att * .75) * 2.3 * j), nv: this.niv(a.n) }; },
  spec(k) {
    const R = S.reps.filter(r => r.k === k), en = R.find(r => S.t >= r.t && S.t < r.t + r.d), pr = R.find(r => r.t > S.t), r = en || pr, der = [...R].reverse().find(r => S.t >= r.t + r.d && S.t < r.t + r.d + 420), cap = PLACES[k] || 2000, a = Cam.affluence(k); if (!r && !der) return { cap, in: 0, et: 'Plus de séance aujourd’hui', p: 0, a };
    const q = r ? this.dem(r) : 0, m = r ? (r.t - S.t) / 60 : 0, pris = Math.min(1, q) * Math.max(0, Math.min(1, (24 - m) / 20)), inn = Math.round(cap * (der && !(m < 24 && r) ? a.pub / .95 : pris) / 5) * 5, plein = q >= 1 && r && m < 5.5, ref = r && q > 1 && m < 14 ? Math.round(cap * (q - 1) * Math.min(1, (14 - m) / 14) * (1 - this.ferme(k)) * (en ? Math.max(0, 1 + m / 15) : 1) / 5) * 5 : 0;
    return { cap, r, en, m, q, in: inn, p: Math.min(1, inn / cap), plein, ref, a, et: der && !(m < 24 && r) ? 'Sortie du public' : en ? 'Représentation en cours' : m > 24 ? 'Portes fermées, ouverture à ' + heure(r.t - 1440) : plein ? 'Complet' : 'Entrée du public' };
  },
  tic() {
    if (!S.hist) this.init();
    for (const e of ECRANS) { const x = S.ecr[e.id]; if (x?.fin && S.t > x.fin) { delete S.ecr[e.id]; UI.sale = 1; } }
    for (const r of S.reps) if (r.t > S.t && r.t - S.t < 4500) { const n = ECRANS.filter(e => S.ecr[e.id]?.m === 'rec' && S.ecr[e.id].k === r.k).length; if (n && S.reps.find(x => x.k === r.k && x.t > S.t) === r) r.boost = Math.min(.04 * n + .05, (r.boost || 0) + .00035 * Math.sqrt(n) * Math.min(6, S.t - (S.tfx || S.t))); }
    S.tfx = S.t; const d = S.hist.at(-1); if (!d || S.t - d.t >= 300) { const o = { t: S.t, p: this.entres() - this.sortis() }; for (const k of Cam.liste()) if (L(k).t !== 'spec') o[k] = this.lieu(k).pass; S.hist.push(o); }
  },
  courbe(cle, w = 90, h = 26, cl = '') { const V = S.hist.map(x => x[cle] || 0); if (V.length < 2) return `<svg width="${w}" height="${h}" aria-hidden="true"></svg>`; const M = Math.max(...V, 1); return `<svg class="cb1 ${cl}" viewBox="0 0 ${w} ${h}" ${cl ? 'preserveAspectRatio="none"' : `width="${w}" height="${h}"`} aria-hidden="true"><polyline points="${V.map((v, i) => `${(i / (V.length - 1) * (w - 2) + 1).toFixed(1)},${(h - 2 - v / M * (h - 5)).toFixed(1)}`).join(' ')}"/></svg>`; },
  pc: p => Math.floor(p * 100 + 1e-6) + '\u00a0%', // 100 % seulement quand c'est vraiment complet
  nb: n => String(Math.max(0, n)).replace(/\B(?=(\d{3})+$)/g, '\u202f'),
  pan() {
    const l = Cam.liste().filter(k => L(k).t !== 'spec' && k !== 'acces').map(k => ({ k, ...this.lieu(k) })).sort((a, b) => b.n - a.n), n = this.nb, tot = l.reduce((s, x) => s + x.pass, 0);
    return `<h2>Flux visiteurs</h2><div class="ch ch3"><div><b>${n(this.entres() - this.sortis())}</b>dans le parc</div><div><b>${n(this.entres())}</b>entrés aujourd’hui</div><div><b>${n(tot)}</b>passages par minute</div></div>${S.hist?.length > 1 ? `<div>${this.courbe('p', 340, 54, 'gr')}<p class="dim pt">Visiteurs présents depuis ${heure(S.hist[0].t)}</p></div>` : ''}
    <h3>Spectacles</h3><div>${Object.keys(S.P.s).map(k => { const x = this.spec(k), c = x.p >= .97 ? 'rou' : x.p > .8 ? 'ora' : ''; return `<div class="ag"><div class="r sp"><b>${esc(court(k))}${x.r ? `, ${heure(x.r.t)}` : ''}</b><span class="${x.plein && !x.en ? 'rou' : 'dim'}">${esc(x.et)}</span></div><div class="jl2"><div class="jau ${c}"><i style="width:${Math.round(x.p * 100)}%"></i></div><b class="${c}">${this.pc(x.p)}</b></div><div class="r sp"><span>${n(x.in)} sur ${n(x.cap)} places${x.a.n > 12 ? `, ${n(Math.round(x.a.n * 6.5))} personnes devant` : ''}${x.ref ? `<br><span class="rou">${n(x.ref)} visiteurs sans place</span>` : ''}</span><span class="r">${x.plein && x.m > -10 && !this.ferme(k) ? `<button data-ecp="acces|${k}">Annoncer « Accès terminé »</button>` : ''}<button data-vc="${k}">Caméra</button></span></div></div>`; }).join('')}</div>
    <h3>Allées et restaurants</h3><div>${l.map(x => `<div class="flx"><span><b>${esc(court(x.k))}</b><small>${n(x.pass)} passages par minute, ${n(x.pers)} personnes</small></span>${this.courbe(x.k, 64)}<b class="${this.NIV[x.nv][1]}">${this.NIV[x.nv][0]}</b><button data-vc="${x.k}">Voir</button></div>`).join('')}</div><p class="dim pt">Comptage simulé à partir des caméras. Capacités arrondies publiées par le parc, fréquentation inventée. Modifiables dans js/config.js.</p>`;
  }
};
