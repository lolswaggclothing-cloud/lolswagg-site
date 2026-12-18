// LOLSWAGG - boutique : aperçu du modèle, panier animé, commande WhatsApp et suivi Meta Pixel.
// AddToCart n'est envoyé qu'une seule fois, après l'ajout effectif au panier.

function tr(name, data) {
  try { if (typeof window.fbq === 'function') window.fbq('track', name, data); } catch (_) {}
}

document.addEventListener('click', (e) => {
  if (e.target.closest('a[href*="wa.me"]')) tr('Contact');
});
try { tr('ViewContent', { content_name: 'Collection LOLSWAGG' }); } catch (_) {}

const $ = (s) => document.querySelector(s);
const d = $('#d'), cartBtn = $('#cart'), cartN = $('#cartn'), toastEl = $('#toast');
const reduit = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const f = (n) => n.toLocaleString('fr-FR') + ' francs CFA';
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const TAILLES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];
const cartes = Array.from(document.querySelectorAll('figure.carte'));
const PRODUITS = cartes.map((fig) => {
  const b = fig.querySelector('button[data-n]');
  return { id: b.dataset.id, n: b.dataset.n, p: Number(b.dataset.p) || 0, img: fig.querySelector('img').getAttribute('src') };
});

let c = [];
try {
  const s = JSON.parse(localStorage.getItem('panier'));
  if (Array.isArray(s)) c = s.filter((i) => i && typeof i.n === 'string');
} catch (_) {}

function save() {
  try { localStorage.setItem('panier', JSON.stringify(c)); } catch (_) {}
  cartN.textContent = c.length;
  cartN.hidden = !c.length;
  cartBtn.setAttribute('aria-label', 'Ouvrir le panier, ' + c.length + ' article' + (c.length > 1 ? 's' : ''));
}

function trackAddToCart(item) {
  tr('AddToCart', {
    content_ids: [String(item.id)],
    content_name: item.n,
    content_type: 'product',
    value: Number(item.p) * Number(item.quantity || 1),
    currency: 'XOF',
    contents: [{ id: String(item.id), quantity: Number(item.quantity || 1), item_price: Number(item.p) }]
  });
}

let cur = 0, taille = '', lk = 0, verrou = false, tt = 0;
let fermeA = 0;
d.addEventListener('close', () => { fermeA = Date.now(); });

function open_(html, cls) {
  lk = Date.now() + 250;   // évite qu'un double-clic tombe sur le nouveau contenu
  d.className = cls || '';
  d.innerHTML = '<div class="in">' + html + '</div>';
  if (!d.open) d.showModal();
}

function toast(msg, action) {
  toastEl.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? '<button type="button" data-cartopen>Voir le panier</button>' : '');
  toastEl.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => toastEl.classList.remove('on'), 4200);
}

function bump() {
  cartBtn.classList.remove('bump');
  void cartBtn.offsetWidth;
  cartBtn.classList.add('bump');
}

// La miniature du modèle "vole" jusqu'au panier.
function vol(src, r) {
  const cr = cartBtn.getBoundingClientRect();
  const el = document.createElement('img');
  el.src = src; el.alt = ''; el.className = 'vol';
  el.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
  document.body.appendChild(el);
  const dx = cr.left + cr.width / 2 - (r.left + r.width / 2);
  const dy = cr.top + cr.height / 2 - (r.top + r.height / 2);
  const a = el.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { transform: 'translate(' + dx * 0.55 + 'px,' + (dy * 0.45 - 70) + 'px) scale(.45)', opacity: .95, offset: .55 },
    { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.05)', opacity: .2 }
  ], { duration: 760, easing: 'cubic-bezier(.5,0,.2,1)' });
  a.onfinish = () => { el.remove(); bump(); };
  a.oncancel = () => el.remove();
}

