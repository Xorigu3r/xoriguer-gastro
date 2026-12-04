/* Xoriguer Gastro — actualitzacions.
 * Llegeix https://xoriguer.dev/versions/gastro/versio.json (el genera XoriguerMirall/munta.py) i, si hi ha una versió nova:
 *   Windows: baixa l'instal·lador (comprova el sha256) i l'obre; s'instal·la a sobre i les dades no es toquen.
 *   Android: la part web s'actualitza sense reinstal·lar (xoriguer-actualitza.js, des del 04/12/2026) i XoriguerObliga
 *            demana l'APK nova quan cal.   Linux i navegador: obre la pàgina de baixades.
 * Sol: cada cop que s'obre l'app i en tornar-hi al cap d'1 h (abans, un cop cada 20 h; es pot desactivar a Ajustos).
 * Si xoriguer.dev no respon (bloqueig de LaLiga a les IP de Cloudflare), llegeix el mirall de GitHub Pages. */
'use strict';
(function (g) {
  const URL_VERSIO = 'https://xoriguer.dev/versions/gastro/versio.json';
  const MIRALL = 'https://xorigu3r.github.io/versions/gastro/versio.json';
  const X = () => (g.XActualitza && g.XActualitza.natiu ? g.XActualitza : null);   // app d'Android
  let mirant = false, darrera = 0;
  const PAGINA = 'https://xoriguer.dev/#p-gastro';
  const CLAU = 'xg-actualitza';
  const { t } = UI;

  /** -1, 0, 1 comparant «3.4.1» amb «3.10» per números. */
  function compara(a, b) {
    const x = String(a).split(/[.\-\s]/).map((n) => parseInt(n, 10) || 0), y = String(b).split(/[.\-\s]/).map((n) => parseInt(n, 10) || 0);
    for (let k = 0; k < Math.max(x.length, y.length); k++) { const d = (x[k] || 0) - (y[k] || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  }
  const llegeix = () => { try { return JSON.parse(localStorage.getItem(CLAU) || '{}'); } catch { return {}; } };
  const desa = (o) => { try { localStorage.setItem(CLAU, JSON.stringify({ ...llegeix(), ...o })); } catch { /* res */ } };

  async function consulta() {
    let err;
    for (const u of [URL_VERSIO, MIRALL]) {
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 8000);
      try {
        const r = await fetch(u + '?t=' + Date.now(), { cache: 'no-store', signal: ac.signal });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return await r.json();
      } catch (e) { err = e; } finally { clearTimeout(tm); }
    }
    throw err;
  }

  /** Instal·la la versió `v` segons la plataforma. */
  async function instal_la(v) {
    const pl = Store.plataforma;
    if (pl === 'windows' && v.url && g.pywebview?.api?.actualitza) {
      UI.toast(t('Baixant la versió {v}…', { v: v.versio }), { ms: 60000 });
      try {
        const ok = await g.pywebview.api.actualitza(v.url, v.sha256 || '');
        if (ok) UI.toast(t('S\'obre l\'instal·lador. Tanca Xoriguer Gastro quan t\'ho demani: les dades es mantenen.'), { ms: 12000 });
      } catch (e) { UI.toast(t('No s\'ha pogut baixar l\'actualització') + ': ' + (e.message || e), { tipus: 'err' }); Store.obre(v.url); }
      return;
    }
    if (pl === 'android' && v.apk) { Store.obre(v.apk); UI.toast(t('S\'està baixant l\'APK nova: obre-la per instal·lar-la a sobre (les dades es mantenen).'), { ms: 10000 }); return; }
    Store.obre(PAGINA);
  }

  const Actualitza = {
    URL_VERSIO, compara,
    get auto() { return llegeix().auto !== false; },
    set auto(v) { desa({ auto: !!v }); },
    /** Comprova. manual = l'usuari ha premut el botó (diu sempre alguna cosa). Torna {nova, v} o null si error. */
    async busca(manual = false) {
      const x = X();
      if (x) {   // app d'Android: ho fa xoriguer-actualitza.js (diàleg propi); msg = el que diu, per a Ajustos
        let msg = '';
        await x.comprova(manual, (s) => { if (s) msg = s; });
        return { nova: false, v: {}, msg };
      }
      let v;
      try { v = await consulta(); } catch (e) {
        if (manual) UI.toast(t('No s\'ha pogut comprovar (sense connexió?)'), { tipus: 'av' });
        return null;
      }
      desa({ ultima: Date.now() });
      const actual = App.VERSIO;
      const nova = !!v.versio && compara(v.versio, actual) > 0;
      if (nova) {
        UI.toast(t('Hi ha una versió nova de Xoriguer Gastro: {v} (tens la {a}).', { v: v.versio, a: actual }),
          { ms: 20000, accio: { t: t('Actualitzar'), fn: () => instal_la(v) } });
      } else if (manual) UI.toast(t('Ja tens la versió més nova ({v}).', { v: actual }));
      return { nova, v };
    },
    instal_la,
    /** Comprovació automàtica: en obrir l'app i, en tornar-hi, si fa més d'una hora que no s'ha mirat. */
    inicia() {
      const x = X();
      if (x) { x.inicia({ app: 'gastro', versio: App.VERSIO }); return; }   // Android: també mira en tornar-hi
      if (!this.auto || Store.plataforma === 'web') return;
      const mira = () => {
        if (mirant || Date.now() - darrera < 3600e3) return;
        darrera = Date.now(); mirant = true;
        this.busca(false).finally(() => { mirant = false; });
      };
      setTimeout(mira, 6000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') mira(); });
    },
  };
  g.Actualitza = Actualitza;
})(window);
