const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
});

export function formatCentavos(centavos: number): string {
  return pesoFormatter.format(centavos / 100);
}

export function centavosToPesoInput(centavos: number): string {
  return (centavos / 100).toFixed(2);
}

export function parsePesoToCentavos(input: string | number): number {
  const raw = typeof input === "number" ? input.toFixed(2) : input.replace(/[₱,\s]/g, "");
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) {
    throw new Error("Enter a peso amount with up to 2 decimal places.");
  }
  const [, sign, whole, fraction = ""] = match;
  const centavos = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return sign ? -centavos : centavos;
}
