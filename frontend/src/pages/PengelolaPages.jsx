import React, { useEffect, useState } from "react";
import { code } from "../api";
import { Badge, Card, KeyValueList, Table } from "../components/Ui";

function formatPeriodLabel(period) {
  if (!/^\d{4}-\d{2}$/.test(period || "")) return period || "—";
  const [y, m] = period.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
}

export function PrioritasAlokasiPage({
  state,
  helpers,
  initialDetail,
  onClearDetail,
  onBackHome,
  onScore,
  onApproveWithModal,
  onRequestRevision,
  onReviewRevisionModal,
  busy,
}) {
  const { person, personObj, desc, lines } = helpers;
  const regions = [...new Set(state.recipients.map((p) => p.region))];
  const [selectedRegion, setSelectedRegion] = useState("");
  const [criteria, setCriteria] = useState(
    "Kerentanan, kondisi terdampak, kebutuhan",
  );
  const [step, setStep] = useState("input"); // "input" | "list" | "detail"
  const [selectedAllocId, setSelectedAllocId] = useState(
    initialDetail?.allocId || null,
  );

  useEffect(() => {
    if (initialDetail?.allocId) {
      setSelectedAllocId(initialDetail.allocId);
      setStep("detail");
    }
  }, [initialDetail]);

  const latestByPerson = {};
  for (const a of state.assessments) {
    if (a.state === "Tersinkron") latestByPerson[a.person] = a;
  }
  const usedAssessmentIds = new Set(state.allocations.map((a) => a.assessment));
  const readyToScore = Object.values(latestByPerson).filter(
    (a) =>
      !usedAssessmentIds.has(a.id) &&
      (!selectedRegion || personObj(a.person)?.region === selectedRegion),
  );

  const rankedList = state.allocations
    .filter(
      (a) =>
        ["Usulan", "Direvisi", "Perlu revisi"].includes(a.state) &&
        (!selectedRegion || personObj(a.person)?.region === selectedRegion),
    )
    .sort((a, b) => b.score - a.score);

  const selectedAlloc = state.allocations.find((a) => a.id === selectedAllocId);

  if (step === "detail" && selectedAlloc) {
    const p = personObj(selectedAlloc.person);
    const ass = state.assessments.find(
      (x) => x.id === selectedAlloc.assessment,
    );
    const basis =
      [
        ass ? `Kerentanan ${ass.risk}` : "",
        p?.condition || "",
      ]
        .filter(Boolean)
        .join(" · ") || criteria;

    const canDecide = ["Usulan", "Direvisi"].includes(selectedAlloc.state);
    const hasRevisionReply =
      selectedAlloc.state === "Direvisi" || Boolean(selectedAlloc.reply);

    return (
      <>
        <h1>Tinjau alokasi</h1>
        <p className="page-sub">
          Prioritas dan rekomendasi / {person(selectedAlloc.person)}
        </p>
        <KeyValueList
          title={`Usulan untuk ${person(selectedAlloc.person)}`}
          items={[
            ["Nomor alokasi", code("AL", selectedAlloc.id)],
            ["Dasar prioritas", basis],
            ["Usulan bantuan", desc(lines(selectedAlloc), "quantity")],
          ]}
          note={`Peninjauan · Skor prioritas ${selectedAlloc.score} · Periksa jumlah dan kondisi keluarga.`}
        />
        <div className="page-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              setSelectedAllocId(null);
              if (initialDetail?.fromHome && onBackHome) {
                onClearDetail?.();
                onBackHome();
              } else {
                onClearDetail?.();
                setStep("list");
              }
            }}
          >
            Kembali
          </button>
          {canDecide && (
            <>
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() => onApproveWithModal(selectedAlloc)}
              >
                Setujui alokasi
              </button>
              <button
                type="button"
                className="btn-outline"
                disabled={busy}
                onClick={() => onRequestRevision(selectedAlloc)}
              >
                Minta revisi
              </button>
            </>
          )}
          {hasRevisionReply && (
            <button
              type="button"
              className="btn-outline"
              disabled={busy}
              onClick={() => onReviewRevisionModal(selectedAlloc)}
            >
              Tinjau hasil revisi
            </button>
          )}
        </div>
      </>
    );
  }

  if (step === "list") {
    return (
      <>
        <h1>Urutan prioritas</h1>
        <p className="page-sub">
          Klik baris penerima untuk meninjau usulan masing-masing.
        </p>
        <Card title="Hasil perhitungan">
          <Table
            heads={["Penerima", "Urutan / Skor", "Rekomendasi"]}
            showArrow
            rows={rankedList.map((a, idx) => [
              a.id,
              person(a.person),
              `${idx + 1} / ${a.score}`,
              desc(lines(a), "quantity"),
            ])}
            onRow={(id) => {
              setSelectedAllocId(id);
              setStep("detail");
            }}
            empty="Belum ada usulan alokasi untuk wilayah ini."
          />
        </Card>
        <div className="page-actions">
          <button
            type="button"
            className="primary"
            onClick={() => setStep("input")}
          >
            Kembali
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <h1>Prioritas dan rekomendasi</h1>
      <p className="page-sub">
        Tinjau kebutuhan penerima berdasarkan asesmen tersinkron.
      </p>
      <section className="kv-section">
        <h2>Input Dasar perhitungan</h2>
        <div className="kv-list">
          <div className="kv-row">
            <span className="kv-label">Wilayah</span>
            <div className="kv-val">
              <select
                aria-label="Wilayah"
                className="kv-input"
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
              >
                <option value="">Semua wilayah</option>
                {regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="kv-row">
            <span className="kv-label">Kriteria</span>
            <div className="kv-val">
              <input
                aria-label="Kriteria"
                type="text"
                className="kv-input"
                value={criteria}
                onChange={(e) => setCriteria(e.target.value)}
                placeholder="Masukkan kriteria atau catatan rekomendasi"
              />
            </div>
          </div>
        </div>
        <p className="sub-note">
          Persediaan mengacu pada stok yang tersedia
          {readyToScore.length
            ? ` · ${readyToScore.length} asesmen baru siap dihitung`
            : ""}
        </p>
      </section>
      <div className="page-actions">
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={async () => {
            if (readyToScore.length) {
              await onScore(selectedRegion);
            }
            setStep("list");
          }}
        >
          {busy ? "Menghitung…" : "Hitung prioritas"}
        </button>
      </div>
    </>
  );
}

export function StokBantuanPage({
  state,
  helpers,
  lowStock,
  initialDetail,
  onClearDetail,
  onReceiveStock,
}) {
  const { item } = helpers;
  const [selectedItemId, setSelectedItemId] = useState(
    initialDetail?.itemId || null,
  );

  useEffect(() => {
    if (initialDetail?.itemId) {
      setSelectedItemId(initialDetail.itemId);
    }
  }, [initialDetail]);

  const selectedItem = item(selectedItemId);

  if (selectedItem) {
    const avail = selectedItem.physical - selectedItem.reserved;
    const isLow = lowStock.some((x) => x.id === selectedItem.id);
    return (
      <>
        <h1>{selectedItem.name}</h1>
        <p className="page-sub">Rincian stok / Gudang utama</p>
        <div className="metrics">
          <div className="metric-card">
            <span className="metric-top">
              <span>Stok fisik</span>
            </span>
            <strong>
              {selectedItem.physical} {selectedItem.unit}
            </strong>
          </div>
          <div className="metric-card">
            <span className="metric-top">
              <span>Dicadangkan</span>
            </span>
            <strong>
              {selectedItem.reserved} {selectedItem.unit}
            </strong>
          </div>
          <div className="metric-card">
            <span className="metric-top">
              <span>Tersedia</span>
            </span>
            <strong>
              {avail} {selectedItem.unit}
            </strong>
          </div>
        </div>
        <p className="sub-note">
          {isLow
            ? `Sisa ${avail} ${selectedItem.unit} menipis (batas minimum ${selectedItem.minimum} ${selectedItem.unit}). Segera catat stok masuk.`
            : `${selectedItem.name} tersedia untuk alokasi berikutnya.`}
        </p>
        <div className="page-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              setSelectedItemId(null);
              onClearDetail?.();
            }}
          >
            Semua barang
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <h1>Stok bantuan</h1>
      <p className="page-sub">Gudang utama · Ketersediaan setelah reservasi</p>
      <Card title="Persediaan barang">
        <Table
          heads={["Barang", "Tersedia", "Kondisi"]}
          showArrow
          rows={state.stock.map((x) => [
            x.id,
            x.name,
            `${x.physical - x.reserved} ${x.unit}`,
            <Badge s={lowStock.includes(x) ? "Menipis" : "Aman"} />,
          ])}
          onRow={(id) => setSelectedItemId(id)}
        />
      </Card>
      <div className="page-actions">
        <button type="button" className="primary" onClick={onReceiveStock}>
          Catat stok masuk
        </button>
      </div>
    </>
  );
}