// Aperçu du modèle avant l'ajout au panier.
function apercu(i, sens) {
  cur = (i + PRODUITS.length) % PRODUITS.length;
  const p = PRODUITS[cur];
  if (taille && dispo(p.id, taille) === 0) taille = '';
  const tout = epuise(p.id);
  open_(
    '<div class="motif"></div>' +
    '<button class="fermer" data-x type="button" aria-label="Fermer">×</button>' +
    '<div class="ap"><div class="apimg' + (sens ? (sens > 0 ? ' versd' : ' versg') : '') + '">' +
      '<img src="' + esc(p.img) + '" alt="' + esc(p.n) + '">' +
      '<button class="fl g" data-pv="-1" type="button" aria-label="Modèle précédent">‹</button>' +
      '<button class="fl dr" data-pv="1" type="button" aria-label="Modèle suivant">›</button>' +
      '<span class="compte">' + (cur + 1) + ' / ' + PRODUITS.length + '</span></div>' +
    '<div class="apinfo"><p class="petit">Aperçu du modèle</p><h2>' + esc(p.n) + '</h2>' +
      '<p class="prix">' + (p.p ? f(p.p) : 'Prix sur demande') + '</p>' +
      '<p class="lbl" id="ltaille">Taille</p>' +
      '<div class="tailles" role="group" aria-labelledby="ltaille">' +
        TAILLES.map((t) => dispo(p.id, t) === 0
          ? '<button type="button" class="chip off" disabled aria-label="Taille ' + t + ', épuisée">' + t + '</button>'
          : '<button type="button" class="chip" data-t="' + t + '" aria-pressed="' + (t === taille) + '">' + t + '</button>').join('') +
      '</div><p class="dispo" id="dispo" aria-live="polite"></p><p class="msg" id="msg" role="status">' + (tout ? 'Ce modèle est épuisé pour le moment.' : '') + '</p>' +
      '<button class="btn" data-add type="button">Ajouter au panier</button>' +
      '<button class="btn lien" data-x type="button">Continuer mes achats</button></div></div>',
    'apercu'
  );
  majDispo();
  tr('ViewContent', { content_ids: [String(p.id)], content_name: p.n, content_type: 'product', value: p.p, currency: 'XOF' });
}

function ajouter() {
  if (epuise(PRODUITS[cur].id)) { $('#msg').textContent = 'Ce modèle est épuisé pour le moment.'; return; }
  if (!taille) {
    $('#msg').textContent = 'Choisissez une taille pour continuer.';
    const g = d.querySelector('.tailles');
    g.classList.remove('secoue'); void g.offsetWidth; g.classList.add('secoue');
    return;
  }
  { const pp = PRODUITS[cur], n = dispo(pp.id, taille);
    if (n !== null && dansPanier(pp.id, taille) >= n) {
      $('#msg').textContent = n === 0 ? 'Cette taille est épuisée.' : 'Stock limité : il n’en reste que ' + n + ' et vous les avez déjà dans votre panier.';
      return;
    }
  }
  if (verrou) return;               // un double-clic ne peut pas ajouter deux fois
  verrou = true; setTimeout(() => { verrou = false; }, 700);
  const p = PRODUITS[cur];
  const item = { n: p.n, p: p.p, t: taille, id: p.id, quantity: 1 };
  const im = d.querySelector('.apimg img');
  const r = im ? im.getBoundingClientRect() : null;
  c.push(item);
  save();
  trackAddToCart(item);             // uniquement après l'ajout réussi
  d.close();
  if (r && !reduit) vol(p.img, r); else bump();
  toast('Ajouté au panier : ' + p.n + ', taille ' + taille, true);
}

