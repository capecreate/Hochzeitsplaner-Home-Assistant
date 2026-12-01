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
  return { booked: sum(booked, 'amount'), unknown: booked.filter(o => o.amount === null).length,
    invoiced, paid, open: invoiced - paid };
}

export function invoiceBalance(invoice, payments) {
  return invoice.amount - payments.filter(p => p.invoice === invoice.id).reduce((sum, p) => sum + p.amount, 0);
}