export function DistribusiPage({
  state,
  helpers,
  initialFilter = "",
  initialDetail,
  onClearDetail,
  onBackHome,
  onOpenFilterModal,
  onOpenAllocReadyModal,
  onOpenDeliveryModal,
  onSaveFollowup,
  onOpenTransaction,
  busy,
}) {
  const { person, desc, lines } = helpers;
  const [statusFilter, setStatusFilter] = useState(initialFilter);
  const [view, setView] = useState(
    initialDetail?.deliveryId ? "followup" : "list",
  ); // "list" | "followup" | "history"
  const [selectedDeliveryId, setSelectedDeliveryId] = useState(
    initialDetail?.deliveryId || null,
  );
  const [followupNote, setFollowupNote] = useState("");
  const [followupError, setFollowupError] = useState("");
  const [historyMonth, setHistoryMonth] = useState("");
  const [showPeriodInput, setShowPeriodInput] = useState(false);

  useEffect(() => {
    if (initialDetail?.deliveryId) {
      setSelectedDeliveryId(initialDetail.deliveryId);
      setFollowupNote("");
      setFollowupError("");
      setView("followup");
    }
  }, [initialDetail]);

  const selectedDelivery = state.deliveries.find(
    (d) => d.id === selectedDeliveryId,
  );

  if (view === "followup" && selectedDelivery) {
    const al = state.allocations.find(
      (a) => a.id === selectedDelivery.allocation,
    );
    const deliveredItems = state.delivery_items.filter(
      (l) => l.delivery === selectedDelivery.id,
    );
    const totalDelivered = deliveredItems.reduce(
      (sum, l) => sum + l.quantity,
      0,
    );

    return (
      <>
        <h1>Tindak lanjut distribusi</h1>
        <p className="page-sub">
          Distribusi / {code("DS", selectedDelivery.id)}
        </p>
        {followupError && <p role="alert">{followupError}</p>}
        <section className="kv-section">
          <h2>Kasus gagal</h2>
          <div className="kv-list">
            <div className="kv-row">
              <span className="kv-label">Penerima</span>
              <span className="kv-val">
                {al ? person(al.person) : "—"}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-label">Penyebab</span>
              <span className="kv-val">
                {selectedDelivery.reason || "—"}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-label">Jumlah diserahkan</span>
              <span className="kv-val">
                {totalDelivered
                  ? desc(deliveredItems, "quantity")
                  : "0"}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-label">Tindak lanjut</span>
              <div className="kv-val">
                <input
                  aria-label="Tindak lanjut"
                  type="text"
                  className="kv-input"
                  value={followupNote}
                  onChange={(e) => setFollowupNote(e.target.value)}
                  placeholder="Masukkan tindak lanjut untuk petugas"
                />
              </div>
            </div>
          </div>
          <p className="sub-note">Penanggung jawab · Pengelola bantuan</p>
        </section>
        <div className="page-actions">
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => {
              setSelectedDeliveryId(null);
              if (initialDetail?.fromHome && onBackHome) {
                onClearDetail?.();
                onBackHome();
              } else {
                onClearDetail?.();
                setView("list");
              }
            }}
          >
            Kembali
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={async () => {
              if (!followupNote.trim()) {
                setFollowupError("Masukkan catatan tindak lanjut untuk petugas.");
                return;
              }
              setFollowupError("");
              await onSaveFollowup(
                selectedDelivery,
                followupNote.trim(),
                () => {
                  setSelectedDeliveryId(null);
                  onClearDetail?.();
                  setView("list");
                },
              );
            }}
          >
            {busy ? "Menyimpan…" : "Simpan tindak lanjut"}
          </button>
        </div>
      </>
    );
  }

  if (view === "history") {
    const completed = state.deliveries.filter(
      (d) =>
        d.state === "Selesai" &&
        (!historyMonth || d.day.startsWith(historyMonth)),
    );

    if (historyMonth && !completed.length) {
      return (
        <>
          <h1>Riwayat penerimaan</h1>
          <p className="page-sub">{formatPeriodLabel(historyMonth)}</p>
          <p className="sub-note">
            <strong>Belum ada penyerahan pada periode ini.</strong>
          </p>
          <div className="page-actions">
            {!showPeriodInput ? (
              <button
                type="button"
                className="primary"
                onClick={() => setShowPeriodInput(true)}
              >
                Ubah periode
              </button>
            ) : (
              <div className="toolbar">
                <label className="inline-label">
                  Periode
                  <input
                    type="month"
                    value={historyMonth}
                    onChange={(e) => setHistoryMonth(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => {
                    setHistoryMonth("");
                    setShowPeriodInput(false);
                  }}
                >
                  Semua periode
                </button>
              </div>
            )}
            <button
              type="button"
              className="primary"
              onClick={() => {
                setHistoryMonth("");
                setShowPeriodInput(false);
                setView("list");
              }}
            >
              Kembali
            </button>
          </div>
        </>
      );
    }

    return (
      <>
        <h1>Riwayat penerimaan</h1>
        <p className="page-sub">Penyerahan bantuan yang sudah tercatat.</p>
        <Card title="Transaksi selesai">
          <Table
            heads={["Penerima", "Tanggal", "Status"]}
            showArrow
            rows={completed
              .slice()
              .reverse()
              .map((d) => {
                const al = state.allocations.find((a) => a.id === d.allocation);
                return [
                  d.id,
                  al ? person(al.person) : "—",
                  d.day,
                  <Badge s={d.state} />,
                ];
              })}
            onRow={(id) => onOpenTransaction(id)}
            empty="Belum ada penyerahan pada periode ini."
          />
        </Card>
        <div className="page-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              setHistoryMonth("");
              setShowPeriodInput(false);
              setView("list");
            }}
          >
            Kembali
          </button>
          {!showPeriodInput ? (
            <button
              type="button"
              className="primary"
              onClick={() => setShowPeriodInput(true)}
            >
              Pilih periode
            </button>
          ) : (
            <div className="toolbar">
              <label className="inline-label">
                Periode
                <input
                  type="month"
                  value={historyMonth}
                  onChange={(e) => setHistoryMonth(e.target.value)}
                />
              </label>
              {historyMonth && (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setHistoryMonth("")}
                >
                  Reset
                </button>
              )}
            </div>
          )}
        </div>
      </>
    );
  }

  // Combined Distribusi rows: active allocations (AL-xxx) + deliveries (DS-xxx)
  const combined = [];
  for (const a of state.allocations) {
    if (["Siap dikirim", "Sebagian", "Dijadwalkan ulang"].includes(a.state)) {
      combined.push({
        key: `al-${a.id}`,
        codeLabel: code("AL", a.id),
        recipient: person(a.person),
        status: a.state,
        onClick: () => onOpenAllocReadyModal(a),
      });
    }
  }
  for (const d of state.deliveries.slice().reverse()) {
    const al = state.allocations.find((a) => a.id === d.allocation);
    combined.push({
      key: `ds-${d.id}`,
      codeLabel: code("DS", d.id),
      recipient: al ? person(al.person) : "—",
      status: d.state,
      onClick: () => {
        if (d.state === "Gagal" && !d.followup && al?.state === "Gagal") {
          setSelectedDeliveryId(d.id);
          setFollowupNote("");
          setFollowupError("");
          setView("followup");
        } else {
          onOpenDeliveryModal(d);
        }
      },
    });
  }

  const filteredRows = combined.filter(
    (r) => !statusFilter || r.status === statusFilter,
  );

  return (
    <>
      <h1>Distribusi</h1>
      <p className="page-sub">
        Pengelola memantau realisasi penyerahan dan menangani kendala.
      </p>
      <Card title="Daftar distribusi">
        <Table
          heads={["Transaksi", "Penerima", "Status"]}
          showArrow
          rows={filteredRows.map((r) => [
            r.key,
            r.codeLabel,
            r.recipient,
            <Badge s={r.status} />,
          ])}
          onRow={(key) => {
            const found = filteredRows.find((r) => r.key === key);
            if (found) found.onClick();
          }}
          empty="Belum ada data distribusi untuk status ini."
        />
      </Card>
      <div className="page-actions">
        <button
          type="button"
          className="primary"
          onClick={() => setView("history")}
        >
          Riwayat penerimaan
        </button>
        <button
          type="button"
          className="btn-outline"
          onClick={() =>
            onOpenFilterModal(statusFilter, (next) => setStatusFilter(next))
          }
        >
          {statusFilter ? `Filter: ${statusFilter}` : "Filter status"}
        </button>
      </div>
    </>
  );
}

