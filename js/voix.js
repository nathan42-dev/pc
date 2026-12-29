// Voix de la radio : voix du navigateur ou voix Piper, effet radio, et alternat (micro).
// Prénoms dont la terminaison trompe, pour attribuer une voix du bon genre
const PRENOMS_F = /^(manon|ines|agnes|carmen|marion|alison|lison|suzon|sharon|margaux|margot|iris|anais|lys|charlie|maud|astrid|ingrid|judith|edith|elisabeth|sarah|deborah|hannah|leah|noemi|assia|solen|gwenn|aurelie|megan|morgan|jennifer|esther|beatrix)$/, PRENOMS_H = /^(maxime|pierre|antoine|alexandre|guillaume|philippe|jerome|stephane|christophe|baptiste|patrice|fabrice|maurice|etienne|georges?|gilles|jacques|yves|charles|jules|jeremie|elie|noe|timothee|barnabe|andre|rene|herve|aime|luca|noa|sacha|andrea|nicola|matthias|ugo|eustache|blaise|ambroise|gustave|achille|hippolyte|theophile|basile|cyrille|emile|ulysse|isidore|theodore|anatole|dominique|claude|serge|karim|nathan|moise|come|aristide|alphonse|eugene)$/;
const genre = nom => { const n = norm(nom).split(' ')[0]; return PRENOMS_F.test(n) ? 'f' : PRENOMS_H.test(n) ? 'h' : /[ea]$/.test(n) ? 'f' : 'h'; };

// ---------- Effet radio ----------
const EFFETS = { radio: [null, { b: 230, h: 4300, d: 1.6, s: .006 }, { b: 380, h: 3000, d: 3.2, s: .013 }, { b: 520, h: 2500, d: 8, s: .028 }], tel: { b: 300, h: 3400, d: 1.4, s: .002 } };
const Effet = {
  // Bande étroite, bosse dans les médiums, légère saturation puis niveau tenu : ce que fait un vrai portatif
  chaine(c, sortie, e) {
    const g = c.createGain(); if (!e) { g.connect(sortie); return g; }
    const f = (type, hz, q = .8, gain = 0) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = hz; x.Q.value = q; x.gain.value = gain; return x; };
    const w = c.createWaveShaper(), t = new Float32Array(1025), k = c.createDynamicsCompressor(), z = c.createGain(); for (let i = 0; i < 1025; i++) t[i] = Math.tanh((i / 512 - 1) * e.d * 1.6) / Math.tanh(e.d * 1.6); w.curve = t; w.oversample = '2x'; k.threshold.value = -20; k.ratio.value = 6; k.attack.value = .004; k.release.value = .12; z.gain.value = .66 / (1 + e.d * .13);
    [g, f('highpass', e.b), f('highpass', e.b), f('peaking', 1600, .9, 5), w, f('highpass', e.b * .8), f('lowpass', e.h), f('lowpass', e.h), k, z, sortie].reduce((a, b) => (a.connect(b), b)); return g;
  },
  bruit(c) { if (this.b?.sampleRate === c.sampleRate) return this.b; const b = this.b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; },
  fond(c, sortie, e) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.bruit(c); s.loop = true; f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = .6; g.gain.value = 0; s.connect(f).connect(g).connect(sortie); s.start(0, Math.random() * 2); return { g: g.gain, arret: t => s.stop(t) }; },
  // Prise d'alternat au début, fermeture du silencieux à la fin
  ouvre(c, o, e, t) { o.g.setValueAtTime(e.s * 7, t); o.g.exponentialRampToValueAtTime(e.s, t + .11); },
  ferme(c, o, e, t) { o.g.cancelScheduledValues(t); o.g.setValueAtTime(e.s, t); o.g.linearRampToValueAtTime(e.s * 9, t + .03); o.g.setValueAtTime(e.s * 9, t + .13); o.g.linearRampToValueAtTime(0, t + .16); o.arret(t + .2); }
};

