import { localId } from './local-id.mjs';
import { eurosToCents, invoiceBalance, offerDocuments, packageItemGross, packageTotal, totals } from './budget-model.mjs';

const euro = new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' });
const money = cents => cents === null ? 'Unbekannt' : euro.format(cents / 100);
const editAmount = cents => cents === null ? '' : (cents / 100).toFixed(2).replace('.', ',');
const itemTitle = item => item.title || [item.vendor, item.category].filter(Boolean).join(' · ');

export function createBudget({ getState, html, button, input, select, intro, modal, save, update, todayFormat }) {
  const budget = () => getState().budget;
  const change = fn => save(next => fn(next.budget));
  const tempId = () => localId();
  const amount = (label, value, optional = false) => input(label, 'amount', editAmount(value), 'text',
    'inputmode="decimal" maxlength="11"' + (optional ? '' : ' required'));
  const docOptions = document => select('Dokument', 'document', Object.fromEntries([
    ['', 'Kein Dokument'], ...getState().documents.map(d => [d.id, d.name]),
  ]), document);
  const docButton = id => button(html(getState().documents.find(doc => doc.id === id).name), 'budget-document:' + id);
  const itemKinds = { included: 'Im Paket enthalten', extra: 'Zusatzkosten einrechnen', optional: 'Option · noch offen' };
  const costKinds = { fixed: 'Fix', variable: 'Variabel', estimated: 'Geschätzt' };
  function offerForm(id, sourceDocument = '') {
    const offer = budget().offers.find(o => o.id === id) ?? {
      id: tempId(), vendor: '', category: '', amount: null, basis: '', scope: '', extras: '', note: '', booked: true, document: '',
    };
    modal(id ? 'Budgetposten bearbeiten' : 'Budgetposten erfassen',
      input('Bezeichnung', 'title', id ? itemTitle(offer).slice(0, 160) : '', 'text', 'required maxlength="160"') +
      amount('Betrag brutto (€; optional)', offer.amount, true) +
      (sourceDocument ? '<p class="muted">Das Dokument wird automatisch verknüpft.</p>' : docOptions(offer.document)) +
      '<details><summary>Weitere Angaben</summary><div class="stack">' +
      input('Anbieter', 'vendor', offer.vendor, 'text', 'maxlength="120"') +
      input('Kategorie', 'category', offer.category, 'text', 'maxlength="100"') +
      input('Preisbasis (z. B. 80 Personen)', 'basis', offer.basis, 'text', 'maxlength="160"') +
      input('Leistungsumfang', 'scope', offer.scope, 'text', 'maxlength="500"') +
      input('Zusatzkosten / offene Positionen', 'extras', offer.extras, 'text', 'maxlength="500"') +
      input('Notiz', 'note', offer.note, 'text', 'maxlength="500"') +
      '<label class="check"><input type="checkbox" name="booked"' +
      (offer.booked ? ' checked' : '') + '> Ins Budget einrechnen</label></div></details>',
      async form => {
        const fields = Object.fromEntries(['title', 'vendor', 'category', 'basis', 'scope', 'extras', 'note']
          .map(key => [key, form.get(key).trim()]));
        await change(next => update(next.offers, { ...offer, ...fields,
          document: sourceDocument ? '' : form.get('document'),
          ...(sourceDocument ? { documents: [sourceDocument] } : {}),
          amount: eurosToCents(form.get('amount'), true), booked: form.has('booked') }));
        if (sourceDocument) return () => documentForm(sourceDocument);
      });
  }

  function documentForm(id) {
    const document = getState().documents.find(item => item.id === id);
    if (!document) return;
    const offers = budget().offers;
    const invoices = budget().invoices.filter(invoice => invoice.document === id);
    modal(document.name, '<div class="actions">' + button('Datei herunterladen', 'download:' + id) +
      button('Budgetposten erfassen', 'budget-new-from-doc:' + id, 'primary') + '</div>' +
      (offers.length ? '<fieldset><legend>Mit vorhandenen Budgetposten verknüpfen</legend>' +
        offers.map(offer => '<div class="row"><label class="check"><input type="checkbox" name="offer" value="' + html(offer.id) + '"' +
          (offerDocuments(offer).includes(id) ? ' checked' : '') + '> ' + html(itemTitle(offer)) + '</label>' +
          '<div class="actions">' + button('Budgetposten öffnen', 'budget-open-offer:' + offer.id) +
          (offerDocuments(offer).includes(id) ? button('Leistungen', 'budget-open-package:' + offer.id) : '') +
          '</div></div>').join('') + '</fieldset>' :
        '<p class="muted">Du kannst einen Budgetposten zu diesem Dokument anlegen.</p>') +
      (invoices.length ? '<h3>Verknüpfte Rechnungen</h3><div class="actions">' +
        invoices.map(invoice => button(html(invoice.title), 'budget-open-invoice:' + invoice.id)).join('') + '</div>' : ''),
    form => {
      const selected = new Set(form.getAll('offer'));
      return change(next => {
        for (const offer of next.offers) {
          const previous = offerDocuments(offer);
          if (selected.has(offer.id) === previous.includes(id)) continue;
          offer.documents = selected.has(offer.id) ? [...previous, id] : previous.filter(document => document !== id);
          offer.document = '';
        }
      });
    }, 'Zuordnung speichern');
  }

  function packageForm(id) {
    const offer = budget().offers.find(entry => entry.id === id);
    const items = offer.items ?? [];
    const included = items.filter(item => item.kind === 'included').map(packageItemGross);
    const delta = offer.amount !== null && included.length && included.every(amount => amount !== null) ?
      offer.amount - included.reduce((sum, amount) => sum + amount, 0) : null;
    modal('Leistungen · ' + itemTitle(offer),
      '<p>Paketpreis ' + money(offer.amount) + ' · Bekannter Budgetbetrag ' + money(packageTotal(offer)) + '</p>' +
      (delta === null ? '<p class="muted">Einzelsummen sind freiwillig. Sobald alle enthaltenen Leistungen einen Betrag haben, erscheint der Abgleich.</p>' :
        '<p>' + (delta === 0 ? 'Die erfassten Leistungen ergeben den Paketpreis.' : 'Differenz Paketpreis zu erfassten Leistungen: ' + money(delta)) + '</p>') +
      items.map(item => '<div class="row"><div><strong>' + html(item.title) + '</strong><small class="muted">' +
        html([item.category, itemKinds[item.kind], costKinds[item.costKind], money(packageItemGross(item))].filter(Boolean).join(' · ')) + '</small></div>' +
        button('Bearbeiten', 'budget-package-item:' + id + '/' + item.id) + '</div>').join('') +
      button('Leistung hinzufügen', 'budget-package-item:' + id), () => {}, 'Schließen');
  }

  function packageItem(key) {
    const [offerId, itemId] = key.split('/');
    const offer = budget().offers.find(entry => entry.id === offerId);
    const item = (offer.items ?? []).find(entry => entry.id === itemId) ??
      { id: tempId(), title: '', category: '', kind: 'included', amount: null };
    modal('Leistung im Paket', input('Leistung (z. B. Catering)', 'title', item.title, 'text', 'required maxlength="160"') +
      input('Budgetkategorie (optional)', 'category', item.category, 'text', 'maxlength="100"') +
      select('Preiswirkung', 'kind', itemKinds, item.kind) + amount('Betrag brutto (€; optional)', item.amount, true) +
      '<details><summary>Menge, Einzelpreis und Mehrwertsteuer</summary><div class="stack">' +
      '<p class="muted">Ein Einzelpreis mit Menge ersetzt den pauschalen Zeilenbetrag.</p>' +
      select('Kostenart', 'costKind', { '': 'Nicht angegeben', ...costKinds }, item.costKind ?? '') +
      input('Menge', 'quantity', item.price ? item.price.quantityMillis / 1000 : 1, 'number', 'min="0.001" max="10000" step="0.001"') +
      input('Einzelpreis (€)', 'unit', editAmount(item.price?.unitCents ?? null), 'text', 'inputmode="decimal" maxlength="11"') +
      select('Einzelpreis ist', 'basis', { gross: 'Brutto', net: 'Netto' }, item.price?.basis ?? 'gross') +
      input('Mehrwertsteuer (%)', 'tax', item.price ? item.price.taxBasisPoints / 100 : '', 'number', 'min="0" max="100" step="0.01"') +
      '</div></details>' +
      (itemId ? '<label class="check"><input type="checkbox" name="unlink"> Leistung aus dem Paket entfernen</label>' : ''),
    async form => {
      await change(next => {
        const entry = next.offers.find(row => row.id === offerId);
        entry.items ??= [];
        if (form.has('unlink')) entry.items = entry.items.filter(row => row.id !== itemId);
        else {
          const unitCents = eurosToCents(form.get('unit'), true);
          if (unitCents !== null && (!form.get('quantity') || form.get('tax') === '')) throw new Error('Gib zu einem Einzelpreis auch Menge und Mehrwertsteuer an. Bei 0 % bitte 0 eingeben.');
          const price = unitCents === null ? null : { unitCents, quantityMillis: Math.round(Number(form.get('quantity')) * 1000),
            taxBasisPoints: Math.round(Number(form.get('tax')) * 100), basis: form.get('basis') };
          update(entry.items, { ...item, title: form.get('title').trim(), category: form.get('category').trim(),
            kind: form.get('kind'), costKind: form.get('costKind'), price, amount: price ? null : eurosToCents(form.get('amount'), true) });
        }
      });
      return () => packageForm(offerId);
    });
  }

  function fromDialog(action) {
    return id => { window.document.querySelector('dialog[open]')?.close(); action(id); };
  }

  function invoiceForm(id) {
    const offers = budget().offers;
    if (!offers.length) throw new Error('Lege zuerst einen Budgetposten für die Rechnung an.');
    const invoice = budget().invoices.find(i => i.id === id) ??
      { id: tempId(), offer: offers[0].id, title: '', amount: null, due: '', document: '' };
    modal(id ? 'Rechnung bearbeiten' : 'Rechnung erfassen',
      select('Budgetposten', 'offer', Object.fromEntries(offers.map(o => [o.id, itemTitle(o)])), invoice.offer) +
      input('Bezeichnung', 'title', invoice.title, 'text', 'required maxlength="160"') +
      amount('Für diese Rechnung fälliger Betrag (€)', invoice.amount) +
      '<p class="muted">Bei einer Schlussrechnung, die eine separat erfasste Anzahlung bereits abzieht, nur die verbleibende Restforderung eintragen.</p>' +
      input('Fällig am', 'due', invoice.due, 'date') + docOptions(invoice.document),
      form => change(next => {
        const entry = { ...invoice, offer: form.get('offer'), title: form.get('title').trim(),
          amount: eurosToCents(form.get('amount')), due: form.get('due'), document: form.get('document') };
        if (!entry.amount || invoiceBalance(entry, next.payments) < 0) throw new Error('Der Rechnungsbetrag muss positiv und mindestens so hoch wie die erfassten Zahlungen sein.');
        update(next.invoices, entry);
      }));
  }

  function paymentForm(invoiceId, paymentId) {
    const invoice = budget().invoices.find(i => i.id === invoiceId);
    const payment = budget().payments.find(p => p.id === paymentId) ??
      { id: tempId(), invoice: invoiceId, amount: invoiceBalance(invoice, budget().payments), date: '' };
    modal(paymentId ? 'Zahlung bearbeiten' : 'Zahlung erfassen',
      '<p>' + html(invoice.title) + '</p>' + amount('Zahlungsbetrag (€)', payment.amount) +
      input('Zahlungsdatum', 'date', payment.date, 'date', 'required'),
      form => change(next => {
        const value = eurosToCents(form.get('amount'));
        const others = next.payments.filter(p => p.id !== payment.id);
        if (!value || value > invoiceBalance(invoice, others)) throw new Error('Der Betrag muss positiv sein und darf die offene Forderung nicht übersteigen.');
        update(next.payments, { ...payment, amount: value, date: form.get('date') });
      }));
  }

  function remove(key, id, label) {
    modal('Eintrag löschen', '<p>' + html(label) + ' wird entfernt.</p>', () => change(next => {
      if (key === 'offers' && next.invoices.some(i => i.offer === id)) throw new Error('Entferne zuerst die zugehörigen Rechnungen.');
      if (key === 'invoices' && next.payments.some(p => p.invoice === id)) throw new Error('Entferne zuerst die zugehörigen Zahlungen.');
      next[key] = next[key].filter(entry => entry.id !== id);
    }), 'Löschen');
  }

  function view() {
    const data = budget();
    const values = totals(data);
    const target = data.target;
    const stats = [['Budgetziel', target], ['Eingeplant', values.booked]];
    if (target !== null) stats.splice(2, 0, ['Budgetziel minus bekannte Aufträge', target - values.booked]);
    const offers = data.offers;
    const invoices = [...data.invoices].sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    return intro('Budget', 'Budgetposten erfassen und passende Dokumente verknüpfen.') +
      '<div class="bar">' + button('Budgetziel bearbeiten', 'budget-target') + '<div class="actions">' +
      '<a class="button" href="#documents">Dokumente</a>' + button('Budgetposten erfassen', 'budget-offer', 'primary') + '</div></div>' +
      '<div class="stats budget-stats">' + stats.map(([label, value]) => '<div class="card stat"><span class="muted">' +
        label + '</span><strong>' + (value === null ? 'Nicht gesetzt' : money(value)) + '</strong></div>').join('') + '</div>' +
      (values.unknown ? '<p class="muted">Eingeplante Posten mit offenen Beträgen: ' + values.unknown + '</p>' : '') +
      '<section class="card budget-section stack"><h2>Budgetposten</h2>' + (offers.length ? offers.map(o =>
        '<article class="row"><div><h3>' + html(itemTitle(o)) + '</h3>' +
        (o.booked ? '' : '<small class="muted">Nicht eingerechnet</small>') +
        '<div class="actions">' + offerDocuments(o).map(docButton).join('') + '</div></div>' +
        '<strong>' + money(packageTotal(o)) + '</strong><div class="actions">' +
        button('Bearbeiten', 'budget-offer:' + o.id) + '</div>' +
        '<details><summary>Mehr</summary><div class="actions">' +
        button(o.items?.length ? 'Leistungen (' + o.items.length + ')' : 'Leistungen erfassen', 'budget-package:' + o.id) +
        button('Löschen', 'budget-offer-delete:' + o.id) + '</div></details></article>').join('') :
        '<p class="muted">Noch keine Budgetposten erfasst.</p>') + '</section>' +
      '<details class="card budget-section"><summary>Rechnungen und Zahlungen' +
      (invoices.length ? ' · ' + money(values.open) + ' offen' : '') + '</summary><div class="stack">' +
      button('Rechnung erfassen', 'budget-invoice') + (invoices.length ? invoices.map(i => {
        const open = invoiceBalance(i, data.payments);
        const vendor = itemTitle(data.offers.find(o => o.id === i.offer));
        const payments = data.payments.filter(p => p.invoice === i.id);
        return '<article class="seat-area stack"><div class="bar"><div><h3>' + html(i.title) + '</h3><span class="muted">' +
          html(vendor) + (i.due ? ' · fällig ' + todayFormat(i.due) : '') +
          '</span></div><div><strong>' + money(i.amount) + '</strong><span class="pill">' + (open ? money(open) + ' offen' : 'Bezahlt') +
          '</span></div></div><div class="actions">' + button('Bearbeiten', 'budget-invoice:' + i.id) +
          button('Löschen', 'budget-invoice-delete:' + i.id) + (i.document ? docButton(i.document) : '') +
          (open ? button('Zahlung erfassen', 'budget-payment:' + i.id, 'primary') : '') + '</div>' +
          payments.map(p => '<div class="row"><div>' + todayFormat(p.date) + ' · ' + money(p.amount) + '</div>' +
            button('Zahlung bearbeiten', 'budget-payment-edit:' + p.id) + button('Zahlung löschen', 'budget-payment-delete:' + p.id) + '</div>').join('') +
          '</article>';
      }).join('') : '<p class="muted">Noch keine Rechnungen erfasst.</p>') + '</div></details>';
  }

  return {
    view,
    actions: {
      'budget-target': () => modal('Budgetziel bearbeiten', amount('Gesamtbudget (€; optional)', budget().target, true),
        form => change(next => { next.target = eurosToCents(form.get('amount'), true); })),
      'budget-offer': offerForm, 'budget-invoice': invoiceForm, 'budget-payment': paymentForm,
      'budget-document': documentForm, 'budget-open-offer': fromDialog(offerForm), 'budget-open-invoice': fromDialog(invoiceForm),
      'budget-new-from-doc': fromDialog(id => offerForm(null, id)), 'budget-package': packageForm,
      'budget-open-package': fromDialog(packageForm), 'budget-package-item': fromDialog(packageItem),
      'budget-payment-edit': id => paymentForm(budget().payments.find(p => p.id === id).invoice, id),
      'budget-offer-delete': id => remove('offers', id, itemTitle(budget().offers.find(o => o.id === id))),
      'budget-invoice-delete': id => remove('invoices', id, budget().invoices.find(i => i.id === id).title),
      'budget-payment-delete': id => remove('payments', id, 'Zahlung'),
    },
  };
}