export function LaporanArsipPage({
  state,
  onOpenPeriodModal,
  onOpenRecipientDetail,
}) {
  const [activeArchive, setActiveArchive] = useState(null); // { id?, period, region, rows } | { empty: true, period, region }

  if (activeArchive?.empty) {
    return (
      <>
        <h1>Arsip {formatPeriodLabel(activeArchive.period)}</h1>
        <p className="page-sub">
          {activeArchive.region || "Semua wilayah"} /{" "}
          {formatPeriodLabel(activeArchive.period)}
        </p>
        <KeyValueList
          title="Informasi arsip"
          items={[
            ["Periode", formatPeriodLabel(activeArchive.period)],
            ["Pengarsip", "Pengelola"],
            ["Rincian", "Rincian penyerahan belum tersedia dalam data."],
          ]}
        />
        <div className="page-actions">
          <button
            type="button"
            className="primary"
            onClick={() => setActiveArchive(null)}
          >
            Kembali
          </button>
          <button
            type="button"
            className="primary"
            onClick={() =>
              onOpenPeriodModal((result) => setActiveArchive(result))
            }
          >
            Pilih periode lain
          </button>
        </div>
      </>
    );
  }

  if (activeArchive) {
    const rows = activeArchive.rows || [];
    if (!rows.length) {
      return (
        <>
          <h1>Arsip {formatPeriodLabel(activeArchive.period)}</h1>
          <p className="page-sub">
            {activeArchive.region || "Semua wilayah"} /{" "}
            {activeArchive.id ? code("ARS", activeArchive.id) : activeArchive.period}
          </p>
          <KeyValueList
            title="Informasi arsip"
            items={[
              ["Periode", formatPeriodLabel(activeArchive.period)],
              ["Pengarsip", "Pengelola"],
              ["Rincian", "Rincian penyerahan belum tersedia dalam data."],
            ]}
          />
          <div className="page-actions">
            <button
              type="button"
              className="primary"
              onClick={() => setActiveArchive(null)}
            >
              Kembali ke arsip
            </button>
          </div>
        </>
      );
    }

    const byRecipient = new Map();
    for (const r of rows) {
      if (!byRecipient.has(r.name)) {
        byRecipient.set(r.name, {
          name: r.name,
          rice: 0,
          water: 0,
          deliveryId: r.id,
          state: r.state,
        });
      }
      const entry = byRecipient.get(r.name);
      if (/beras/i.test(r.item)) entry.rice += r.quantity;
      else entry.water += r.quantity;
    }
    const summaryRows = [...byRecipient.values()];
    const totalRice = summaryRows.reduce((s, x) => s + x.rice, 0);
    const totalWater = summaryRows.reduce((s, x) => s + x.water, 0);

    return (
      <>
        <h1>Arsip {formatPeriodLabel(activeArchive.period)}</h1>
        <p className="page-sub">
          {activeArchive.region || "Semua wilayah"} /{" "}
          {formatPeriodLabel(activeArchive.period)}
        </p>
        <div className="metrics">
          <div className="metric-card">
            <span className="metric-top">
              <span>Penerima selesai</span>
            </span>
            <strong>{summaryRows.length} orang</strong>
          </div>
          <div className="metric-card">
            <span className="metric-top">
              <span>Beras diserahkan</span>
            </span>
            <strong>{totalRice} kg</strong>
          </div>
          <div className="metric-card">
            <span className="metric-top">
              <span>Air diserahkan</span>
            </span>
            <strong>{totalWater} dus</strong>
          </div>
        </div>
        <Card title="Rincian penyerahan">
          <Table
            heads={["Nama penerima", "Beras", "Air minum"]}
            showArrow
            rows={summaryRows.map((r) => [
              r.deliveryId + "-" + r.name,
              r.name,
              `${r.rice} kg`,
              `${r.water} dus`,
            ])}
            onRow={(key) => {
              const found = summaryRows.find(
                (r) => r.deliveryId + "-" + r.name === key,
              );
              if (found) onOpenRecipientDetail(found);
            }}
          />
        </Card>
        <div className="page-actions">
          <button
            type="button"
            className="primary"
            onClick={() => setActiveArchive(null)}
          >
            Kembali ke arsip
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <h1>Arsip laporan</h1>
      <p className="page-sub">
        Rekap penyerahan berdasarkan wilayah dan periode.
      </p>
      <div className="page-actions" style={{ marginTop: 0, marginBottom: 18 }}>
        <button
          type="button"
          className="primary"
          onClick={() =>
            onOpenPeriodModal((result) => setActiveArchive(result))
          }
        >
          Pilih periode laporan
        </button>
      </div>
      <Card title="Arsip tersimpan">
        <Table
          heads={["Periode", "Wilayah", "Status"]}
          showArrow
          rows={state.report_archives
            .slice()
            .reverse()
            .map((r) => [
              r.id,
              formatPeriodLabel(r.period),
              r.region || "Semua wilayah",
              <Badge s="Diarsipkan" />,
            ])}
          onRow={(id) => {
            const arc = state.report_archives.find((r) => r.id === id);
            if (!arc) return;
            setActiveArchive({
              id: arc.id,
              period: arc.period,
              region: arc.region,
              rows: JSON.parse(arc.snapshot || "[]"),
            });
          }}
          empty="Belum ada arsip laporan."
        />
      </Card>
    </>
  );
}