// ----- Stock en direct (administration). Si l'API est absente ou en panne, la boutique vend normalement. -----
let STOCK = null;
function dispo(id, t) {   // nombre de pièces, ou null = taille non suivie (vente libre)
  const s = STOCK && STOCK[id];
  return s && Object.prototype.hasOwnProperty.call(s, t) ? s[t] : null;
}
const dansPanier = (id, t) => c.filter((i) => String(i.id) === String(id) && i.t === t).length;
const epuise = (id) => TAILLES.every((t) => dispo(id, t) === 0);
function appliquerStock() {
  cartes.forEach((fig, k) => {
    const sold = epuise(PRODUITS[k].id);
    fig.classList.toggle('epuise', sold);
    const photo = fig.querySelector('.photo');
    let bd = photo && photo.querySelector('.badge-epuise');
    if (sold && photo && !bd) { bd = document.createElement('span'); bd.className = 'badge-epuise'; bd.textContent = 'Épuisé'; photo.appendChild(bd); }
    if (!sold && bd) bd.remove();
  });
}
async function chargerStock() {
  try {
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch('/api/stock', { cache: 'no-store', signal: ctrl.signal });
    clearTimeout(to);
    if (!r.ok) return false;
    const dd = await r.json();
    if (dd && dd.ok && dd.stock) { STOCK = dd.stock; appliquerStock(); return true; }
  } catch (_) {}
  return false;
}
async function verifierStock() {   // liste des problèmes ; vide si tout va bien ou si le service est injoignable
  if (!(await chargerStock())) return [];
  const vus = {}, pb = [];
  c.forEach((i) => { const k = i.id + '|' + i.t; vus[k] = (vus[k] || 0) + 1; });
  Object.keys(vus).forEach((k) => {
    const [id, t] = k.split('|'), n = dispo(id, t);
    if (n !== null && vus[k] > n) {
      const p = PRODUITS.find((x) => String(x.id) === id);
      pb.push((p ? p.n : id) + ', taille ' + t + ' : ' + (n === 0 ? 'épuisé' : 'il n’en reste que ' + n));
    }
  });
  return pb;
}
function majDispo() {
  const el = $('#dispo'); if (!el) return;
  const p = PRODUITS[cur], n = taille ? dispo(p.id, taille) : null;
  el.textContent = n === null ? '' : n === 0 ? 'Épuisé' : n <= 3 ? 'Plus que ' + n + ' en stock' : 'En stock';
}

function imgDe(i) {
  const p = PRODUITS.find((x) => String(x.id) === String(i.id));
  return p ? p.img : 'images/logo/logo-lolswagg.png';
}

function panier() {
  const total = c.reduce((a, i) => a + i.p, 0);
  const sansPrix = c.some((i) => !i.p);
  open_(
    '<div class="motif"></div><div class="entete"><h2>Votre panier</h2><button class="fermer" data-x type="button" aria-label="Fermer">×</button></div>' +
    (c.length
      ? '<ul class="items">' + c.map((i, k) =>
          '<li class="item"><img src="' + esc(imgDe(i)) + '" alt=""><div><strong>' + esc(i.n) + '</strong><span>Taille ' + esc(i.t) + '</span><span>' + (i.p ? f(i.p) : 'Prix sur demande') + '</span></div>' +
          '<button type="button" class="retirer" data-r="' + k + '" aria-label="Retirer ' + esc(i.n) + '">Retirer</button></li>').join('') + '</ul>' +
        '<div class="pied"><div id="alerte-stock" class="alerte" role="alert"></div><p class="total">Total : <strong>' + f(total) + '</strong>' + (sansPrix ? ' + articles sur demande' : '') + '</p>' +
        '<label>Paiement<select id="m"><option>Wave</option><option>Orange Money</option><option>Mixx by Yas</option><option>Flooz</option></select></label>' +
        '<button class="btn pop" data-go type="button">Commander sur WhatsApp</button></div>'
      : '<div class="vide"><p>Votre panier est vide.</p><button class="btn" data-x data-top type="button">Voir la collection</button></div>'),
    'panier'
  );
}

function paiement(nom) {
  const P = { 'Wave': ['wave', 'pay-w'], 'Orange Money': ['orange-money', 'pay-o'], 'Mixx by Yas': ['mixx-by-yas', 'pay-m'], 'Flooz': ['flooz', 'pay-f'] };
  const [logo, cls] = P[nom];
  const msg = encodeURIComponent('Bonjour LOLSWAGG, je souhaite payer ma commande avec ' + nom + '.');
  open_(
    '<div class="motif"></div><button class="fermer" data-x type="button" aria-label="Fermer">×</button>' +
    '<div class="pay-pop"><img class="paylogo" src="images/logo/' + logo + '.svg" alt="' + esc(nom) + '"><h2>' + esc(nom) + '</h2>' +
    '<p>Écrivez-nous sur WhatsApp pour recevoir ' + (nom === 'Wave' ? 'le lien de paiement Wave' : 'le numéro de paiement ' + esc(nom)) + '.</p>' +
    '<a class="btn ' + cls + '" href="https://wa.me/2250702647101?text=' + msg + '">Continuer sur WhatsApp</a></div>',
    'paiement'
  );
}

