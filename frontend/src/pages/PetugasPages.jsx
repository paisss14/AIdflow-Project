import React, { useState } from "react";
import { code } from "../api";
import { ActionButton, Badge, Card, Table } from "../components/Ui";

export function DataMasyarakatPage({
  state,
  onAdd,
  onEdit,
  onProfile,
  onStartAssess,
  onDeletePerson,
}) {
  const [regionFilter, setRegionFilter] = useState("");
  const [search, setSearch] = useState("");
  const regions = [...new Set(state.recipients.map((p) => p.region))];

  const filtered = state.recipients.filter(
    (p) =>
      (!regionFilter || p.region === regionFilter) &&
      p.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <Card
      title="Daftar penerima"
      subtitle={`Menampilkan ${filtered.length} dari ${state.recipients.length} penerima. Klik baris untuk membuka aksi.`}
    >
      <div className="toolbar">
        <input
          placeholder="Cari nama penerima..."
          aria-label="Cari nama penerima"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Semua wilayah"
          value={regionFilter}
          onChange={(e) => setRegionFilter(e.target.value)}
        >
          <option value="">Semua wilayah</option>
          {regions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        {(search || regionFilter) && (
          <ActionButton
            label="Reset"
            onClick={() => {
              setSearch("");
              setRegionFilter("");
            }}
          />
        )}
        <button type="button" className="primary" onClick={onAdd}>
          + Tambah masyarakat
        </button>
      </div>
      <Table
        heads={["ID", "Nama penerima", "Wilayah", "Anggota", "Sinkron"]}
        rows={filtered.map((p) => [
          p.id,
          code("M", p.id),
          p.name,
          p.region,
          p.members,
          <Badge s={p.synced ? "Tersinkron" : "Antrean"} />,
        ])}
        renderExpanded={(id) => {
          const p = state.recipients.find((x) => x.id === id);
          if (!p) return null;
          return (
            <>
              <span className="expanded-hint">
                {p.condition || "Tidak ada catatan kondisi"}
              </span>
              <div className="row-actions">
                <ActionButton label="Detail" onClick={() => onProfile(p.id)} />
                <ActionButton label="Ubah identitas" onClick={() => onEdit(p)} />
                <ActionButton
                  label="+ Isi asesmen"
                  primary
                  onClick={() => onStartAssess(p.id)}
                />
                <ActionButton label="Hapus" onClick={() => onDeletePerson(p)} />
              </div>
            </>
          );
        }}
      />
    </Card>
  );
}

export function AsesmenPage({
  state,
  helpers,
  onStartAssess,
  onEditDraft,
  onDeleteDraft,
  onViewAssessment,
  onProfile,
}) {
  const { person } = helpers;
  const [search, setSearch] = useState("");
  const filteredPeople = state.recipients.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <>
      <Card
        title="Pilih penerima untuk asesmen baru"
        subtitle="Klik salah satu baris penerima untuk mulai mengisi asesmen."
      >
        <div className="toolbar">
          <input
            placeholder="Cari nama penerima..."
            aria-label="Cari penerima asesmen"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Table
          heads={["ID", "Penerima", "Wilayah"]}
          rows={filteredPeople.map((p) => [
            p.id,
            code("M", p.id),
            p.name,
            p.region,
          ])}
          renderExpanded={(id) => {
            const p = state.recipients.find((x) => x.id === id);
            if (!p) return null;
            return (
              <>
                <span className="expanded-hint">
                  {p.members} anggota keluarga · {p.condition || "—"}
                </span>
                <div className="row-actions">
                  <ActionButton label="Profil" onClick={() => onProfile(p.id)} />
                  <ActionButton
                    label="Isi asesmen"
                    primary
                    onClick={() => onStartAssess(p.id)}
                  />
                </div>
              </>
            );
          }}
        />
      </Card>

      <Card
        title="Asesmen tersimpan"
        subtitle="Klik baris asesmen untuk melihat detail atau mengubah draf."
      >
        <Table
          heads={["Penerima", "Skor (K/D/Kb)", "Kebutuhan", "Status"]}
          rows={state.assessments
            .slice()
            .reverse()
            .map((a) => [
              a.id,
              person(a.person),
              `${a.risk} / ${a.impact} / ${a.need}`,
              `${a.rice} kg beras · ${a.water} dus air`,
              <Badge s={a.state} />,
            ])}
          renderExpanded={(id) => {
            const a = state.assessments.find((x) => x.id === id);
            if (!a) return null;
            return (
              <>
                <span className="expanded-hint">
                  Kerentanan {a.risk} · Dampak {a.impact} · Kebutuhan {a.need}
                </span>
                <div className="row-actions">
                  <ActionButton
                    label="Detail"
                    onClick={() => onViewAssessment(a.id)}
                  />
                  {a.state === "Draf" && (
                    <>
                      <ActionButton
                        label="Ubah draf"
                        primary
                        onClick={() => onEditDraft(a)}
                      />
                      <ActionButton
                        label="Hapus draf"
                        onClick={() => onDeleteDraft(a.id)}
                      />
                    </>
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

export function SinkronisasiPage({ state, helpers, pendingCount, onSync, busy }) {
  const { person } = helpers;
  const grouped = new Map();

  for (const p of state.recipients) {
    if (!p.synced) {
      grouped.set(p.id, {
        id: p.id,
        name: p.name,
        region: p.region,
        items: ["Identitas keluarga"],
      });
    }
  }
  for (const a of state.assessments) {
    if (a.state === "Antrean") {
      if (!grouped.has(a.person)) {
        const pObj = state.recipients.find((x) => x.id === a.person);
        grouped.set(a.person, {
          id: a.person,
          name: person(a.person),
          region: pObj?.region || "—",
          items: [],
        });
      }
      grouped
        .get(a.person)
        .items.push(`Asesmen (${a.rice} kg beras, ${a.water} dus air)`);
    }
  }

  const perPersonList = [...grouped.values()];

  return (
    <Card
      title="Antrean pengiriman ke pusat"
      subtitle={
        pendingCount
          ? `${perPersonList.length} penerima (${pendingCount} perubahan) menunggu sinkronisasi. Klik baris untuk sinkronisasi per orang.`
          : "Tidak ada data yang menunggu sinkronisasi."
      }
      action={
        !!pendingCount && (
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => onSync()}
          >
            Sinkronkan semua ({pendingCount})
          </button>
        )
      }
    >
      <Table
        heads={["ID", "Penerima", "Wilayah", "Perubahan tertunda", "Status"]}
        rows={perPersonList.map((entry) => [
          entry.id,
          code("M", entry.id),
          entry.name,
          entry.region,
          entry.items.join(" · "),
          <Badge s="Antrean" />,
        ])}
        renderExpanded={(personId) => {
          const entry = grouped.get(personId);
          if (!entry) return null;
          return (
            <>
              <span className="expanded-hint">
                {entry.items.length} perubahan siap dikirim untuk {entry.name}
              </span>
              <div className="row-actions">
                <ActionButton
                  label={`Sinkronkan ${entry.name}`}
                  primary
                  disabled={busy}
                  onClick={() => onSync(entry.id)}
                />
              </div>
            </>
          );
        }}
        empty="Semua perubahan sudah tersinkron."
      />
    </Card>
  );
}

export function RevisiAlokasiPage({ allocations, helpers, onReview, onRevise }) {
  const { person, desc, lines } = helpers;
  return (
    <Card
      title="Permintaan revisi dari Pengelola"
      subtitle="Klik baris alokasi untuk membaca detail atau mengirim usulan revisi."
    >
      <Table
        heads={["Alokasi", "Penerima", "Usulan saat ini", "Catatan Pengelola"]}
        rows={allocations.map((a) => [
          a.id,
          code("AL", a.id),
          person(a.person),
          desc(lines(a), "quantity"),
          a.note || "—",
        ])}
        renderExpanded={(id) => {
          const a = allocations.find((x) => x.id === id);
          if (!a) return null;
          return (
            <>
              <span className="expanded-hint">
                Catatan: {a.note || "—"}
              </span>
              <div className="row-actions">
                <ActionButton label="Detail" onClick={() => onReview(a.id)} />
                <ActionButton
                  label="Kirim revisi"
                  primary
                  onClick={() => onRevise(a)}
                />
              </div>
            </>
          );
        }}
        empty="Tidak ada alokasi yang perlu direvisi."
      />
    </Card>
  );
}

export function PenyerahanPage({ allocations, helpers, onReview, onDeliver }) {
  const { person, remainingDesc } = helpers;
  return (
    <Card
      title="Alokasi siap diserahkan"
      subtitle="Klik baris alokasi untuk mencatat realisasi penyerahan atau melihat detail."
    >
      <Table
        heads={["Alokasi", "Penerima", "Sisa diserahkan", "Status"]}
        rows={allocations.map((a) => [
          a.id,
          code("AL", a.id),
          person(a.person),
          remainingDesc(a),
          <Badge s={a.state} />,
        ])}
        renderExpanded={(id) => {
          const a = allocations.find((x) => x.id === id);
          if (!a) return null;
          return (
            <>
              <span className="expanded-hint">
                Sisa: {remainingDesc(a)}
              </span>
              <div className="row-actions">
                <ActionButton label="Detail" onClick={() => onReview(a.id)} />
                <ActionButton
                  label="Catat penyerahan"
                  primary
                  onClick={() => onDeliver(a)}
                />
              </div>
            </>
          );
        }}
        empty="Belum ada alokasi yang siap diserahkan."
      />
    </Card>
  );
}