// ---------- Voix Piper, calculées dans le navigateur ----------
const HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/';
const PACKS = { siwis: { n: 'Siwis', u: 'siwis/medium/fr_FR-siwis-medium.onnx', mo: 63, d: 'une femme', v: [['Siwis', 'f', 0]] }, tom: { n: 'Tom', u: 'tom/medium/fr_FR-tom-medium.onnx', mo: 64, d: 'un homme', v: [['Tom', 'h', 0]] }, upmc: { n: 'Jessica et Pierre', u: 'upmc/medium/fr_FR-upmc-medium.onnx', mo: 77, d: 'une femme et un homme', v: [['Jessica', 'f', 0], ['Pierre', 'h', 1]] }, gilles: { n: 'Gilles', u: 'gilles/low/fr_FR-gilles-low.onnx', mo: 63, d: 'un homme, son un peu moins net', v: [['Gilles', 'h', 0]] } };
const Piper = {
  la: new Set(), av: {}, w: null, no: 0, att: new Map(), memo: new Map(), err: '', C: 'pcsecours-voix',
  possible() { return !window.claude?.use && /^https?:$/.test(location.protocol) && !!window.caches && !!window.Worker; },
  async init() { if (!this.possible()) return; try { const c = await caches.open(this.C); for (const k in PACKS) if (await c.match(HF + PACKS[k].u) && await c.match(HF + PACKS[k].u + '.json')) this.la.add(k); if (Voix.r.m === 'piper' && this.la.size) this.reveil(); } catch { } },
  voix() { return [...this.la].flatMap(k => PACKS[k].v.map(([n, sx, sp]) => ({ k: 'p:' + n, n, sx, sp, pack: k }))); },
  async charger(k) {
    if (this.av[k] != null) return; this.av[k] = 0; this.err = ''; Voix.panneau(); const u = HF + PACKS[k].u;
    try {
      const c = await caches.open(this.C); navigator.storage?.persist?.().catch(() => { }); const j = await fetch(u + '.json'); if (!j.ok) throw Error('réponse ' + j.status); const cfg = await j.text(); JSON.parse(cfg);
      const r = await fetch(u); if (!r.ok) throw Error('réponse ' + r.status); const tot = +r.headers.get('content-length') || PACKS[k].mo * 1e6, l = r.body.getReader(), m = []; let n = 0, vu = 0; for (; ;) { const { done, value } = await l.read(); if (done) break; m.push(value); n += value.length; if (n - vu > 1.5e6) { vu = n; this.av[k] = Math.min(99, Math.round(n / tot * 100)); const b = document.querySelector(`[data-pav="${k}"]`); if (b) b.textContent = `Téléchargement, ${this.av[k]} %`; } }
      if (n < 1e6) throw Error('fichier incomplet'); await c.put(u, new Response(new Blob(m))); await c.put(u + '.json', new Response(cfg)); this.la.add(k); this.reveil();
    } catch (e) { this.err = `La voix ${PACKS[k].n} n’a pas pu être téléchargée (${e.name === 'QuotaExceededError' ? 'espace insuffisant dans le navigateur' : e.message}). Vérifiez la connexion, puis réessayez.`; }
    delete this.av[k]; Voix.panneau();
  },
  async oter(k) { const c = await caches.open(this.C); await c.delete(HF + PACKS[k].u); await c.delete(HF + PACKS[k].u + '.json'); this.la.delete(k); this.w?.terminate(); this.w = null; this.casse('voix supprimée'); this.memo.clear(); Voix.panneau(); },
  casse(x) { for (const a of this.att.values()) a.ko(Error(x)); this.att.clear(); },
  ouvrier() {
    if (this.w) return this.w; const w = this.w = new Worker('js/voix-moteur.js'); w.postMessage({ cdn: { ort: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/', phon: 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/', cache: this.C } });
    w.onmessage = ({ data: d }) => { const a = this.att.get(d.id); if (!a) return; this.att.delete(d.id); if (d.err) { if (d.err !== 'annulé') { this.err = `Le moteur vocal a échoué (${d.err.slice(0, 140)}). Les voix du navigateur prennent le relais.`; Voix.panneau(); } a.ko(Error(d.err)); } else { if (d.ms) this.ms = d.ms; if (this.err.startsWith('Le moteur')) this.err = ''; a.ok(d); } };
    w.onerror = e => { this.err = 'Le moteur vocal n’a pas pu démarrer. Les voix du navigateur prennent le relais.'; this.casse('moteur'); this.w = null; Voix.panneau(); }; return w;
  },
  demande(o) { return new Promise((ok, ko) => { const id = ++this.no; this.att.set(id, { ok, ko }); this.ouvrier().postMessage({ id, ...o }); }); },
  // Charge les modèles d'avance, pour que le premier message parte sans attendre
  reveil() { for (const k of this.la) this.demande({ url: HF + PACKS[k].u, prepare: 1 }).catch(() => { }); },
  son(v, texte) { const k = v.k + '|' + texte; let p = this.memo.get(k); if (!p) { p = this.demande({ url: HF + PACKS[v.pack].u, sp: v.sp, texte }); p.catch(() => this.memo.delete(k)); this.memo.set(k, p); if (this.memo.size > 50) this.memo.delete(this.memo.keys().next().value); } return p; },
  annuler() { this.w?.postMessage({ avant: this.no }); }
};

