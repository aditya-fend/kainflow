const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("id-ID");

export function formatRupiah(value: number): string {
  return rupiahFormatter.format(value);
}

export function formatMeters(value: number): string {
  return `${numberFormatter.format(value)} m`;
}

export function formatRolls(value: number): string {
  return `${numberFormatter.format(value)} roll`;
}
