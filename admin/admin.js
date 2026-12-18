// LOLSWAGG - interface d'administration du stock. Aucune donnée sensible n'est conservée ici :
// tout passe par l'API /api/admin/* protégée par mot de passe.
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fcfa = (n) => Number(n).toLocaleString('fr-FR') + ' F CFA';
  let data = { tailles: [], produits: [] };
  let seuil = 2;
  try { const v = parseInt(localStorage.getItem('seuil_stock'), 10); if (v >= 0) seuil = v; } catch (_) {}
  let tt = 0;

  /* ---------- communication avec l'API ---------- */
  async function api(chemin, opt) {
    opt = opt || {};
    const h = { 'X-Requested-With': 'lolswagg-admin' };
    if (opt.body) h['Content-Type'] = 'application/json';
    const r = await fetch('/api/admin/' + chemin, { method: opt.method || 'GET', headers: h, credentials: 'same-origin', body: opt.body ? JSON.stringify(opt.body) : undefined });
    let d = null;
    try { d = await r.json(); } catch (_) {}
    if (r.status === 401 && chemin !== 'login') { vueConnexion('Votre session a expiré. Reconnectez-vous.'); throw new Error('Connexion requise.'); }
    if (!r.ok || (d && d.ok === false)) throw new Error((d && d.erreur) || 'Erreur ' + r.status);
    return d;
  }

  function toast(msg, opt) {
    opt = opt || {};
    const t = $('#toast');
    t.className = opt.erreur ? 'err' : '';
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (opt.annuler ? '<button type="button" data-annuler>Annuler</button>' : '');
    void t.offsetWidth; t.classList.add('on');
    t._annuler = opt.annuler || null;
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), opt.annuler ? 7000 : 4000);
  }

  /* ---------- connexion ---------- */
  function vueConnexion(msg) {
    $('#vue-app').hidden = true; $('#vue-login').hidden = false;
    $('#login-msg').textContent = msg || ''; $('#mdp').value = ''; $('#mdp').focus();
  }
  async function seConnecter() {
    const b = $('#btn-login'); b.disabled = true; $('#login-msg').textContent = '';
    try { await api('login', { method: 'POST', body: { mot_de_passe: $('#mdp').value } }); await demarrer(); }
    catch (e) { $('#login-msg').textContent = e.message; }
    b.disabled = false;
  }
  async function demarrer() {
    await charger();
    $('#vue-login').hidden = true; $('#vue-app').hidden = false;
  }

  /* ---------- stock ---------- */
  async function charger() { data = await api('stock'); $('#seuil').value = seuil; rendreStock(); }

  const etat = (q) => (q === null ? 'nd' : q === 0 ? 'zero' : q <= seuil ? 'bas' : 'ok');
  const totalDe = (p) => data.tailles.reduce((a, t) => a + (p.tailles[t] || 0), 0);

  function rendreStats() {
    let pieces = 0, bas = 0, zero = 0, nd = 0;
    for (const p of data.produits) for (const t of data.tailles) {
      const q = p.tailles[t], e = etat(q);
      if (q !== null) pieces += q;
      if (e === 'bas') bas++; else if (e === 'zero') zero++; else if (e === 'nd') nd++;
    }
    $('#stats').innerHTML =
      '<div class="stat"><b>' + pieces + '</b><span>pièces en stock</span></div>' +
      '<div class="stat alerte"><b>' + bas + '</b><span>tailles en stock bas</span></div>' +
      '<div class="stat rupture"><b>' + zero + '</b><span>tailles épuisées</span></div>' +
      '<div class="stat"><b>' + nd + '</b><span>tailles non suivies</span></div>';
  }

  function rendreStock() {
    rendreStats();
    const mot = $('#recherche').value.trim().toLowerCase();
    const liste = data.produits.filter((p) => !mot || p.nom.toLowerCase().includes(mot));
    $('#liste').innerHTML = liste.length ? liste.map((p) =>
      '<article class="prod" data-p="' + esc(p.id) + '">' +
        '<div class="prod-t"><img src="/' + esc(p.img) + '" alt="" loading="lazy"><div><h3>' + esc(p.nom) + '</h3><small>' + fcfa(p.prix) + '</small></div>' +
        '<div class="total"><b>' + totalDe(p) + '</b>au total</div></div>' +
        '<div class="tailles">' + data.tailles.map((t) => {
          const q = p.tailles[t], e = etat(q);
          return '<div class="cell ' + e + '"><span class="t">' + t + '</span>' +
            '<button class="q" type="button" data-act="ouvrir" data-s="' + t + '" aria-label="Taille ' + t + ', ' + (q === null ? 'stock non suivi' : q + ' en stock') + '. Modifier.">' + (q === null ? '—' : q) + '</button>' +
            '<div class="pm"><button type="button" data-act="moins" data-s="' + t + '" aria-label="Retirer 1 pièce, taille ' + t + '"' + (!q ? ' disabled' : '') + '>−</button>' +
            '<button type="button" data-act="plus" data-s="' + t + '" aria-label="Ajouter 1 pièce, taille ' + t + '">+</button></div>' +
            '<span class="e">' + (e === 'zero' ? 'Épuisé' : e === 'bas' ? 'Stock bas' : e === 'nd' ? 'Non suivi' : '') + '</span></div>';
        }).join('') + '</div>' +
        '<div class="prod-a"><button class="btn petit sec" type="button" data-act="saisie">Saisie rapide de toutes les tailles</button></div>' +
      '</article>').join('') : '<p class="vide">Aucun modèle ne correspond.</p>';
  }

  const prod = (id) => data.produits.find((p) => p.id === id);

  async function bouger(pid, size, type, qty, motif, silencieux) {
    const r = await api('mouvement', { method: 'POST', body: { product_id: pid, size, type, qty, motif } });
    prod(pid).tailles[size] = r.qty;
    rendreStock();
    return r;
  }

  async function rapide(pid, size, sens) {
    const p = prod(pid);
    try {
      await bouger(pid, size, sens > 0 ? 'ajout' : 'retrait', 1, sens > 0 ? 'Réception de marchandise' : 'Vente');
      const inv = () => bouger(pid, size, sens > 0 ? 'retrait' : 'ajout', 1, 'Annulation').then(() => toast('Annulé.')).catch((e) => toast(e.message, { erreur: true }));
      toast((sens > 0 ? '+1 ' : '−1 ') + p.nom + ' (' + size + ') : ' + p.tailles[size] + ' en stock', { annuler: inv });
    } catch (e) { toast(e.message, { erreur: true }); }
  }

  /* ---------- fenêtres ---------- */
  const dlg = $('#dlg');
  const MOTIFS = {
    ajout: ['Réception de marchandise', 'Retour client', 'Correction'],
    retrait: ['Vente', 'Perte ou casse', 'Cadeau ou échantillon', 'Correction'],
    definir: ['Inventaire', 'Stock initial', 'Correction']
  };
  function ouvrirMouvement(pid, size) {
    const p = prod(pid), q = p.tailles[size];
    dlg.innerHTML =
      '<form method="dialog" id="f-mv"><h2 id="dlg-titre">' + esc(p.nom) + ' · taille ' + size + '</h2>' +
      '<p class="doux">Stock actuel : <strong>' + (q === null ? 'non suivi' : q) + '</strong></p>' +
      '<div class="seg" role="radiogroup" aria-label="Type d’opération">' +
        '<label><input type="radio" name="type" value="ajout" checked><span>Ajouter</span></label>' +
        '<label><input type="radio" name="type" value="retrait"><span>Retirer</span></label>' +
        '<label><input type="radio" name="type" value="definir"><span>Définir</span></label></div>' +
      '<label for="mv-qty">Quantité</label><input id="mv-qty" name="qty" type="number" min="0" max="100000" step="1" inputmode="numeric" value="1" required>' +
      '<label for="mv-motif">Motif</label><select id="mv-motif" name="motif"></select>' +
      '<input id="mv-libre" name="libre" type="text" maxlength="80" placeholder="Précisez le motif" hidden aria-label="Motif libre">' +
      '<p class="apercu" id="mv-apercu" aria-live="polite"></p><p class="msg" id="mv-msg" role="alert"></p>' +
      '<div class="dlg-a"><button class="btn sec" type="button" data-fermer>Annuler</button><button class="btn" type="submit">Valider</button></div></form>';
    const f = $('#f-mv');
    const maj = () => {
      const t = f.type.value, n = parseInt(f.qty.value, 10);
      f.qty.min = t === 'definir' ? 0 : 1;
      const sel = f.motif; const cur = sel.value;
      sel.innerHTML = MOTIFS[t].concat(['Autre…']).map((m) => '<option>' + esc(m) + '</option>').join('');
      if (MOTIFS[t].concat(['Autre…']).includes(cur)) sel.value = cur;
      f.libre.hidden = sel.value !== 'Autre…';
      const base = q === null ? 0 : q;
      let apres = '—';
      if (Number.isInteger(n)) apres = t === 'ajout' ? base + n : t === 'retrait' ? base - n : n;
      $('#mv-apercu').textContent = 'Stock après l’opération : ' + apres;
    };
    f.addEventListener('input', maj); f.addEventListener('change', maj); maj();
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const t = f.type.value, n = parseInt(f.qty.value, 10);
      const motif = f.motif.value === 'Autre…' ? f.libre.value.trim() : f.motif.value;
      const b = f.querySelector('[type=submit]'); b.disabled = true; $('#mv-msg').textContent = '';
      try { await bouger(pid, size, t, n, motif); dlg.close(); toast('Enregistré : ' + p.nom + ' (' + size + ') = ' + prod(pid).tailles[size]); }
      catch (err) { $('#mv-msg').textContent = err.message; b.disabled = false; }
    });
    dlg.showModal(); f.qty.focus(); f.qty.select();
  }

  function ouvrirSaisie(pid) {
    const p = prod(pid);
    dlg.innerHTML =
      '<form method="dialog" id="f-inv"><h2 id="dlg-titre">Saisie rapide : ' + esc(p.nom) + '</h2>' +
      '<p class="doux">Entrez le stock réel de chaque taille. Laissez vide une taille que vous ne voulez pas suivre.</p>' +
      '<div class="grille6">' + data.tailles.map((t) => '<label>' + t + '<input name="' + t + '" type="number" min="0" max="100000" step="1" inputmode="numeric" value="' + (p.tailles[t] === null ? '' : p.tailles[t]) + '"></label>').join('') + '</div>' +
      '<label for="inv-motif">Motif</label><select id="inv-motif"><option>Inventaire</option><option>Stock initial</option><option>Réception de marchandise</option><option>Correction</option></select>' +
      '<p class="msg" id="inv-msg" role="alert"></p>' +
      '<div class="dlg-a"><button class="btn sec" type="button" data-fermer>Annuler</button><button class="btn" type="submit">Enregistrer</button></div></form>';
    const f = $('#f-inv');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = {}; data.tailles.forEach((t) => { q[t] = f.elements[t].value.trim(); });
      const b = f.querySelector('[type=submit]'); b.disabled = true;
      try { const r = await api('inventaire', { method: 'POST', body: { product_id: pid, quantites: q, motif: $('#inv-motif').value } }); await charger(); dlg.close(); toast(r.modifs + ' taille(s) mise(s) à jour.'); }
      catch (err) { $('#inv-msg').textContent = err.message; b.disabled = false; }
    });
    dlg.showModal(); f.elements[data.tailles[0]].focus();
  }

  /* ---------- historique ---------- */
  const TYPES = { ajout: 'Ajout', retrait: 'Retrait', definir: 'Défini' };
  async function chargerHisto() {
    const sel = $('#filtre-produit');
    if (!sel.options.length) sel.innerHTML = '<option value="">Tous les modèles</option>' + data.produits.map((p) => '<option value="' + esc(p.id) + '">' + esc(p.nom) + '</option>').join('');
    const r = await api('historique?limite=300' + (sel.value ? '&product_id=' + encodeURIComponent(sel.value) : ''));
    $('#histo').innerHTML = r.mouvements.length ? r.mouvements.map((m) => {
      const d = new Date(m.ts).toLocaleString('fr-FR', { timeZone: 'Africa/Abidjan', dateStyle: 'short', timeStyle: 'short' });
      return '<div class="mv"><span class="n">' + esc(m.nom || m.product_id) + ' · ' + esc(m.size) + '</span>' +
        '<span class="v ' + (m.delta >= 0 ? 'p' : 'm') + '">' + (m.delta > 0 ? '+' : '') + m.delta + '</span>' +
        '<span class="d">' + esc(d) + ' · ' + esc(TYPES[m.type] || m.type) + (m.motif ? ' · ' + esc(m.motif) : '') + '</span>' +
        '<span class="s">stock : ' + (m.qty_apres === null ? '—' : m.qty_apres) + '</span></div>';
    }).join('') : '<p class="vide">Aucun mouvement pour le moment.</p>';
  }

  async function telecharger(type) {
    try {
      const r = await fetch('/api/admin/export?type=' + type, { credentials: 'same-origin', headers: { 'X-Requested-With': 'lolswagg-admin' } });
      if (r.status === 401) { vueConnexion('Votre session a expiré. Reconnectez-vous.'); return; }
      if (!r.ok) throw new Error('Export impossible.');
      const blob = await r.blob(), a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'lolswagg-' + type + '-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { toast(e.message, { erreur: true }); }
  }

  /* ---------- événements ---------- */
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'btn-login') return seConnecter();
    if (b.id === 'btn-logout') { try { await api('logout', { method: 'POST' }); } catch (_) {} return vueConnexion(''); }
    if (b.id === 'exp-stock') return telecharger('stock');
    if (b.id === 'exp-histo') return telecharger('historique');
    if (b.hasAttribute('data-fermer')) return dlg.close();
    if (b.hasAttribute('data-annuler')) { const t = $('#toast'); t.classList.remove('on'); if (t._annuler) t._annuler(); return; }
    if (b.dataset.onglet) {
      document.querySelectorAll('.onglet').forEach((o) => o.setAttribute('aria-selected', String(o === b)));
      $('#onglet-stock').hidden = b.dataset.onglet !== 'stock'; $('#onglet-historique').hidden = b.dataset.onglet !== 'historique';
      if (b.dataset.onglet === 'historique') chargerHisto().catch((er) => toast(er.message, { erreur: true }));
      return;
    }
    const carte = b.closest('.prod');
    if (carte && b.dataset.act) {
      const pid = carte.dataset.p, s = b.dataset.s;
      if (b.dataset.act === 'ouvrir') ouvrirMouvement(pid, s);
      else if (b.dataset.act === 'saisie') ouvrirSaisie(pid);
      else { b.disabled = true; await rapide(pid, s, b.dataset.act === 'plus' ? 1 : -1); }
    }
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  $('#mdp').addEventListener('keydown', (e) => { if (e.key === 'Enter') seConnecter(); });
  $('#recherche').addEventListener('input', rendreStock);
  $('#filtre-produit').addEventListener('change', () => chargerHisto().catch((er) => toast(er.message, { erreur: true })));
  $('#seuil').addEventListener('change', (e) => {
    const v = parseInt(e.target.value, 10); seuil = v >= 0 ? v : 2;
    try { localStorage.setItem('seuil_stock', String(seuil)); } catch (_) {}
    rendreStock();
  });

  // Démarrage : session déjà ouverte ?
  api('me').then(demarrer).catch(() => { if ($('#vue-app').hidden) vueConnexion(''); });
})();
