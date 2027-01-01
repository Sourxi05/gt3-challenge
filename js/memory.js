// Memoire des records : temps et tour fantome de chaque circuit.
// Toujours dans le navigateur (localStorage) ; en plus dans l'espace prive du joueur quand le jeu tourne sur claude.ai.
export class Memory {
  constructor(ids, min, changed = () => { }, cls = 'gt3') { // min : temps impossible a battre, pour ecarter une donnee fausse
    this.p = cls + '.'; this.q = cls === 'gt3' ? '' : cls + '-'; this.ids = ids; this.min = min; this.changed = changed; this.best = {}; this.ghost = {}; this.far = null; this.busy = {}; this.local = true;
    try { localStorage.setItem('gt3.test', '1'); localStorage.removeItem('gt3.test'); } catch { this.local = false; }
    const b = this.read(this.p + 'records') || {}; for (const id of ids) { if (this.good(id, b[id])) this.best[id] = b[id]; const g = this.read(this.p + 'fantome.' + id); if (this.okG(id, g)) this.ghost[id] = g; }
    this.connect().catch(e => console.warn('records', e?.code || e));
  }
  // relit le navigateur : le compte du joueur vient d'y deposer des records d'un autre appareil
  reload() { const b = this.read(this.p + 'records') || {}; this.best = Object.assign(this.best, Object.fromEntries(this.ids.map(i => [i, this.good(i, b[i]) ? b[i] : undefined]))); for (const id of this.ids) { const g = this.read(this.p + 'fantome.' + id); if (this.okG(id, g)) this.ghost[id] = g; else delete this.ghost[id]; } }
  good(id, t) { return Number.isFinite(t) && t > this.min[id]; }
  okG(id, g) { return !!g && this.good(id, g.t) && typeof g.d === 'string' && g.n > 19; }
  read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
  write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); window.compte?.touche(k); return true; } catch { return this.local = false; } }
  get safe() { return this.local || !!this.far; }
  // un nouveau temps ne remplace l'ancien que s'il est meilleur
  setBest(id, t) { if (!this.good(id, t) || this.best[id] && this.best[id] <= t) return false; this.best[id] = t; this.write(this.p + 'records', this.best); this.push(id); return true; }
  setGhost(id, g) { if (!this.okG(id, g) || this.ghost[id] && this.ghost[id].t <= g.t) return false; this.ghost[id] = g; this.write(this.p + 'fantome.' + id, g); this.push(id); return true; }
  async connect() {
    if (!window.claude?.use) return; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), me = await user?.id(); if (!db || !me) return; const col = db.collection('data/users/' + me);
    col.onSnapshot(s => { const seen = {}; let ch = false;
      for (const d of s.docs) { const id = d.id.slice(this.q.length); if (d.id !== this.q + id || !this.ids.includes(id)) continue; const v = d.data() || {}; seen[id] = { t: v.t, g: v.ghost?.t };
        if (this.good(id, v.t) && !(this.best[id] <= v.t)) { this.best[id] = v.t; this.write(this.p + 'records', this.best); ch = true; } if (this.okG(id, v.ghost) && !(this.ghost[id]?.t <= v.ghost.t)) { this.ghost[id] = { ...v.ghost }; this.write(this.p + 'fantome.' + id, this.ghost[id]); ch = true; } }
      // rien n'est envoye avant une vraie reponse : une copie ancienne ne doit pas ecraser un meilleur temps
      if (!s.metadata.fromCache) { const first = !this.far; this.far = seen; this.col = col; if (first) { ch = true; this.ids.forEach(id => this.push(id)); } } if (ch) this.changed();
    }, e => { this.far = null; console.warn('records', e.code); });
  }
  async push(id) {
    if (!this.far || this.busy[id]) return; const need = () => this.far && (this.best[id] && !(this.far[id]?.t <= this.best[id]) || this.ghost[id] && !(this.far[id]?.g <= this.ghost[id].t)); this.busy[id] = true;
    for (let k = 0; k < 3 && need(); k++) { const v = { t: this.best[id] ?? null, ghost: this.ghost[id] ?? null }; try { await this.col.doc(this.q + id).set(v); if (this.far) this.far[id] = { t: v.t, g: v.ghost?.t }; } catch (e) { console.warn('records', e?.code); await new Promise(r => setTimeout(r, 1500 + Math.random() * 1500)); } }
    this.busy[id] = false;
  }
}
