import React, { useEffect, useState } from "react";
import { code } from "../api";
import { Badge, Card, KeyValueList, Table } from "../components/Ui";

export function DataMasyarakatPage({
  state,
  onOpenAddPerson,
  onOpenEditPerson,
  onDeletePerson,
}) {
  const [regionFilter, setRegionFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const regions = [...new Set(state.recipients.map((p) => p.region))];

  const assessByPerson = new Set(state.assessments.map((a) => a.person));
  const filtered = state.recipients.filter(
    (p) => !regionFilter || p.region === regionFilter,
  );

  const selectedPerson = state.recipients.find((p) => p.id === selectedId);

  if (selectedPerson) {
    const hasAssess = assessByPerson.has(selectedPerson.id);
    return (
      <>
        <h1>{selectedPerson.name}</h1>
        <p className="page-sub">
          {code("M", selectedPerson.id)} · {selectedPerson.region}
        </p>
        <KeyValueList
          title="Identitas keluarga"
          items={[
            ["Nama penerima", selectedPerson.name],
            ["Wilayah", selectedPerson.region],
            ["Anggota keluarga", `${selectedPerson.members} orang`],
            ["Kondisi", selectedPerson.condition || "Isi kondisi masyarakat"],
          ]}
          note={`Status asesmen · ${hasAssess ? "Tersedia" : "Belum diisi"} · ${
            selectedPerson.synced
              ? "Identitas sudah tersinkron."
              : "Identitas menunggu sinkronisasi."
          }`}
        />
        <div className="page-actions">
          <button
            type="button"
            className="primary"
            onClick={() => setSelectedId(null)}
          >
            Kembali
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => onOpenEditPerson(selectedPerson)}
          >
            Ubah identitas
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={() => setSelectedId(null)}
          >
            Daftar masyarakat
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={() => onDeletePerson(selectedPerson, () => setSelectedId(null))}
          >
            Hapus data
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <h1>Data masyarakat</h1>
      <p className="page-sub">
        Pilih nama penerima untuk melihat identitas dan kebutuhan.
      </p>
      <div className="toolbar">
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
        <button
          type="button"
          className="primary"
          onClick={() => onOpenAddPerson(regions[0] || "Sukamaju")}
        >
          + Tambah masyarakat
        </button>
      </div>
      <Card title="Daftar penerima">
        <Table
          heads={["Nama penerima", "Wilayah", "Asesmen"]}
          showArrow
          rows={filtered.map((p) => [
            p.id,
            p.name,
            p.region,
            <Badge s={assessByPerson.has(p.id) ? "Tersedia" : "Belum diisi"} />,
          ])}
          onRow={(id) => setSelectedId(id)}
        />
      </Card>
    </>
  );
}

export function AsesmenPage({
  state,
  initialDetail,
  onClearDetail,
  onOpenAssessForm,
  onBackHome,
}) {
  const [selectedPersonId, setSelectedPersonId] = useState(
    initialDetail?.personId || null,
  );

  useEffect(() => {
    if (initialDetail?.personId) {
      setSelectedPersonId(initialDetail.personId);
    }
  }, [initialDetail]);

  const getLatestAssessment = (personId) => {
    const list = state.assessments.filter((a) => a.person === personId);
    return list.length ? list[list.length - 1] : null;
  };

  const getStatusLabel = (a) => {
    if (!a) return "Belum diisi";
    if (a.state === "Antrean") return "Menunggu sinkronisasi";
    if (a.state === "Draf") return "Draf";
    return "Tersedia";
  };

  const selectedPerson = state.recipients.find((p) => p.id === selectedPersonId);

  if (selectedPerson) {
    const latest = getLatestAssessment(selectedPerson.id);
    const statusLabel = getStatusLabel(latest);
    const isUnfixed = statusLabel === "Draf" || statusLabel === "Belum diisi";

    return (
      <>
        <h1>Asesmen kebutuhan</h1>
        <p className="page-sub">
          Pencatatan kebutuhan berdasarkan kunjungan lapangan
        </p>
        {isUnfixed && (
          <div style={{ marginBottom: 14, display: "flex", alignItems: "center", gap: 10 }}>
            <Badge s={statusLabel} />
            <span className="hint" style={{ margin: 0 }}>
              {statusLabel === "Draf"
                ? "Data masih berupa draf dan belum final. Klik Simpan asesmen untuk mengubah atau mengirim ke antrean."
                : "Data asesmen belum diisi. Klik Simpan asesmen untuk melengkapi."}
            </span>
          </div>
        )}
        <KeyValueList
          title={`Asesmen ${selectedPerson.name}`}
          items={[
            ["Penerima", `${code("M", selectedPerson.id)} · ${selectedPerson.name}`],
            [
              "Kerentanan",
              latest
                ? `Kerentanan ${latest.risk} · Dampak ${latest.impact} · Kebutuhan ${latest.need}`
                : "Belum dinilai",
            ],
            ["Kondisi", selectedPerson.condition || "—"],
            [
              "Kebutuhan",
              latest
                ? `Beras ${latest.rice} kg · Air ${latest.water} dus`
                : "Belum diisi",
            ],
          ]}
          note={`Kunjungan lapangan · ${selectedPerson.region}${
            latest ? ` · Status: ${statusLabel}` : ""
          }`}
        />
        <div className="page-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              setSelectedPersonId(null);
              if (initialDetail?.personId && onBackHome) {
                onClearDetail?.();
                onBackHome();
              } else {
                onClearDetail?.();
              }
            }}
          >
            Kembali
          </button>
          <button
            type="button"
            className="primary"
            onClick={() =>
              onOpenAssessForm(
                latest && latest.state === "Draf" ? latest : null,
                selectedPerson.id,
              )
            }
          >
            Simpan asesmen
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <h1>Asesmen kebutuhan</h1>
      <p className="page-sub">Pilih penerima untuk membuka rincian.</p>
      <Card>
        <Table
          heads={["Penerima", "ID", "Wilayah", "Status asesmen"]}
          showArrow
          rows={state.recipients.map((p) => {
            const latest = getLatestAssessment(p.id);
            return [
              p.id,
              p.name,
              code("M", p.id),
              p.region,
              getStatusLabel(latest),
            ];
          })}
          onRow={(id) => setSelectedPersonId(id)}
        />
      </Card>
    </>
  );
}

