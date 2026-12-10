export function eurosToCents(value, optional = false) {
  const text = value.trim().replace(',', '.');
  if (!text && optional) return null;
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(text)) throw new Error('Beträge bitte in Euro eingeben, mit höchstens zwei Nachkommastellen.');
  const [whole, fraction = ''] = text.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function totals(budget) {
  const sum = (list, key) => list.reduce((total, row) => total + (row[key] ?? 0), 0);
  const booked = budget.offers.filter(o => o.booked);
  const invoiced = sum(budget.invoices, 'amount');
  const paid = sum(budget.payments, 'amount');
  return { booked: booked.reduce((total, offer) => total + (packageTotal(offer) ?? 0), 0),
    unknown: booked.filter(offer => offer.amount === null || offer.items?.some(item => item.kind === 'extra' && packageItemGross(item) === null)).length,
    invoiced, paid, open: invoiced - paid };
}

export function packageTotal(offer) {
  const extras = (offer.items ?? []).filter(item => item.kind === 'extra').map(packageItemGross).filter(amount => amount !== null);
  return offer.amount === null && !extras.length ? null : extras.reduce((total, amount) => total + amount, offer.amount ?? 0);
}

export function packageItemGross(item) {
  if (!item.price) return item.amount;
  const { unitCents, quantityMillis, taxBasisPoints, basis } = item.price;
  const gross = BigInt(unitCents) * BigInt(quantityMillis) * BigInt(basis === 'net' ? 10000 + taxBasisPoints : 10000);
  return Number((gross + 5000000n) / 10000000n);
}

export function offerDocuments(offer) {
  return [...new Set([offer.document, ...(offer.documents ?? [])].filter(Boolean))];
}

export function invoiceBalance(invoice, payments) {
  return invoice.amount - payments.filter(p => p.invoice === invoice.id).reduce((sum, p) => sum + p.amount, 0);
}