// ---------- Voix du navigateur ----------
const NAT = /natural|online|neural|premium|enhanced|améliorée|google|siri/i, NOM_F = /denise|eloise|vivienne|brigitte|celeste|coralie|jacqueline|josephine|yvette|hortense|julie|charline|sylvie|ariane|amelie|audrey|aurelie|marie|virginie|google francais|jenny|aria|sonia|zira|samantha|elvira|helena|laura|female/, NOM_H = /henri|remy|alain|claude|jerome|maurice|yves|paul|gerard|antoine|jean|thierry|fabrice|thomas|nicolas|daniel|jacques|guy|ryan|david|mark|alvaro|pablo|jorge|male/;
const Voix = {
  on: true, tts: null, dic: null, rec: null, ecoute: false, r: { m: 'nav', fx: 2, vol: 1, vit: 1, non: {}, qui: {} }, file: [], joue: null, tour: 0,
  async init() {
    this.r = { ...this.r, ...lire('voix', {}) }; if (window.speechSynthesis) speechSynthesis.addEventListener?.('voiceschanged', () => this.panneau()); if (!window.claude?.use) Piper.init().then(() => this.panneau());
    if (window.claude?.use) { claude.use('tts').then(t => { this.tts = t; }).catch(() => { }); claude.use('dictation').then(d => { if (d) { this.dic = d; let base = ''; d.onPartial(({ text }) => entendu(base + ' ' + text, false)); d.onFinal(({ text }) => { base += ' ' + text; entendu(base, false); }); d.onState(({ state }) => { const av = this.ecoute; this.ecoute = state === 'listening'; if (this.ecoute && !av) base = ''; if (av && !this.ecoute) entendu(null, true); majMicro(); }); majMicro(); } }).catch(() => { }); return; }
    const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (R) { const r = this.rec = new R(); r.lang = 'fr-FR'; r.continuous = true; r.interimResults = true; r.onresult = e => entendu([...e.results].map(x => x[0].transcript).join(' '), false); r.onend = () => { if (this.ecoute) { this.ecoute = false; entendu(null, true); majMicro(); } }; r.onerror = e => { if (e.error === 'not-allowed') { this.rec = null; } }; }
    majMicro();
  },
  dispo() { return !!(this.dic || this.rec); },
  presse() { if (this.ecoute || !this.dispo()) return; this.taire(); Son.emet(); if (this.dic) this.dic.start().catch(() => { }); else { try { this.rec.start(); this.ecoute = true; } catch { } } majMicro(); },
  lache() { if (!this.ecoute) return; if (this.dic) this.dic.stop().catch(() => { }); else try { this.rec.stop(); } catch { } },
  piper() { return this.r.m === 'piper' && Piper.la.size > 0; },
  navig(lg = 'fr') {
    let l = []; try { l = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(lg)); } catch { } const nat = l.some(v => NAT.test(v.name));
    return l.map(v => { const n = norm(v.name), fr = /^fr[-_]fr$/i.test(v.lang) || lg !== 'fr', na = NAT.test(v.name), k = 'n:' + v.voiceURI; return { k, v, n: v.name.replace(/^Microsoft /, '').replace(/ Online \(Natural\).*| - .*$/, '').trim(), pays: v.lang.slice(-2).toUpperCase(), na, sx: NOM_F.test(n) ? 'f' : NOM_H.test(n) ? 'h' : '', ok: k in this.r.non ? !this.r.non[k] : nat ? na && fr : fr || !l.some(z => /^fr[-_]fr$/i.test(z.lang)) }; }).sort((a, b) => b.na - a.na || (b.pays === 'FR') - (a.pays === 'FR') || a.n.localeCompare(b.n));
  },
  liste() { return this.piper() ? Piper.voix().filter(v => !this.r.non[v.k]) : this.navig().filter(v => v.ok); },
  // Une voix fixe par personne : choisie dans les réglages, sinon répartie dans l'ordre de l'équipe
  pour(id, sx, nom, lg) {
    if (lg) { const l = this.navig(lg); return l.length ? { ...l[0], var: 1 } : null; }
    const l = this.liste(), ch = nom && this.r.qui[nom], fixe = ch && [...(this.piper() ? Piper.voix() : this.navig())].find(v => v.k === ch); if (fixe) return { ...fixe, var: 1 };
    let g = l.filter(v => v.sx === sx); if (!g.length) { if (this.piper()) { const n = this.navig().filter(v => v.ok && v.sx === sx); if (n.length) g = n; } if (!g.length) g = l.filter(v => !v.sx); } if (!g.length) g = l; if (!g.length) return null;
    let rg = id; if (nom) { const n = (S ? S.ag.filter(a => a.sx === sx).map(a => a.nom) : [...reg.sec, ...reg.secu, ...reg.inc].filter(x => genre(x) === sx)).indexOf(nom); if (n >= 0) rg = n; } return { ...g[rg % g.length], var: [1, .955, 1.045, .975, 1.025][Math.floor(rg / g.length) % 5] };
  },
  texte(x) { return x.replace(/\bPC\b/g, 'Pécé').replace(/\bSAMU\b/g, 'Samu').replace(/XVIIIe/g, 'dix-huitième').replace(/\bOK\b/g, 'O.K.').replace(/\b(\d{1,2}):(\d\d)\b/g, (_, h, m) => `${+h} heure${+h > 1 ? 's' : ''}${+m ? ' ' + +m : ''}`).replace(/(\d+)\/(\d+)/g, '$1 $2').replace(/[«»]/g, ' ').replace(/\s+([.,])/g, '$1').replace(/\s+/g, ' ').trim(); },
  morceaux(t) { const o = []; for (const p of t.match(/[^.!?]+[.!?…]*\s*/g) || [t]) { const d = o.length - 1; if (d >= 0 && o[d].length + p.length < 90) o[d] += p; else o.push(p); } return o.map(x => x.trim()).filter(x => /[\p{L}\d]/u.test(x)); },
  // o : canal, nom, lg (langue étrangère), fin (appelée une fois le message terminé), v (voix imposée, pour l'essai)
  dire(x, id = 0, sx = 'h', o = {}) {
    if (!this.on || !x) { o.fin?.(); return; } const m = { ...o, id, sx, t: o.lg ? x : this.texte(x) }; m.v = o.v || this.pour(id, sx, o.nom, o.lg); m.p = this.tts ? [m.t] : this.morceaux(m.t);
    if (m.v?.pack) m.sons = m.p.map(p => { const s = Piper.son(m.v, p); s.catch(() => { }); return s; });
    this.file.push(m); while (this.file.length > 6) this.file.shift().fin?.(); if (!this.joue) this.suite();
  },
  async suite() {
    const n = this.tour; for (let m; n === this.tour && (m = this.file.shift());) { this.joue = m; try { await this.emission(m, () => n !== this.tour); } catch (e) { console.warn('voix', e); } if (n !== this.tour) return; m.fin?.(); await new Promise(r => setTimeout(r, 180)); } if (n === this.tour) this.joue = null;
  },
  async emission(m, coupe) {
    const c = Son.c, tel = m.canal === 'TEL', e = tel ? (this.r.fx ? EFFETS.tel : null) : EFFETS.radio[this.r.fx], pause = ms => new Promise(r => setTimeout(r, ms)); let fond, vol, reste = m.p;
    if (c && c.state !== 'running') await Promise.race([c.resume?.(), pause(300)]); const vif = c?.state === 'running'; if (vif) { vol = c.createGain(); vol.gain.value = this.r.vol; vol.connect(c.destination); this.sortie = vol; }
    const ouvre = () => { if (vif && e && !fond) { fond = Effet.fond(c, vol, e); Effet.ouvre(c, fond, e, c.currentTime + .01); return pause(tel ? 40 : 130); } };
    try {
      if (m.sons && vif) { const ent = Effet.chaine(c, vol, e); try { while (reste.length) { const d = await m.sons[m.p.length - reste.length]; if (coupe()) return; await ouvre(); if (coupe()) return; await this.jouer(c, ent, d, m, e); if (coupe()) return; reste = reste.slice(1); } } catch (x) { if (coupe()) return; m = { ...m, v: this.navig().find(v => v.ok && v.sx === m.sx) || this.navig().find(v => v.ok) }; } }
      for (const p of reste) { await ouvre(); if (coupe()) return; await this.systeme(p, m); if (coupe()) return; }
    } finally { if (fond) { if (coupe()) fond.arret(c.currentTime + .02); else { Effet.ferme(c, fond, e, c.currentTime + .02); await pause(200); } } }
  },
  jouer(c, ent, d, m, e) {
    return new Promise(ok => {
      const a = d.son; let q = 0; for (let i = 0; i < a.length; i++) q += a[i] * a[i]; const s = c.createBufferSource(), b = c.createBuffer(1, a.length, d.hz), g = c.createGain(); b.copyToChannel(a, 0); s.buffer = b; s.playbackRate.value = (m.v.var || 1) * this.r.vit; g.gain.value = .11 / Math.max(.01, Math.sqrt(q / a.length)) * (e ? 1 : 1.1);
      // Message haché : de courtes coupures, là où le texte affiché porte « … »
      const dur = b.duration / s.playbackRate.value, t0 = c.currentTime + .02, base = g.gain.value; if (m.canal !== 'TEL' && /…/.test(m.t)) for (let t = .4 + Math.random() * .5; t < dur - .3; t += .7 + Math.random() * 1.1) { g.gain.setValueAtTime(base * .04, t0 + t); g.gain.setValueAtTime(base, t0 + t + .1 + Math.random() * .16); }
      const fini = () => { clearTimeout(f); this.arr = null; ok(); }, f = setTimeout(fini, dur * 1000 + 1500); s.onended = fini; this.arr = () => { try { s.stop(); } catch { } fini(); }; s.connect(g).connect(ent); s.start(t0);
    });
  },
  systeme(p, m) {
    if (this.tts) return Promise.race([Promise.resolve(this.tts.speak(p.slice(0, 900), { voice: (m.sx === 'f' ? ['airy', 'glassy'] : ['buttery', 'rounded'])[m.id % 2], rate: 1.05 * this.r.vit, language: m.lg || 'fr' })).catch(() => { }).then(() => { }), new Promise(r => { this.arr = r; })]);
    return new Promise(ok => {
      if (!window.speechSynthesis || m.lg && !m.v?.v) return ok(); const u = this.u = new SpeechSynthesisUtterance(p), v = m.v?.v; u.lang = v?.lang || 'fr-FR'; if (v) u.voice = v; u.rate = (v && NAT.test(v.name) ? 1.06 : 1.1) * this.r.vit; u.pitch = 1 + ((m.v?.var || 1) - 1) * 1.6; u.volume = Math.min(1, this.r.vol);
      const fini = () => { clearTimeout(f); this.arr = null; ok(); }, f = setTimeout(() => { speechSynthesis.cancel(); fini(); }, 5000 + p.length * 130); u.onend = u.onerror = fini; this.arr = fini; speechSynthesis.speak(u);
    });
  },
  taire() { this.tour++; this.file = []; this.joue = null; Piper.annuler(); const a = this.arr; this.arr = null; a?.(); try { this.tts?.stop()?.catch?.(() => { }); } catch { } try { speechSynthesis.cancel(); } catch { } },

  // ---------- Réglages ----------
  garde() { garder('voix', this.r); },
  essai(v, sx, nom) { const on = this.on; this.taire(); Son.init(); this.on = true; this.dire('PC pour ' + (nom || 'Léa') + '. Je suis en poste au Dernier Panache, à l’écoute sur ce canal. Rien à signaler.', 0, sx || v?.sx || 'h', { v: v || undefined, nom, canal: 'PC' }); this.on = on; },
  panneau(neuf) {
    const z = $('rV'); if (!z || !neuf && $('reg').hidden) return; const r = this.r, art = !!window.claude?.use, pi = r.m === 'piper', l = pi ? Piper.voix() : this.navig(), nat = this.navig().filter(v => v.na).length, op = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${k}" ${k === String(v) ? 'selected' : ''}>${n}</option>`).join('');
    const corps = art ? '<p class="dim pt">Dans cette version hébergée par Claude, seules ses quatre voix sont disponibles. Les voix Piper et les voix de votre navigateur fonctionnent dans la version GitHub.</p>' : pi ? (Piper.possible() ? `<p class="dim pt">Ces voix sont calculées sur votre ordinateur, sans rien installer. Chacune se télécharge une fois et reste dans ce navigateur. Prenez les trois premières pour avoir deux femmes et deux hommes.</p><div class="vx">${Object.entries(PACKS).map(([k, p]) => `<div><span><b>${p.n}</b><small>${p.d}, ${p.mo} Mo</small></span>${Piper.av[k] != null ? `<em data-pav="${k}">Téléchargement, ${Piper.av[k]} %</em>` : Piper.la.has(k) ? `<em>Prête</em><button data-pot="${k}">Supprimer</button>` : `<button data-pch="${k}" class="vert">Télécharger</button>`}</div>`).join('')}</div>${Piper.la.size ? '' : '<p>Tant qu’aucune voix n’est téléchargée, le jeu garde les voix du navigateur.</p>'}` : '<p class="rou">Les voix Piper ont besoin de la version en ligne du jeu (votre page GitHub). Elles ne marchent pas quand le fichier est ouvert directement depuis le disque.</p>') : `<p class="dim pt">${nat ? `${nat} voix naturelle${nat > 1 ? 's' : ''} trouvée${nat > 1 ? 's' : ''}, le jeu les prend en premier.` : 'Aucune voix naturelle trouvée dans ce navigateur. Ouvrez le jeu dans Microsoft Edge pour en avoir plusieurs, ou choisissez les voix Piper.'} Avec ces voix, le souffle et les clics de la radio s’ajoutent autour de la parole, mais la voix elle-même ne peut pas être déformée.</p>`;
    const equipe = [...reg.sec, ...reg.secu, ...reg.inc].filter((x, i, a) => a.indexOf(x) === i);
    z.innerHTML = `${art ? '' : `<label>Voix utilisées<select id="vM">${op({ nav: 'Voix du navigateur', piper: 'Voix naturelles Piper, avec le vrai effet radio' }, r.m)}</select></label>`}${corps}${Piper.err && !art ? `<p class="rou" role="alert">${esc(Piper.err)}</p>` : ''}
    <div class="g2"><label>Effet radio<select id="vF">${op({ 0: 'Aucun', 1: 'Léger', 2: 'Normal', 3: 'Fort, mauvaise réception' }, r.fx)}</select></label><label>Débit de parole<select id="vD">${op({ .9: 'Lent', 1: 'Normal', 1.12: 'Rapide' }, r.vit)}</select></label><label>Volume<input id="vV" type="range" min="0.2" max="1.6" step="0.1" value="${r.vol}"></label></div>
    ${l.length ? `<details ${this.ouv ? 'open' : ''} id="vL"><summary>Écouter et choisir les voix (${l.length})</summary><p class="dim pt">Décochez celles que vous ne voulez pas entendre.</p><div class="vx">${l.map((v, i) => `<div><label class="co"><input type="checkbox" data-vk="${i}" ${(pi ? !r.non[v.k] : v.ok) ? 'checked' : ''}><span>${esc(v.n)}<small>${[{ f: 'femme', h: 'homme' }[v.sx], pi ? '' : v.na ? 'naturelle' : 'synthétique', v.pays && v.pays !== 'FR' ? 'accent ' + ({ CA: 'canadien', BE: 'belge', CH: 'suisse' }[v.pays] || v.pays) : ''].filter(Boolean).join(', ')}</small></span></label><button data-ve="${i}">Écouter</button></div>`).join('')}</div></details>
    <details ${this.ouv2 ? 'open' : ''} id="vQ"><summary>Une voix pour chaque personne</summary><p class="dim pt">En automatique, chacun garde la même voix pendant tout le service.</p><div class="vx">${equipe.map((n, i) => `<div><label>${esc(n)}<select data-vq="${i}">${op({ '': 'Automatique', ...Object.fromEntries(l.map(v => [esc(v.k), esc(v.n)])) }, esc(r.qui[n] || ''))}</select></label><button data-vp="${i}">Écouter</button></div>`).join('')}</div></details>` : ''}<div class="r"><button id="vE">Écouter un message radio</button></div>`;
    const maj = () => { this.garde(); this.panneau(); }; if ($('vM')) $('vM').onchange = e => { r.m = e.target.value; this.taire(); if (this.piper()) Piper.reveil(); maj(); }; $('vF').onchange = e => { r.fx = +e.target.value; this.garde(); }; $('vD').onchange = e => { r.vit = +e.target.value; this.garde(); }; $('vV').onchange = e => { r.vol = +e.target.value; this.garde(); }; $('vE').onclick = () => this.essai(null, 'h', reg.sec[0]);
    if ($('vL')) { $('vL').ontoggle = e => { this.ouv = e.target.open; }; $('vQ').ontoggle = e => { this.ouv2 = e.target.open; }; }
    for (const b of z.querySelectorAll('[data-pch]')) b.onclick = () => Piper.charger(b.dataset.pch); for (const b of z.querySelectorAll('[data-pot]')) b.onclick = () => Piper.oter(b.dataset.pot);
    for (const b of z.querySelectorAll('[data-vk]')) b.onchange = () => { r.non[l[b.dataset.vk].k] = !b.checked; this.garde(); }; for (const b of z.querySelectorAll('[data-ve]')) b.onclick = () => this.essai(l[b.dataset.ve]);
    for (const b of z.querySelectorAll('[data-vq]')) b.onchange = () => { const n = equipe[b.dataset.vq]; if (b.value) r.qui[n] = b.value; else delete r.qui[n]; this.garde(); }; for (const b of z.querySelectorAll('[data-vp]')) b.onclick = () => { const n = equipe[b.dataset.vp]; this.essai(null, genre(n), n); };
  }
};