export function SinkronisasiPage({ state, helpers, pendingCount, onSync, busy }) {
  const { person } = helpers;
  const [lastSync, setLastSync] = useState(() =>
    localStorage.getItem("aidflow_last_sync") || "09.15",
  );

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
      grouped.get(a.person).items.push("Hasil asesmen");
    }
  }

  const perPersonList = [...grouped.values()];
  const syncedTotal =
    state.recipients.filter((p) => p.synced).length +
    state.assessments.filter((a) => a.state === "Tersinkron").length;

  const handleSync = async (personId) => {
    const ok = await onSync(personId);
    if (ok) {
      const now = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      });
      localStorage.setItem("aidflow_last_sync", now);
      setLastSync(now);
    }
  };

  return (
    <>
      <h1>Sinkronisasi data</h1>
      <p className="page-sub">Periksa perubahan lokal sebelum mengirim.</p>
      <div className="metrics">
        <div className="metric-card">
          <span className="metric-top">
            <span>Sudah tersinkron</span>
          </span>
          <strong>{syncedTotal}</strong>
        </div>
        <div className="metric-card">
          <span className="metric-top">
            <span>Antrean</span>
          </span>
          <strong>{pendingCount} perubahan</strong>
        </div>
        <div className="metric-card">
          <span className="metric-top">
            <span>Terakhir sinkron</span>
          </span>
          <strong>{lastSync}</strong>
        </div>
      </div>
      <Card title="Antrean pengiriman">
        <Table
          heads={["Penerima", "Jenis perubahan", "Status"]}
          showArrow
          rows={perPersonList.map((entry) => [
            entry.id,
            entry.name,
            entry.items.join(" · "),
            <Badge s="Menunggu" />,
          ])}
          onRow={(personId) => handleSync(personId)}
          empty="Semua perubahan sudah tersinkron."
        />
      </Card>
      <div className="page-actions">
        <button
          type="button"
          className="primary"
          disabled={busy || !pendingCount}
          onClick={() => handleSync()}
        >
          {busy ? "Menyinkronkan…" : "Sinkronkan sekarang"}
        </button>
      </div>
    </>
  );
}

