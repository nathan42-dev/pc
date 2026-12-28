// Synthèse vocale Piper dans le navigateur (tâche de fond). Texte -> phonèmes -> son. Rien n'est envoyé sur Internet.
let CDN, phon, data, wasm;
const sessions = {};
async function noyau() {
  return phon ||= (async () => {
    importScripts(CDN.ort + 'ort.wasm.min.js'); ort.env.wasm.wasmPaths = CDN.ort; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1; importScripts(CDN.phon + 'piper_phonemize.js');
    const lire = async u => { const c = await caches.open(CDN.cache).catch(() => null), h = await c?.match(u); if (h) return h.arrayBuffer(); const r = await fetch(u); if (!r.ok) throw Error('téléchargement impossible'); await c?.put(u, r.clone()).catch(() => { }); return r.arrayBuffer(); };
    [data, wasm] = await Promise.all([lire(CDN.phon + 'piper_phonemize.data'), lire(CDN.phon + 'piper_phonemize.wasm')]);
  })().catch(e => { phon = null; throw e; });
}
async function phonemes(texte, voix, table) {
  const L = []; let err = ''; const m = await createPiperPhonemize({ print: x => L.push(x), printErr: x => { err += x; }, wasmBinary: wasm.slice(0), getPreloadedPackage: () => data, locateFile: f => CDN.phon + f }); m.callMain(['-l', voix, '--input', JSON.stringify([{ text: texte }]), '--espeak_data', '/espeak-ng-data']);
  // Chaque voix a sa propre table de sons : on convertit d'après elle.
  const ids = L.map(x => { const p = JSON.parse(x).phonemes, o = [...table['^'], ...table['_']]; for (const c of p) if (table[c]) o.push(...table[c], ...table['_']); o.push(...table['$']); return o; }); if (!ids.length) throw Error(err || 'phonèmes absents'); return ids;
}
async function modele(u) {
  return sessions[u] ||= (async () => { const c = await caches.open(CDN.cache), a = await c.match(u), j = await c.match(u + '.json'); if (!a || !j) throw Error('voix non téléchargée'); return { cfg: await j.json(), s: await ort.InferenceSession.create(await a.arrayBuffer(), { executionProviders: ['wasm'] }) }; })().catch(e => { delete sessions[u]; throw e; });
}
let file = Promise.resolve(), avant = 0;
onmessage = e => {
  const d = e.data; if (d.cdn) { CDN = d.cdn; return; } if (d.avant) { avant = d.avant; return; }
  file = file.then(async () => {
    try {
      if (d.id <= avant && !d.prepare) return postMessage({ id: d.id, err: 'annulé' }); const t0 = performance.now(); await noyau(); const { cfg, s } = await modele(d.url); if (d.prepare) return postMessage({ id: d.id, pret: 1 });
      const I = cfg.inference, morceaux = []; let n = 0; for (const ids of await phonemes(d.texte, cfg.espeak.voice, cfg.phoneme_id_map)) { const f = { input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]), scales: new ort.Tensor('float32', Float32Array.from([I.noise_scale, I.length_scale * (d.lent || 1), I.noise_w]), [3]) }; if (cfg.num_speakers > 1) f.sid = new ort.Tensor('int64', BigInt64Array.from([BigInt(d.sp || 0)]), [1]); const o = (await s.run(f)).output.data; morceaux.push(o); n += o.length; }
      const son = new Float32Array(n); let k = 0; for (const m of morceaux) { son.set(m, k); k += m.length; } postMessage({ id: d.id, son, hz: cfg.audio.sample_rate, ms: Math.round(performance.now() - t0) }, [son.buffer]);
    } catch (x) { postMessage({ id: d.id, err: String(x?.message || x) }); }
  });
};
