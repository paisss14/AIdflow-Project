import React, { useState } from "react";
import { code } from "../api";
import { ActionButton, Badge, Card, Table } from "../components/Ui";

export function PrioritasAlokasiPage({
  state,
  helpers,
  onScore,
  onReview,
  onApprove,
  onRequestRevision,
  busy,
}) {
  const { person, personObj, desc, lines } = helpers;
  const [regionFilter, setRegionFilter] = useState("");
  const regions = [...new Set(state.recipients.map((p) => p.region))];

  const latestByPerson = {};
  for (const a of state.assessments) {
    if (a.state === "Tersinkron") latestByPerson[a.person] = a;
  }
  const usedAssessmentIds = new Set(state.allocations.map((a) => a.assessment));
  const readyToScore = Object.values(latestByPerson).filter(
    (a) =>
      !usedAssessmentIds.has(a.id) &&
      (!regionFilter || personObj(a.person)?.region === regionFilter),
  );

  const reviewList = state.allocations
    .filter(
      (a) =>
        ["Usulan", "Direvisi", "Perlu revisi"].includes(a.state) &&
        (!regionFilter || personObj(a.person)?.region === regionFilter),
    )
    .sort((a, b) => b.score - a.score);

  return (
    <Card
      title="Urutan prioritas & persetujuan"
      subtitle="Klik baris usulan untuk menyetujui, meminta revisi, atau melihat detail."
    >
      <div className="toolbar">
        <select
          aria-label="Filter wilayah"
          value={regionFilter}
          onChange={(e) => setRegionFilter(e.target.value)}
        >
          <option value="">Semua wilayah</option>
          {regions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <button
          type="button"
          className="primary"
          disabled={busy || !readyToScore.length}
          onClick={() => onScore(regionFilter)}
        >
          {readyToScore.length
            ? `Hitung prioritas (${readyToScore.length} asesmen baru)`
            : "Semua asesmen sudah dihitung"}
        </button>
      </div>
      <Table
        heads={["Alokasi", "Penerima", "Skor", "Usulan bantuan", "Status"]}
        rows={reviewList.map((a) => [
          a.id,
          code("AL", a.id),
          person(a.person),
          a.score,
          desc(lines(a), "quantity"),
          <Badge s={a.state} />,
        ])}
        renderExpanded={(id) => {
          const a = reviewList.find((x) => x.id === id);
          if (!a) return null;
          return (
            <>
              <span className="expanded-hint">
                {a.reply
                  ? `Jawaban petugas: ${a.reply}`
                  : a.note
                  ? `Catatan revisi: ${a.note}`
                  : `Usulan: ${desc(lines(a), "quantity")}`}
              </span>
              <div className="row-actions">
                <ActionButton label="Detail" onClick={() => onReview(a.id)} />
                {["Usulan", "Direvisi"].includes(a.state) && (
                  <>
                    <ActionButton
                      label="Setujui alokasi"
                      primary
                      onClick={() => onApprove(a.id)}
                    />
                    <ActionButton
                      label="Minta revisi"
                      onClick={() => onRequestRevision(a)}
                    />
                  </>
                )}
              </div>
            </>
          );
        }}
        empty="Belum ada usulan alokasi yang perlu ditinjau."
      />
    </Card>
  );
}

export function StokBantuanPage({
  state,
  helpers,
  lowStock,
  onReceiveStock,
  onViewItem,
}) {
  const { item } = helpers;
  const [condFilter, setCondFilter] = useState("");
  const displayedStock = condFilter ? lowStock : state.stock;

  return (
    <>
      <Card
        title="Persediaan gudang utama"
        subtitle="Klik baris barang untuk melihat rincian batas stok menipis."
      >
        <div className="toolbar">
          <select
            aria-label="Filter kondisi stok"
            value={condFilter}
            onChange={(e) => setCondFilter(e.target.value)}
          >
            <option value="">Semua kondisi</option>
            <option value="Menipis">Menipis ({lowStock.length})</option>
          </select>
          <button type="button" className="primary" onClick={onReceiveStock}>
            + Catat stok masuk
          </button>
        </div>
        <Table
          heads={["Barang", "Fisik", "Dicadangkan", "Tersedia", "Kondisi"]}
          rows={displayedStock.map((x) => [
            x.id,
            x.name,
            `${x.physical} ${x.unit}`,
            `${x.reserved} ${x.unit}`,
            `${x.physical - x.reserved} ${x.unit}`,
            <Badge s={lowStock.includes(x) ? "Menipis" : "Aman"} />,
          ])}
          renderExpanded={(id) => {
            const x = item(id);
            if (!x) return null;
            return (
              <>
                <span className="expanded-hint">
                  Batas menipis: {x.minimum} {x.unit} · Tersedia:{" "}
                  {x.physical - x.reserved} {x.unit}
                </span>
                <div className="row-actions">
                  <ActionButton
                    label="Rincian stok"
                    primary
                    onClick={() => onViewItem(x.id)}
                  />
                </div>
              </>
            );
          }}
        />
      </Card>

      <Card title="Riwayat penerimaan stok">
        <Table
          heads={["Tanggal", "Barang", "Jumlah", "Sumber"]}
          rows={state.stock_receipts
            .slice()
            .reverse()
            .map((r) => [
              r.id,
              r.day,
              item(r.item)?.name || "—",
              `${r.quantity} ${item(r.item)?.unit || ""}`,
              r.source,
            ])}
        />
      </Card>
    </>
  );
}

export function DistribusiPage({
  state,
  helpers,
  initialFilter = "",
  onReviewAlloc,
  onCancelRest,
  onOpenTransaction,
  onFollowup,
}) {
  const { person, desc, lines } = helpers;
  const [allocFilter, setAllocFilter] = useState(initialFilter);
  const [deliveryFilter, setDeliveryFilter] = useState(
    ["Selesai", "Sebagian", "Gagal"].includes(initialFilter) ? initialFilter : "",
  );

  const allocRows = state.allocations.filter(
    (a) =>
      !["Usulan", "Perlu revisi", "Direvisi"].includes(a.state) &&
      (!allocFilter || a.state === allocFilter),
  );

  const deliveryRows = state.deliveries
    .filter((d) => !deliveryFilter || d.state === deliveryFilter)
    .slice()
    .reverse();

  return (
    <>
      <Card
        title="Status alokasi distribusi"
        subtitle="Klik baris alokasi untuk melihat detail atau membatalkan sisa reservasi."
      >
        <div className="toolbar">
          <select
            aria-label="Filter status alokasi"
            value={allocFilter}
            onChange={(e) => setAllocFilter(e.target.value)}
          >
            <option value="">Semua status alokasi</option>
            {[
              "Siap dikirim",
              "Sebagian",
              "Selesai",
              "Gagal",
              "Dijadwalkan ulang",
              "Sisa dibatalkan",
            ].map((st) => (
              <option key={st}>{st}</option>
            ))}
          </select>
        </div>
        <Table
          heads={["Alokasi", "Penerima", "Skor", "Bantuan", "Status"]}
          rows={allocRows.map((a) => [
            a.id,
            code("AL", a.id),
            person(a.person),
            a.score,
            desc(lines(a), "quantity"),
            <Badge s={a.state} />,
          ])}
          renderExpanded={(id) => {
            const a = allocRows.find((x) => x.id === id);
            if (!a) return null;
            return (
              <>
                <span className="expanded-hint">
                  Sudah diserahkan: {desc(lines(a), "delivered")}
                </span>
                <div className="row-actions">
                  <ActionButton
                    label="Detail"
                    primary
                    onClick={() => onReviewAlloc(a.id)}
                  />
                  {["Sebagian", "Gagal", "Dijadwalkan ulang"].includes(a.state) && (
                    <ActionButton
                      label="Batalkan sisa"
                      onClick={() => onCancelRest(a.id)}
                    />
                  )}
                </div>
              </>
            );
          }}
        />
      </Card>

      <Card
        title="Pencatatan lapangan"
        subtitle="Klik baris transaksi untuk melihat rincian atau menindaklanjuti distribusi gagal."
      >
        <div className="toolbar">
          <select
            aria-label="Filter status penyerahan"
            value={deliveryFilter}
            onChange={(e) => setDeliveryFilter(e.target.value)}
          >
            <option value="">Semua status penyerahan</option>
            {["Selesai", "Sebagian", "Gagal"].map((st) => (
              <option key={st}>{st}</option>
            ))}
          </select>
        </div>
        <Table
          heads={["Transaksi", "Penerima", "Tanggal", "Status"]}
          rows={deliveryRows.map((d) => {
            const al = state.allocations.find((a) => a.id === d.allocation);
            return [
              d.id,
              code("DS", d.id),
              al ? person(al.person) : "—",
              d.day,
              <Badge s={d.state} />,
            ];
          })}
          renderExpanded={(id) => {
            const d = deliveryRows.find((x) => x.id === id);
            if (!d) return null;
            const al = state.allocations.find((a) => a.id === d.allocation);
            const canFollow =
              d.state === "Gagal" && !d.followup && al?.state === "Gagal";
            return (
              <>
                <span className="expanded-hint">
                  {d.reason
                    ? `Kendala: ${d.reason}`
                    : d.proof
                    ? `Bukti: ${d.proof}`
                    : "Klik rincian untuk detail lengkap"}
                </span>
                <div className="row-actions">
                  <ActionButton
                    label="Rincian"
                    onClick={() => onOpenTransaction(d.id)}
                  />
                  {canFollow && (
                    <ActionButton
                      label="Tindak lanjut"
                      primary
                      onClick={() => onFollowup(d.id)}
                    />
                  )}
                </div>
              </>
            );
          }}
        />
      </Card>
    </>
  );
}

export function LaporanArsipPage({ state, onNewReport, onOpenArchive }) {
  return (
    <Card
      title="Arsip laporan distribusi"
      subtitle="Klik baris arsip untuk membuka salinan laporan yang tersimpan."
      action={
        <button type="button" className="primary" onClick={onNewReport}>
          + Susun laporan baru
        </button>
      }
    >
      <Table
        heads={["Periode", "Wilayah", "Diarsipkan"]}
        rows={state.report_archives
          .slice()
          .reverse()
          .map((r) => [
            r.id,
            r.period,
            r.region || "Semua wilayah",
            r.day,
          ])}
        renderExpanded={(id) => {
          const arc = state.report_archives.find((r) => r.id === id);
          if (!arc) return null;
          return (
            <>
              <span className="expanded-hint">
                Periode {arc.period} · {arc.region || "Semua wilayah"}
              </span>
              <div className="row-actions">
                <ActionButton
                  label="Lihat arsip"
                  primary
                  onClick={() => onOpenArchive(arc)}
                />
              </div>
            </>
          );
        }}
      />
    </Card>
  );
}