export function RevisiAlokasiPage({ allocations, helpers, onRevise }) {
  const { person } = helpers;
  return (
    <>
      <h1>Revisi alokasi</h1>
      <p className="page-sub">
        Permintaan pengelola yang perlu ditindaklanjuti petugas.
      </p>
      <Card title="Permintaan revisi">
        <Table
          heads={["Alokasi", "Penerima", "Status"]}
          showArrow
          rows={allocations.map((a) => [
            a.id,
            code("AL", a.id),
            person(a.person),
            <Badge s={a.state} />,
          ])}
          onRow={(id) => {
            const a = allocations.find((x) => x.id === id);
            if (a) onRevise(a);
          }}
          empty="Tidak ada alokasi yang perlu direvisi."
        />
      </Card>
    </>
  );
}

export function PenyerahanPage({
  allocations,
  helpers,
  initialDetail,
  onClearDetail,
  onBackHome,
  onOpenCompleteModal,
  onOpenPartialModal,
  onOpenFailModal,
}) {
  const { person, personObj, remainingDesc } = helpers;
  const [selectedAllocId, setSelectedAllocId] = useState(
    initialDetail?.allocId || null,
  );

  useEffect(() => {
    if (initialDetail?.allocId) {
      setSelectedAllocId(initialDetail.allocId);
    }
  }, [initialDetail]);

  const selectedAlloc = allocations.find((a) => a.id === selectedAllocId);

  if (selectedAlloc) {
    const todayLabel = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const timeLabel = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

    return (
      <>
        <h1>Catat penyerahan</h1>
        <p className="page-sub">
          Petugas mencatat bantuan yang benar-benar diterima.
        </p>
        <KeyValueList
          title={`Penyerahan ${code("AL", selectedAlloc.id)}`}
          items={[
            ["Penerima", person(selectedAlloc.person)],
            ["Alokasi disetujui", remainingDesc(selectedAlloc)],
            ["Waktu", `${todayLabel} · ${timeLabel}`],
            ["Bukti contoh", "Dokumen serah terima"],
          ]}
          note="Hasil penyerahan · Pilih hasil sesuai kondisi lapangan."
        />
        <div className="page-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              setSelectedAllocId(null);
              if (initialDetail?.allocId && onBackHome) {
                onClearDetail?.();
                onBackHome();
              } else {
                onClearDetail?.();
              }
            }}
          >
            Kembali
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={() => onOpenPartialModal(selectedAlloc)}
          >
            Sebagian
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={() => onOpenFailModal(selectedAlloc)}
          >
            Gagal diserahkan
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => onOpenCompleteModal(selectedAlloc)}
          >
            Diserahkan lengkap
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <h1>Penyerahan bantuan</h1>
      <p className="page-sub">Pilih alokasi untuk mencatat hasil penyerahan.</p>
      <Card>
        <Table
          heads={["Nomor alokasi", "Penerima", "Wilayah", "Status alokasi"]}
          showArrow
          rows={allocations.map((a) => [
            a.id,
            code("AL", a.id),
            person(a.person),
            personObj(a.person)?.region || "—",
            a.state,
          ])}
          onRow={(id) => setSelectedAllocId(id)}
          empty="Belum ada alokasi yang siap diserahkan."
        />
      </Card>
    </>
  );
}
