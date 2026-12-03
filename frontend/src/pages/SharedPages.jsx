import React, { useState } from "react";
import { code } from "../api";
import { ActionButton, Badge, Card, Table } from "../components/Ui";

export function BerandaPage({
  staff,
  metrics,
  ready,
  allocations,
  regions,
  go,
  allocTable,
}) {
  return (
    <>
      <p className="sub">
        Ringkasan operasional bantuan masyarakat
        {regions.length ? ` · Wilayah aktif: ${regions.join(", ")}` : ""}
      </p>
      <div className="metrics">
        {metrics.map(([title, val, targetPage, targetFilter]) => (
          <button key={title} onClick={() => go(targetPage, targetFilter || "")}>
            <span className="metric-top">
              <span>{title}</span>
              <span className="metric-arrow" aria-hidden="true">→</span>
            </span>
            <strong>{val}</strong>
          </button>
        ))}
      </div>
      <Card
        title={staff ? "Penyerahan siap dicatat" : "Alokasi terbaru"}
        subtitle="Klik salah satu baris untuk membuka pilihan aksi."
      >
        {allocTable(staff ? ready : allocations.slice().reverse().slice(0, 10))}
      </Card>
    </>
  );
}

export function RiwayatPage({ state, helpers, onOpenTransaction }) {
  const [monthFilter, setMonthFilter] = useState("");
  const { person } = helpers;
  const filtered = state.deliveries.filter((d) =>
    !monthFilter ? true : d.day.startsWith(monthFilter),
  );

  return (
    <Card
      title="Riwayat penyerahan"
      subtitle={`Menampilkan ${filtered.length} dari ${state.deliveries.length} transaksi. Klik baris untuk melihat aksi.`}
    >
      <div className="toolbar">
        <label className="inline-label">
          Filter periode
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
          />
        </label>
        {monthFilter && (
          <ActionButton label="Tampilkan semua" onClick={() => setMonthFilter("")} />
        )}
      </div>
      <Table
        heads={["Transaksi", "Penerima", "Tanggal", "Status"]}
        rows={filtered
          .slice()
          .reverse()
          .map((d) => {
            const al = state.allocations.find((a) => a.id === d.allocation);
            return [
              d.id,
              code("DS", d.id),
              al ? person(al.person) : "—",
              d.day,
              <Badge s={d.state} />,
            ];
          })}
        renderExpanded={(id) => (
          <>
            <span className="expanded-hint">Transaksi {code("DS", id)}</span>
            <div className="row-actions">
              <ActionButton
                label="Lihat rincian"
                primary
                onClick={() => onOpenTransaction(id)}
              />
            </div>
          </>
        )}
        empty="Belum ada transaksi penyerahan pada periode ini."
      />
    </Card>
  );
}