async function commander() {
  const bt = d.querySelector('[data-go]'), txt = bt ? bt.textContent : '';
  if (bt) { bt.disabled = true; bt.textContent = 'Vérification du stock…'; }
  const pb = await verifierStock();
  if (bt) { bt.disabled = false; bt.textContent = txt; }
  if (pb.length) {
    const a = $('#alerte-stock');
    if (a) a.innerHTML = '<strong>Stock insuffisant :</strong><br>' + pb.map(esc).join('<br>') + '<br>Retirez ces articles ou choisissez une autre taille.';
    return;
  }
  tr('InitiateCheckout', { value: c.reduce((a, i) => a + i.p, 0), currency: 'XOF', num_items: c.length });
  const total = c.reduce((a, i) => a + i.p, 0);
  const message =
    'Bonjour LOLSWAGG, je commande :\n' +
    c.map((i) => '- ' + i.n + ', taille ' + i.t + ', ' + (i.p ? f(i.p) : 'prix à confirmer')).join('\n') +
    '\nTotal : ' + f(total) +
    (c.some((i) => !i.p) ? ' + articles à confirmer' : '') +
    '\nPaiement : ' + $('#m').value;
  window.location.href = 'https://wa.me/2250702647101?text=' + encodeURIComponent(message);
}

document.addEventListener('click', (e) => {
  // Juste après une fermeture, un 2e clic (double-clic) ne doit pas toucher la page derrière.
  if (!d.open && Date.now() - fermeA < 300 && !e.target.closest('#cart, #toast')) return;
  if (e.target === d) { d.close(); return; }                       // clic sur le fond : fermer
  const b = e.target.closest('button');
  if (!b) {
    const fig = e.target.closest('figure.carte');                  // clic sur la photo : aperçu
    if (fig && !d.open) apercu(cartes.indexOf(fig));
    return;
  }
  if (d.contains(b) && Date.now() < lk) return;

  if (b === cartBtn) panier();
  else if ('cartopen' in b.dataset) { toastEl.classList.remove('on'); panier(); }
  else if (b.dataset.pay) paiement(b.dataset.pay);
  else if (b.dataset.n && !d.contains(b)) apercu(cartes.indexOf(b.closest('figure.carte')));
  else if (b.dataset.pv) apercu(cur + Number(b.dataset.pv), Number(b.dataset.pv));
  else if (b.dataset.t) {
    taille = b.dataset.t;
    d.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const m = $('#msg'); if (m) m.textContent = '';
    majDispo();
  }
  else if ('add' in b.dataset) ajouter();
  else if ('r' in b.dataset) {
    const k = Number(b.dataset.r), li = b.closest('li');
    const fin = () => { c.splice(k, 1); save(); panier(); };
    if (li && !reduit) { li.classList.add('sort'); setTimeout(fin, 220); } else fin();
  }
  else if ('go' in b.dataset) commander();
  else if ('x' in b.dataset) {
    d.close();
    if ('top' in b.dataset) { const s = document.getElementById('collection'); if (s) s.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth' }); }
  }
});

d.addEventListener('keydown', (e) => {
  if (!d.classList.contains('apercu')) return;
  if (e.key === 'ArrowLeft') apercu(cur - 1, -1);
  if (e.key === 'ArrowRight') apercu(cur + 1, 1);
});

// Onglet actif selon la section visible, et apparition douce des cartes.
try {
  const liens = Array.from(document.querySelectorAll('.onglets a'));
  const spy = new IntersectionObserver((es) => es.forEach((en) => {
    if (!en.isIntersecting) return;
    liens.forEach((a) => a.removeAttribute('aria-current'));
    const a = liens.find((x) => x.getAttribute('href') === '#' + en.target.id);
    if (a) a.setAttribute('aria-current', 'true');
  }), { rootMargin: '-45% 0px -50% 0px' });
  ['collection', 'paiement', 'contacts'].forEach((id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  if (!reduit && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js');
    const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('vu'); io.unobserve(en.target); } }), { threshold: .08 });
    cartes.forEach((x) => io.observe(x));
  }
} catch (_) {}

save();
chargerStock();
