function order(value) {
  return value != null && String(value).trim() && Number.isFinite(Number(value))
    ? Number(value) : Infinity;
}

export function compareRows(a, b) {
  return order(a?.sortorder) - order(b?.sortorder) || Number(a?.id) - Number(b?.id);
}

export function compareCards(a, b) {
  return Number(!!b.action) - Number(!!a.action)
    || order(a.moduleOrder ?? a.sku?.sortorder) - order(b.moduleOrder ?? b.sku?.sortorder)
    || compareRows(a.sku, b.sku);
}
