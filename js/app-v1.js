// LOLSWAGG - panier et suivi Meta Pixel
// AddToCart est envoyé une seule fois, uniquement après l'ajout effectif au panier.

function tr(eventName, data) {
  try {
    if (typeof window.fbq === 'function') {
      window.fbq('track', eventName, data);
    }
  } catch (_) {
    // Le suivi publicitaire ne doit jamais bloquer le fonctionnement du panier.
  }
}

document.addEventListener('click', (e) => {
  const whatsappLink = e.target.closest('a[href*="wa.me"]');
  if (whatsappLink) tr('Contact');
});

try {
  tr('ViewContent', { content_name: 'Collection LOLSWAGG' });
} catch (_) {}

let c = [];
try {
  c = JSON.parse(localStorage.getItem('panier')) || [];
} catch (_) {}

const d = document.getElementById('d');
const f = (n) => n.toLocaleString('fr-FR') + ' francs CFA';

function save() {
  try {
    localStorage.setItem('panier', JSON.stringify(c));
  } catch (_) {}
  document.getElementById('cart').textContent = 'Panier (' + c.length + ')';
}

// Déclenchement réservé au succès de l'ajout au panier.
// Aucun appel AddToCart n'est placé sur les liens ou boutons WhatsApp.
function trackAddToCart(item) {
  tr('AddToCart', {
    content_ids: [String(item.id)],
    content_name: item.n,
    content_type: 'product',
    value: Number(item.p) * Number(item.quantity || 1),
    currency: 'XOF',
    contents: [{
      id: String(item.id),
      quantity: Number(item.quantity || 1),
      item_price: Number(item.p)
    }]
  });
}

let lk = 0;

function open_(html) {
  lk = Date.now() + 450;
  d.innerHTML = html + '<button class="btn" data-x>Fermer</button>';
  if (!d.open) d.showModal();
}

function voir() {
  const total = c.reduce((a, i) => a + i.p, 0);
  const hasUnpricedItem = c.some((i) => !i.p);
  open_(
    '<h2>Votre panier</h2>' +
    (c.length
      ? c.map((i, k) =>
          `<div class="ligne"><span>${i.n}, taille ${i.t}<br>${i.p ? f(i.p) : 'Prix sur demande'}</span><button data-r="${k}">Retirer</button></div>`
        ).join('') +
        `<h3>Total : ${f(total)}${hasUnpricedItem ? ' + articles sur demande' : ''}</h3>` +
        '<label>Paiement<select id="m"><option>Wave</option><option>Orange Money</option><option>Mixx by Yas</option><option>Flooz</option></select></label>' +
        '<button class="btn pop" data-go>Commander sur WhatsApp</button>'
      : '<p>Votre panier est vide.</p>')
  );
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (d.contains(b) && Date.now() < lk) return;

  if (b.id === 'cart') {
    voir();
  } else if (b.dataset.pay) {
    const paymentOptions = {
      'Wave': ['wave', 'pay-w'],
      'Orange Money': ['orange-money', 'pay-o'],
      'Mixx by Yas': ['mixx-by-yas', 'pay-m'],
      'Flooz': ['flooz', 'pay-f']
    };
    const [logo, cssClass] = paymentOptions[b.dataset.pay];
    const message = encodeURIComponent(
      'Bonjour LOLSWAGG, je souhaite payer ma commande avec ' + b.dataset.pay + '.'
    );
    open_(
      `<img class="paylogo" src="images/logo/${logo}.svg" alt="${b.dataset.pay}">` +
      `<h2>${b.dataset.pay}</h2>` +
      `<p>Écrivez-nous sur WhatsApp pour recevoir ${b.dataset.pay === 'Wave' ? 'le lien de paiement Wave' : 'le numéro de paiement ' + b.dataset.pay}.</p>` +
      `<a class="btn ${cssClass}" href="https://wa.me/2250702647101?text=${message}">Continuer sur WhatsApp</a>`
    );
  } else if (b.dataset.n) {
    open_(
      `<h2>${b.dataset.n}</h2>` +
      '<label>Taille<select id="t"><option>S</option><option>M</option><option>L</option><option>XL</option><option>XXL</option><option>3XL</option></select></label>' +
      `<button class="btn pop" data-a="${b.dataset.n}" data-id="${b.dataset.id || ''}" data-pr="${b.dataset.p}">Valider</button>`
    );
  } else if (b.dataset.a) {
    // Verrou immédiat : un double-clic sur « Valider » ne peut pas ajouter
    // ni envoyer deux événements pour la même validation.
    if (b.dataset.processing === '1') return;
    b.dataset.processing = '1';

    const quantity = 1;
    const size = document.getElementById('t').value;
    const id = b.dataset.id || '';
    const name = b.dataset.a;
    const price = Number(b.dataset.pr) || 0;
    const item = { n: name, p: price, t: size, id: id, quantity: quantity };

    c.push(item);
    save();

    // L'événement part après l'ajout réussi dans le panier.
    trackAddToCart(item);

    voir();
  } else if ('r' in b.dataset) {
    c.splice(Number(b.dataset.r), 1);
    save();
    voir();
  } else if ('go' in b.dataset) {
    tr('InitiateCheckout', {
      value: c.reduce((a, i) => a + i.p, 0),
      currency: 'XOF',
      num_items: c.length
    });

    const total = c.reduce((a, i) => a + i.p, 0);
    const message =
      'Bonjour LOLSWAGG, je commande :\n' +
      c.map((i) =>
        '- ' + i.n + ', taille ' + i.t + ', ' + (i.p ? f(i.p) : 'prix à confirmer')
      ).join('\n') +
      '\nTotal : ' + f(total) +
      (c.some((i) => !i.p) ? ' + articles à confirmer' : '') +
      '\nPaiement : ' + document.getElementById('m').value;

    window.location.href = 'https://wa.me/2250702647101?text=' + encodeURIComponent(message);
  } else if ('x' in b.dataset) {
    d.close();
  }
});

save();
