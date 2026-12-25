import { getReportData, resolveReportRange } from "@/lib/admin";
import { getSession } from "@/lib/auth/session";
import { phtParts } from "@/lib/time";

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return new Response("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const { from, to } = resolveReportRange(
    url.searchParams.get("from") ?? undefined,
    url.searchParams.get("to") ?? undefined,
  );
  const report = await getReportData(from, to);

  const header = [
    "Paid at (PHT)",
    "Stay",
    "Guest",
    "Room",
    "Rate plan",
    "Method",
    "Amount (PHP)",
    "Reference",
    "Received by",
  ];
  const rows = report.payments.map((payment) => {
    const { dateKey, time } = phtParts(payment.paidAt);
    return [
      `${dateKey} ${time}`,
      payment.stay.code,
      payment.stay.guest.fullName,
      payment.stay.room.number,
      payment.stay.ratePlan.name,
      payment.method,
      (payment.amountCentavos / 100).toFixed(2),
      payment.reference ?? "",
      payment.receivedBy.name,
    ];
  });

  const csv = [header, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");

  return new Response(`\uFEFF${csv}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ais-report-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
