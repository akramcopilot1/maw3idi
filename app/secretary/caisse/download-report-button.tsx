"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import { getDailyReport, type DailyReport } from "./report-actions";

// Manual formatting: the PDF font cannot draw the special spaces used by Intl
function money(n: number) {
  const [int, dec] = n.toFixed(2).split(".");
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, " ")},${dec} DH`;
}

async function buildPdf(r: DailyReport) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const margin = 14;

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text("Rapport de Caisse Journalier", margin, 20);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(100, 116, 139);
  doc.text(r.clinicName, margin, 27);
  doc.text(r.dateLabel, width - margin, 27, { align: "right" });
  doc.setDrawColor(13, 148, 136);
  doc.setLineWidth(0.8);
  doc.line(margin, 31, width - margin, 31);

  // Table
  autoTable(doc, {
    startY: 37,
    margin: { left: margin, right: margin, bottom: 18 },
    theme: "grid",
    head: [["Heure", "Nom et Prénom", "Actes", "Mode", "Montant payé"]],
    body: r.rows.length
      ? r.rows.map((x) => [x.time, x.name, x.acts, x.method, money(x.paid)])
      : [
          [
            {
              content: "Aucune consultation enregistrée aujourd'hui.",
              colSpan: 5,
              styles: { halign: "center" },
            },
          ],
        ],
    styles: { fontSize: 10, cellPadding: 3, lineColor: [226, 232, 240] },
    headStyles: { fillColor: [13, 148, 136], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 17 },
      1: { cellWidth: 48 },
      3: { cellWidth: 22 },
      4: { cellWidth: 32, halign: "right" },
    },
  });

  // Summary
  let y =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY + 10;

  const lines: [string, string][] = [
    ["Nombre de consultations", String(r.rows.length)],
    ["Total facturé", money(r.totalBilled)],
    ["Part mutuelle / assurance", money(r.totalInsurer)],
    ["Restes à payer (patients)", money(r.totalRemaining)],
    ...r.byMethod.map(
      (m): [string, string] => [`Encaissé - ${m.label}`, money(m.amount)]
    ),
  ];

  // Keep the whole summary on one page
  if (y + lines.length * 6 + 22 > height - 18) {
    doc.addPage();
    y = 20;
  }

  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);
  for (const [label, value] of lines) {
    doc.text(label, margin, y);
    doc.text(value, width - margin, y, { align: "right" });
    y += 6;
  }

  doc.setFillColor(13, 148, 136);
  doc.roundedRect(margin, y, width - margin * 2, 14, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text("TOTAL ENCAISSÉ", margin + 5, y + 9);
  doc.text(money(r.totalPaid), width - margin - 5, y + 9, { align: "right" });

  // Page numbers
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Maw3idi - Page ${i}/${pages}`, width / 2, height - 8, {
      align: "center",
    });
  }

  doc.save(`rapport-caisse-${r.fileDate}.pdf`);
}

export default function DownloadReportButton({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function download() {
    setBusy(true);
    setError(false);
    try {
      const report = await getDailyReport();
      if (!report) throw new Error("no report");
      await buildPdf(report);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2 pb-4">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 px-6 py-3 font-semibold text-white shadow-lg shadow-teal-500/30 transition hover:brightness-105 disabled:opacity-50"
      >
        <FileDown size={18} />
        {busy ? "…" : label}
      </button>
      {error && (
        <p className="text-sm text-red-600">
          Impossible de générer le rapport. Réessayez.
        </p>
      )}
    </div>
  );
}