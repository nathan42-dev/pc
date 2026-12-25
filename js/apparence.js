// Apparence choisie et logo. Tout reste dans ce navigateur : le logo importé n'est jamais écrit dans le dépôt.
const APPARENCES = {
  foret: { n: 'Forêt', x: 'L’apparence actuelle, large et simple.' },
  regul: { n: 'Poste de régulation', x: 'Un logiciel de bureau classique : fenêtres à barre bleue, commandes serrées, états de l’équipe en bas.' },
  nuit: { n: 'Salle de nuit', x: 'Un écran sombre de salle de contrôle, carte assombrie, états de l’équipe en haut.', f: 'IBM+Plex+Sans+Condensed:wght@600;700;800&family=IBM+Plex+Sans:wght@400;500;600' },
  parc: { n: 'Aux couleurs du parc', x: 'Bandeau blanc avec grand logo, lie-de-vin et titres gravés.', f: 'Marcellus&family=Source+Sans+3:wght@400;500;600;700' }
};
const EMBLEME = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M8 8h9v6h9V8h12v6h9V8h9v28c0 12-12 18-24 24C20 54 8 48 8 36z" fill="#8f1d2c"/><path d="M12 12h1v6h17v-6h4v6h17v-6h1v24c0 9-9 14-20 19.500C21 50 12 45 12 36z" fill="#fff"/><path d="M27 22h10v8h8v10h-8v8H27v-8h-8V30h8z" fill="#c4122f"/></svg>');
const Apparence = {
  k: 'foret', logo: '', l(k, d) { try { return JSON.parse(localStorage.getItem('pcsecours.' + k)) ?? d; } catch { return d; } }, g(k, v) { try { localStorage.setItem('pcsecours.' + k, JSON.stringify(v)); return 1; } catch { return 0; } },
  mettre(k) { if (!APPARENCES[k]) k = 'foret'; this.k = k; document.documentElement.dataset.ap = k; const f = APPARENCES[k].f; if (f && !document.getElementById('ft-' + k)) { const l = document.createElement('link'); l.id = 'ft-' + k; l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${f}&display=swap`; document.head.append(l); } },
  mettreLogo(x) { this.logo = x || ''; document.documentElement.style.setProperty('--logo', `url("${this.logo || EMBLEME}")`); },
  init() { this.mettre(this.l('apparence', 'foret')); const x = this.l('logo', ''); this.mettreLogo(/^data:image\/png;base64,[\w+/=]+$/.test(x) ? x : ''); },
  importer(f) { return new Promise((ok, non) => { if (!/^image\//.test(f?.type)) return non('Choisissez une image, par exemple un fichier PNG ou SVG.'); const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { const w = i.naturalWidth || 600, h = i.naturalHeight || 300, r = Math.min(1, 640 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * r)); c.height = Math.max(1, Math.round(h * r)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); try { const d = c.toDataURL('image/png'); this.mettreLogo(d); ok(this.g('logo', d) ? 'Logo ajouté.' : 'Logo ajouté pour cette fois : le navigateur n’a pas pu l’enregistrer.'); } catch { non('Cette image ne peut pas être lue.'); } }; i.onerror = () => { URL.revokeObjectURL(u); non('Cette image ne peut pas être lue.'); }; i.src = u; }); },
  ouvrir() {
    const E = document.getElementById('exoC'); document.getElementById('exo').hidden = false; E.innerHTML = `<div class="r sp"><h2 style="font-size:28px">Apparence</h2><button id="exF" class="vert">Fermer</button></div><div class="ap4">${Object.entries(APPARENCES).map(([k, a], n) => `<button class="apc ${k === this.k ? 'on' : ''}" data-ap="${k}"><div class="mi m${n}"><i class="h"></i><i class="a"></i><i class="c"></i><i class="b"></i>${n === 1 || n === 2 ? `<div class="s">${'<i></i>'.repeat(8)}</div>` : ''}</div><b>${a.n}</b><span>${a.x}</span></button>`).join('')}</div>
    <h3>Logo</h3><p class="dim">Il s’affiche dans le bandeau, sur l’accueil, la carte, les caméras et le compte rendu. Il reste dans ce navigateur et n’est pas envoyé sur GitHub.</p><div class="r"><span class="lo" style="width:120px;height:64px"></span><label>Fichier du logo<input type="file" id="apL" accept="image/*"></label>${this.logo ? '<button id="apX">Retirer le logo</button>' : ''}</div><p id="apM" role="status"></p>`;
    document.getElementById('exF').onclick = () => { document.getElementById('exo').hidden = true; }; E.querySelectorAll('[data-ap]').forEach(b => { b.onclick = () => { this.mettre(b.dataset.ap); this.g('apparence', this.k); this.ouvrir(); if (typeof vue !== 'undefined') { vue.taille(); if (jeu) UI.tout(); } }; });
    document.getElementById('apL').onchange = async e => { let m; try { m = await this.importer(e.target.files[0]); } catch (x) { m = x; } this.ouvrir(); document.getElementById('apM').textContent = m; }; const x = document.getElementById('apX'); if (x) x.onclick = () => { this.g('logo', ''); this.mettreLogo(''); this.ouvrir(); };
  },
  // Tableau d'états et barre du bas, d'après ce que l'opérateur a noté
  maj() {
    if (!['regul', 'nuit', 'parc'].includes(this.k) || innerWidth < 1121) return; const sec = S.ag.filter(a => a.role === 'sec'), N = e => sec.filter(a => e.includes(a.tab.etat)).length;
    if (this.k !== 'parc') poser($('syn'), S.ag.map(a => `<button class="st ${a.tab.etat}" data-syn="${a.id}"><b>${esc(a.nom)}</b><small>${esc(resume(a))}</small></button>`).join('') + S.moy.map(m => `<button class="st ${m.et === 'base' ? 'moy' : 'inter'}" data-syn=""><b>${esc(m.nom)}</b><small>${esc(m.et === 'base' ? 'Disponible' : Moyens.statut(m))}</small></button>`).join(''));
    poser($('stat'), `<span>${esc(S.P.n)}</span><span>Secouristes au PC : ${N(['pc'])}</span><span>En poste : ${N(['poste'])}</span><span>En intervention : ${N(['inter'])}</span><span>Appels en attente : ${S.file.length}</span><span>${esc($('eIA').textContent)}</span><span>Simulation personnelle, non officielle</span>`);
  },
  // Carte assombrie, calculée une seule fois
  carte(im) { if (this.k !== 'nuit') return im; if (!this.cn) { const c = this.cn = document.createElement('canvas'); c.width = 1485; c.height = 2070; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 1485, 2070); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#47525a'; x.fillRect(0, 0, 1485, 2070); } return this.cn; }
};
Apparence.init();
