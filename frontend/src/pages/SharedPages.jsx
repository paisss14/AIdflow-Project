import React, { useState } from "react";
import { code } from "../api";
import { ActionButton, Badge, Card, Table } from "../components/Ui";

export function BerandaPage({
  staff,
  metrics,
  ready,
  allocations,
  assessments = [],
  recipients = [],
  deliveries = [],
  stock = [],
  lowStock = [],
  helpers,
  regions,
  go,
}) {
  if (staff && helpers) {
    const { person } = helpers;
    const latestAssessByPerson = new Map();
    for (const a of assessments) {
      latestAssessByPerson.set(a.person, a);
    }
    const usedAssessIds = new Set(allocations.map((a) => a.assessment));

    const tasks = [];
    for (const a of latestAssessByPerson.values()) {
      if (!usedAssessIds.has(a.id)) {
        tasks.push({
          key: `assess-${a.id}`,
          activity: "Periksa asesmen",
          recipient: person(a.person),
          status: a.state === "Draf" ? "Draf" : "Tersimpan",
          onClick: () =>
            go("Asesmen", "", { personId: a.person, assessmentId: a.id }),
        });
      }
    }
    for (const al of ready) {
      tasks.push({
        key: `deliver-${al.id}`,
        activity: "Siapkan penyerahan",
        recipient: person(al.person),
        status: "Siap diserahkan",
        onClick: () => go("Penyerahan", "", { allocId: al.id }),
      });
    }

    if (!tasks.length && recipients.length) {
      const first = recipients[0];
      tasks.push({
        key: `assess-person-${first.id}`,
        activity: "Periksa asesmen",
        recipient: first.name,
        status: "Tersimpan",
        onClick: () => go("Asesmen", "", { personId: first.id }),
      });
    }

    return (
      <>
        <p className="sub">
          Ringkasan operasional bantuan masyarakat
          {regions.length ? ` · Wilayah aktif: ${regions.join(", ")}` : ""}
        </p>
        <div className="metrics">
          {metrics.map(([title, val, targetPage, targetFilter]) => (
            <button
              key={title}
              type="button"
              onClick={() => go(targetPage, targetFilter || "")}
            >
              <span className="metric-top">
                <span>{title}</span>
                <span className="metric-arrow" aria-hidden="true">
                  &rsaquo;
                </span>
              </span>
              <strong>{val}</strong>
            </button>
          ))}
        </div>
        <Card title="Pekerjaan hari ini">
          <Table
            heads={["Kegiatan", "Penerima", "Status"]}
            showArrow
            rows={tasks.map((t) => [
              t.key,
              t.activity,
              t.recipient,
              <Badge s={t.status} />,
            ])}
            onRow={(key) => {
              const found = tasks.find((t) => t.key === key);
              if (found) found.onClick();
            }}
            empty="Tidak ada pekerjaan tertunda hari ini."
          />
        </Card>
      </>
    );
  }

  // Pengelola Beranda
  const { person } = helpers;
  const issues = [];

  for (const s of lowStock) {
    issues.push({
      key: `stock-${s.id}`,
      title: `${s.name} tersedia ${s.physical - s.reserved} ${s.unit}`,
      detail: "Gudang utama",
      status: "Menipis",
      onClick: () =>
        go("Stok bantuan", "", { itemId: s.id, fromHome: true }),
    });
  }

  for (const al of allocations.filter((a) => a.state === "Direvisi")) {
    issues.push({
      key: `rev-${al.id}`,
      title: `${code("AL", al.id)} · ${person(al.person)}`,
      detail: "Revisi dari petugas",
      status: "Direvisi",
      onClick: () =>
        go("Prioritas dan rekomendasi", "", { allocId: al.id, fromHome: true }),
    });
  }

  for (const d of deliveries.filter(
    (x) => x.state === "Gagal" && !x.followup,
  )) {
    const al = allocations.find((a) => a.id === d.allocation);
    issues.push({
      key: `del-${d.id}`,
      title: `${code("DS", d.id)} · ${al ? person(al.person) : "—"}`,
      detail: d.reason || "Kendala distribusi",
      status: "Gagal",
      onClick: () =>
        go("Distribusi", "", { deliveryId: d.id, fromHome: true }),
    });
  }

  return (
    <>
      <p className="sub">
        Ringkasan operasional bantuan
        {regions.length ? ` di ${regions.join(", ")}` : ""}
      </p>
      <div className="metrics">
        {metrics.map(([title, val, targetPage, targetFilter, detail]) => (
          <button
            key={title}
            type="button"
            onClick={() => go(targetPage, targetFilter || "", detail || null)}
          >
            <span className="metric-top">
              <span>{title}</span>
              <span className="metric-arrow" aria-hidden="true">
                &rsaquo;
              </span>
            </span>
            <strong>{val}</strong>
          </button>
        ))}
      </div>
      <Card title="Perlu penanganan">
        <Table
          heads={["Masalah", "Rincian", "Status"]}
          showArrow
          rows={issues.map((it) => [
            it.key,
            it.title,
            it.detail,
            <Badge s={it.status} />,
          ])}
          onRow={(key) => {
            const found = issues.find((it) => it.key === key);
            if (found) found.onClick();
          }}
          empty="Semua operasional berjalan lancar."
        />
      </Card>
    </>
  );
}

export function RiwayatPage({ state, helpers, staff, onOpenTransaction }) {
  const [monthFilter, setMonthFilter] = useState("");
  const [showPicker, setShowPicker] = useState(false);
  const { person } = helpers;
  const filtered = state.deliveries.filter((d) =>
    !monthFilter ? true : d.day.startsWith(monthFilter),
  );

  if (staff) {
    return (
      <>
        <h1>Riwayat penerimaan</h1>
        <p className="page-sub">Penyerahan bantuan yang sudah tercatat.</p>
        <Card title="Transaksi selesai">
          <Table
            heads={["Penerima", "Tanggal", "Status"]}
            showArrow
            rows={filtered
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
            empty="Belum ada transaksi penyerahan pada periode ini."
          />
        </Card>
        <div className="page-actions">
          {!showPicker ? (
            <button
              type="button"
              className="primary"
              onClick={() => setShowPicker(true)}
            >
              Pilih periode
            </button>
          ) : (
            <div className="toolbar">
              <label className="inline-label">
                Periode
                <input
                  type="month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                />
              </label>
              {monthFilter && (
                <ActionButton
                  label="Tampilkan semua"
                  onClick={() => setMonthFilter("")}
                />
              )}
              <ActionButton label="Tutup" onClick={() => setShowPicker(false)} />
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <Card
      title="Riwayat penyerahan"
      subtitle={`Menampilkan ${filtered.length} dari ${state.deliveries.length} transaksi.`}
    >
      <Table
        heads={["Transaksi", "Penerima", "Tanggal", "Status"]}
        showArrow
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
        onRow={(id) => onOpenTransaction(id)}
        empty="Belum ada transaksi penyerahan pada periode ini."
      />
    </Card>
  );
}
