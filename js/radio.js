// Voix, alternat, sons et IA (facultative). Sans IA, le jeu fonctionne entièrement avec des dialogues écrits.
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’\-.,!?;:]/g, ' ').replace(/\s+/g, ' ').trim();
const Son = {
  c: null, on: true,
  init() { try { this.c ||= new (window.AudioContext || window.webkitAudioContext)(); this.c.resume?.(); } catch { } },
  n(f, d, l, v = .04, type = 'sine') { if (!this.c || !this.on) return; const t = this.c.currentTime + d, o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.setValueAtTime(v, t + l - .02); g.gain.linearRampToValueAtTime(0, t + l); o.connect(g).connect(this.c.destination); o.start(t); o.stop(t + l); },
  souffle(l = .12) { if (!this.c || !this.on) return; const b = this.c.createBuffer(1, this.c.sampleRate * l, this.c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .045; const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; s.buffer = b; s.connect(f).connect(this.c.destination); s.start(); },
  appel() { this.souffle(.15); this.n(1250, .12, .09, .035, 'square'); this.n(1650, .24, .09, .035, 'square'); }, tel() { for (const d of [0, .2]) { this.n(760, d, .14, .05); this.n(960, d, .14, .035); } }, emet() { this.souffle(.08); this.n(950, 0, .05, .025, 'square'); }, alerte() { this.n(560, 0, .18, .05, 'triangle'); this.n(420, .2, .28, .05, 'triangle'); }, ok() { this.n(700, 0, .08); this.n(1050, .09, .13); }
};
const Voix = {
  on: true, tts: null, dic: null, rec: null, ecoute: false,
  async init() {
    if (window.claude?.use) { claude.use('tts').then(t => { this.tts = t; }).catch(() => { }); claude.use('dictation').then(d => { if (d) { this.dic = d; let base = ''; d.onPartial(({ text }) => entendu(base + ' ' + text, false)); d.onFinal(({ text }) => { base += ' ' + text; entendu(base, false); }); d.onState(({ state }) => { const av = this.ecoute; this.ecoute = state === 'listening'; if (this.ecoute && !av) base = ''; if (av && !this.ecoute) entendu(null, true); majMicro(); }); majMicro(); } }).catch(() => { }); return; }
    const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (R) { const r = this.rec = new R(); r.lang = 'fr-FR'; r.continuous = true; r.interimResults = true; r.onresult = e => entendu([...e.results].map(x => x[0].transcript).join(' '), false); r.onend = () => { if (this.ecoute) { this.ecoute = false; entendu(null, true); majMicro(); } }; r.onerror = e => { if (e.error === 'not-allowed') { this.rec = null; } }; }
    majMicro();
  },
  dispo() { return !!(this.dic || this.rec); },
  presse() { if (this.ecoute || !this.dispo()) return; this.taire(); Son.emet(); if (this.dic) this.dic.start().catch(() => { }); else { try { this.rec.start(); this.ecoute = true; } catch { } } majMicro(); },
  lache() { if (!this.ecoute) return; if (this.dic) this.dic.stop().catch(() => { }); else try { this.rec.stop(); } catch { } },
  dire(x, id = 0, sx = 'h') {
    if (!this.on || !x) return; const p = x.replace(/\bPC\b/g, 'Pécé').replace(/(\d+)\/(\d+)/g, '$1 $2');
    if (this.tts) { this.tts.speak(p.slice(0, 900), { voice: ['buttery', 'airy', 'rounded', 'glassy'][id % 4], rate: 1.1 }).catch(() => { }); return; }
    if (!window.speechSynthesis) return; try { const u = new SpeechSynthesisUtterance(p), v = speechSynthesis.getVoices().filter(z => z.lang.startsWith('fr')); u.lang = 'fr-FR'; if (v.length) u.voice = v[id % v.length]; u.rate = 1.12; u.pitch = (sx === 'f' ? 1.15 : .8) + (id % 3) * .08; speechSynthesis.speak(u); } catch { }
  },
  taire() { try { this.tts?.stop()?.catch?.(() => { }); } catch { } try { speechSynthesis.cancel(); } catch { } }
};
const IA = {
  s: null, off: 0, r: { mode: 'aucune', cle: '', modele: '', url: 'http://localhost:11434' },
  async init() { if (window.claude?.use) { this.s = await claude.use('sample').catch(() => null); majIA(); } },
  pret() { return Date.now() > this.off && (this.s || (this.r.mode === 'claude' && this.r.cle) || this.r.mode === 'ollama'); },
  async demander(p) {
    try {
      if (this.s) return (await this.s(p, { modelTier: 'default', cache: false })).text;
      const c = AbortSignal.timeout(25000);
      if (this.r.mode === 'claude') { const q = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: c, headers: { 'content-type': 'application/json', 'x-api-key': this.r.cle, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: this.r.modele || 'claude-haiku-5-5', max_tokens: 500, messages: [{ role: 'user', content: p }] }) }); if (!q.ok) throw new Error('Claude ' + q.status); this.ok = 1; majIA(); return (await q.json()).content.filter(b => b.type === 'text').map(b => b.text).join(''); }
      return await this.ollama([{ role: 'user', content: p }]);
    } catch (e) { this.ok = 0; this.off = Date.now() + 15000; this.err = this.clair(e); majIA(); return null; }
  },
  base() { return (this.r.url || 'http://localhost:11434').trim().replace(/\/+$/, ''); },
  clair(e) { return e.name === 'TimeoutError' ? 'l’IA met trop de temps à répondre' : e.fr || (e.message || e.code || 'erreur inconnue'); },
  // Un refus d'Ollama et un Ollama éteint donnent la même erreur au navigateur : un second appel permet de les distinguer
  async joindre(chemin, o = {}) {
    try { return await fetch(this.base() + chemin, o); } catch (e) {
      if (e.name === 'TimeoutError') throw e;
      const vit = await fetch(this.base() + '/', { mode: 'no-cors', signal: AbortSignal.timeout(5000) }).then(() => 1, () => 0), or = location.origin === 'null' || location.protocol === 'file:' ? 'null' : location.origin;
      throw Object.assign(new Error(), { fr: vit ? `Ollama tourne mais refuse ce site. OLLAMA_ORIGINS doit valoir exactement ${or}, puis il faut quitter et relancer Ollama` : 'Ollama est injoignable. Vérifiez qu’il est lancé, et que le navigateur autorise ce site à accéder au réseau local' });
    }
  },
  async modeles() { const q = await this.joindre('/api/tags', { signal: AbortSignal.timeout(8000) }); if (q.status === 403) throw Object.assign(new Error(), { fr: `Ollama refuse ce site. OLLAMA_ORIGINS doit valoir exactement ${location.origin}, puis il faut quitter et relancer Ollama` }); if (!q.ok) throw new Error('Ollama ' + q.status); return ((await q.json()).models || []).map(m => m.name); },
  async ollama(messages) {
    let m = this.r.modele; if (!m) { const l = await this.modeles(); if (!l.length) throw Object.assign(new Error(), { fr: 'aucun modèle installé. Tapez : ollama pull mistral-nemo' }); m = this.r.modele = l[0]; }
    // le premier appel charge le modèle en mémoire, ce qui peut prendre plus d'une minute
    const q = await this.joindre('/api/chat', { method: 'POST', signal: AbortSignal.timeout(180000), body: JSON.stringify({ model: m, stream: false, keep_alive: '30m', messages }) });
    if (q.status === 404) throw Object.assign(new Error(), { fr: `le modèle « ${m} » n’est pas installé. Tapez : ollama pull ${m}` }); if (!q.ok) throw new Error('Ollama ' + q.status + ' ' + ((await q.json().catch(() => ({}))).error || '')); this.ok = 1; majIA(); return (await q.json()).message?.content || '';
  },
  chauffer() { if (!this.s && this.r.mode === 'ollama') this.ollama([]).catch(e => { this.err = this.clair(e); this.off = Date.now() + 15000; majIA(); }); },
  async tester() {
    try {
      if (!this.s && this.r.mode === 'aucune') return [0, 'Choisissez d’abord un moteur.'];
      if (!this.s && this.r.mode === 'ollama' && this.r.modele) { const l = await this.modeles(); if (!l.some(x => x === this.r.modele || x === this.r.modele + ':latest')) return [0, l.length ? `Ollama répond, mais « ${this.r.modele} » n’est pas installé. Modèles présents : ${l.join(', ')}.` : 'Ollama répond, mais aucun modèle n’est installé. Tapez : ollama pull mistral-nemo']; }
      this.off = 0; const t = Date.now(), r = await this.demander('Réponds seulement : Reçu cinq sur cinq.'); return r ? [1, `IA connectée. Réponse en ${Math.max(1, Math.round((Date.now() - t) / 1000))} s : ${r.trim().slice(0, 80)}`] : [0, 'Échec : ' + this.err + '.'];
    } catch (e) { return [0, 'Échec : ' + this.clair(e) + '.']; }
  },
  // Question libre de l'opérateur à un agent
  async radio(a, txt, faits) { const r = await this.demander(`Jeu de simulation du PC secours d'un parc de spectacles. Tu es ${a.nom}, ${a.role === 'sec' ? 'secouriste' : a.role === 'med' ? 'médecin de l’équipe médicale' : 'agent de sécurité'}, et tu réponds à la radio au PC.\nCe que tu sais : ${faits}\nLe PC dit : « ${txt} »\nRéponds en français, une ou deux phrases radio courtes et naturelles. Si l'information n'est pas dans ce que tu sais, dis que tu vérifies ou que tu ne sais pas. N'invente ni constante, ni identité, ni aggravation. Pas de guillemets.`); return r && r.replace(/\*/g, '').trim().slice(0, 400); },
  async histoire(i) { const r = await this.demander(`Pour un jeu de simulation de secours dans un parc de spectacles historiques, écris UNE phrase de 25 mots maximum, en français, qui raconte les circonstances de l'incident. Fait : ${quiDe(i.v)} de ${i.v.age} ans ${i.dit}.${i.circ} Lieu : ${LIEUX[i.lieu].n}. Constat : ${i.v.pl} Appuie-toi sur les circonstances déjà données s’il y en a. Reste cohérent, sobre, sans nom, sans chiffre et sans détail choquant.`); return r && r.replace(/["*«»]/g, '').trim().slice(0, 220); }
};
