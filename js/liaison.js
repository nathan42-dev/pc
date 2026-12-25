// Liaison entre le jeu et le poste formateur. Trois chemins, utilisés ensemble quand ils existent :
// 1. même navigateur (BroadcastChannel) ; 2. version claude.ai (salle de la page) ; 3. site en ligne : liaison directe par code (PeerJS).
const Liaison = {
  id: Math.random().toString(36).slice(2, 10), role: 'jeu', bc: null, salle: null, pair: null, fils: [], recu: null, code: '', etatPair: 'arret', surEtat: null,
  l(k, d) { try { return JSON.parse(localStorage.getItem('pcsecours.' + k)) ?? d; } catch { return d; } }, g(k, v) { try { localStorage.setItem('pcsecours.' + k, JSON.stringify(v)); } catch { } },
  art() { return !!window.claude?.use; }, enLigne() { return /^https?:$/.test(location.protocol); },
  init(recu) {
    this.recu = recu; const entrer = d => { if (d && typeof d === 'object' && !Array.isArray(d) && d.de !== this.id && d.vers === this.role) this.recu(d); }; this.entrer = entrer;
    try { this.bc = new BroadcastChannel('pcsecours'); this.bc.onmessage = e => entrer(e.data); } catch { }
    if (this.art()) window.claude.use('room').then(r => { if (!r) return; this.salle = r; r.on('liaison', m => { if (!m.sameTab && !m.guest) entrer(m.data); }, () => { this.salle = null; }); this.surEtat?.(); }).catch(() => { });
  },
  envoyer(d) {
    d.de = this.id; try { this.bc?.postMessage(d); } catch { } for (const f of this.fils) if (f.open) try { f.send(d); } catch { }
    if (this.salle) { let x = d; const n = o => new TextEncoder().encode(JSON.stringify(o)).length; if (d.e?.inc && n(d) > 3900) { x = { ...d, e: { ...d.e, inc: d.e.inc.slice(0, 8), file: d.e.file.slice(0, 5) } }; if (n(x) > 3900) x.e.ag = x.e.ag.map(a => ({ ...a, x: a.x.slice(0, 18) })); } this.salle.emit('liaison', x).catch(() => { }); }
  },
  dire(e) { this.etatPair = e; this.surEtat?.(); },
  charger(src) { return new Promise((ok, non) => { if (document.querySelector(`script[data-l="${src}"]`)?._ok) return ok(); const s = document.createElement('script'); s.src = src; s.dataset.l = src; s.onload = () => { s._ok = 1; ok(); }; s.onerror = non; document.head.append(s); }); },
  nouveauCode() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(100000 + a[0] % 900000); },
  couper() { clearTimeout(this.rt); const p = this.pair; this.pair = null; this.fils = []; try { p?.destroy(); } catch { } },
  // Côté jeu : attend les formateurs sur son code
  async heberger() {
    if (this.pair || this.enCours || this.art() || !this.enLigne()) return; this.enCours = 1; this.code = this.code || this.l('code', '') || this.nouveauCode(); this.g('code', this.code); this.dire('ouverture');
    try { await this.charger('js/lib/peerjs.min.js'); } catch { this.enCours = 0; return this.dire('sansreseau'); } this.enCours = 0; if (this.role !== 'jeu') return;
    const p = this.pair = new Peer('pcsecours-fr-' + this.code, LIAISON); p.on('open', () => { this.essais = 0; this.g('relier', Date.now()); this.dire('attente'); });
    p.on('connection', c => { c.on('open', () => { this.fils.push(c); this.dire('relie'); }); c.on('data', this.entrer); const f = () => { this.fils = this.fils.filter(x => x !== c); if (this.pair === p) this.dire(this.fils.length ? 'relie' : 'attente'); }; c.on('close', f); c.on('error', f); });
    p.on('disconnected', () => { if (this.pair === p && !p.destroyed) setTimeout(() => { if (this.pair === p && !p.destroyed && p.disconnected) p.reconnect(); }, 2000); });
    p.on('error', e => { if (this.pair !== p) return; if (e.type === 'unavailable-id') { this.essais = (this.essais || 0) + 1; this.couper(); if (this.essais > 3) { this.code = this.nouveauCode(); this.essais = 0; } this.rt = setTimeout(() => this.heberger(), 2500); } else if (['network', 'server-error', 'socket-error', 'socket-closed', 'browser-incompatible'].includes(e.type) && !this.fils.length) { this.couper(); this.dire('sansreseau'); this.rt = setTimeout(() => this.heberger(), 8000); } });
  },
  // Côté formateur : rejoint le jeu qui affiche ce code
  async rejoindre(code) {
    this.couper(); this.code = code; this.dire('ouverture'); try { await this.charger('js/lib/peerjs.min.js'); } catch { return this.dire('sansreseau'); } if (this.role !== 'formateur' || this.code !== code) return;
    const p = this.pair = new Peer(LIAISON), refaire = (e, t = 4000) => { if (this.pair !== p) return; this.couper(); this.dire(e); this.rt = setTimeout(() => { if (this.role === 'formateur' && this.code === code) this.rejoindre(code); }, t); };
    p.on('open', () => { const c = p.connect('pcsecours-fr-' + code, { reliable: true }), t = setTimeout(() => refaire('bloque'), 15000); c.on('open', () => { clearTimeout(t); this.fils = [c]; this.g('codeF', code); this.dire('relie'); this.envoyer({ vers: 'jeu' }); }); c.on('data', this.entrer); c.on('close', () => { clearTimeout(t); refaire('perdu', 1500); }); p.on('error', () => clearTimeout(t)); });
    p.on('error', e => refaire(e.type === 'peer-unavailable' ? 'inconnu' : 'sansreseau'));
  },
  qr(texte) { const q = qrcode(0, 'M'); q.addData(texte); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`; return `<svg viewBox="0 0 ${n + 6} ${n + 6}" width="184" height="184" role="img" aria-label="QR code du poste formateur" style="background:#fff;max-width:100%"><path d="${d}" fill="#000"/></svg>`; }
};

// Poste formateur complet : état de la liaison, code à saisir si besoin, puis le panneau de commandes.
function posteFormateur(R) {
  Liaison.role = 'formateur'; Liaison.couper(); const code = Liaison.enLigne() && !Liaison.art(); let vu = 0, vuJeu = 0, src = '', dernier = null;
  R.innerHTML = `<section class="bl" id="liB"><p id="liE" role="status" style="font-weight:600"></p>${code ? `<form id="liF" class="r"><label>Code affiché par le jeu<input id="liC" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="6 chiffres" style="width:150px"></label><button class="vert" style="align-self:end">Relier</button></form>` : ''}</section><div id="liP" style="margin-top:14px"></div>`;
  const q = i => R.querySelector('#' + i), pan = panneauFormateur(q('liP'), c => { if (!dernier?.jeu || Date.now() - vuJeu > 9000) return false; Liaison.envoyer({ vers: 'jeu', pour: src, c }); return true; });
  const dire = () => {
    const n = Date.now(), ok = n - vu < 9000; if (!ok && dernier) { dernier = null; pan({ jeu: 0 }); }
    q('liE').textContent = ok ? dernier?.jeu ? 'Relié au jeu.' : 'Relié. Démarrez la simulation sur l’ordinateur du jeu.' : Liaison.art() ? 'Recherche du jeu. Ouvrez aussi cette page sur l’ordinateur, avec le même compte, et démarrez la simulation.' : !code ? 'Recherche du jeu dans ce navigateur.' : { ouverture: 'Connexion en cours…', inconnu: 'Aucun jeu ne répond à ce code. Sur l’ordinateur, ouvrez Menu puis « Poste formateur », et vérifiez le code. Nouvel essai en cours.', bloque: 'Le jeu est trouvé, mais le réseau empêche la liaison. Mettez les deux appareils sur le même Wi-Fi.', perdu: 'Liaison perdue, reconnexion…', sansreseau: 'Le service de mise en relation ne répond pas. Vérifiez Internet. Nouvel essai en cours.', relie: 'Relié, en attente du jeu…' }[Liaison.etatPair] || 'Sur l’ordinateur du jeu, ouvrez Menu puis « Poste formateur », et tapez ici le code affiché.'; q('liE').className = ok ? 'ver' : '';
    if (code) q('liF').hidden = ok;
  };
  Liaison.recu = d => { const e = d.e, n = Date.now(); if (!e || typeof e !== 'object') return; if (e.jeu ? src && src !== d.de && n - vuJeu < 6000 : n - vuJeu < 6000 && d.de !== src) return; vu = n; src = d.de; if (e.jeu) vuJeu = n; else vuJeu = 0; dernier = e; try { pan(e); } catch (x) { console.error(x); } dire(); };
  Liaison.surEtat = dire; const ping = () => { Liaison.envoyer({ vers: 'jeu' }); dire(); }, t = setInterval(ping, 2500), vis = () => { if (!document.hidden) { ping(); if (code && Liaison.code && !Liaison.fils.some(f => f.open) && Date.now() - vu > 9000 && Liaison.etatPair !== 'ouverture') Liaison.rejoindre(Liaison.code); } }; document.addEventListener('visibilitychange', vis);
  if (code) { q('liF').onsubmit = ev => { ev.preventDefault(); const c = q('liC').value.replace(/\D/g, ''); if (c.length === 6) Liaison.rejoindre(c); else { q('liE').textContent = 'Le code comporte 6 chiffres.'; } }; const h = location.hash.slice(1); q('liC').value = /^\d{6}$/.test(h) ? h : Liaison.l('codeF', ''); if (/^\d{6}$/.test(h)) Liaison.rejoindre(h); }
  ping(); return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); Liaison.surEtat = null; Liaison.couper(); Liaison.code = ''; Liaison.role = 'jeu'; };
}
