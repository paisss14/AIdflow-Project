import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import { api, code, count, createHelpers, field } from "./api";
import { Login } from "./components/Login";
import { ActionButton, Badge, DetailGrid, Form, Table } from "./components/Ui";
import { BerandaPage, RiwayatPage } from "./pages/SharedPages";
import {
  AsesmenPage,
  DataMasyarakatPage,
  PenyerahanPage,
  RevisiAlokasiPage,
  SinkronisasiPage,
} from "./pages/PetugasPages";
import {
  DistribusiPage,
  LaporanArsipPage,
  PrioritasAlokasiPage,
  StokBantuanPage,
} from "./pages/PengelolaPages";

const ROUTE_MAP = {
  beranda: "Beranda",
  masyarakat: "Data masyarakat",
  asesmen: "Asesmen",
  sinkronisasi: "Sinkronisasi",
  revisi: "Revisi alokasi",
  penyerahan: "Penyerahan",
  prioritas: "Prioritas & alokasi",
  stok: "Stok bantuan",
  distribusi: "Distribusi",
  riwayat: "Riwayat",
  laporan: "Laporan & arsip",
};

const PAGE_TO_HASH = Object.fromEntries(
  Object.entries(ROUTE_MAP).map(([hash, label]) => [label, hash]),
);

function readHashPage(nav) {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const page = ROUTE_MAP[hash];
  return page && nav.includes(page) ? page : "Beranda";
}

function App() {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState("Beranda");
  const [pageFilter, setPageFilter] = useState("");
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submissionRef = useRef({});

  const refresh = async () => {
    const next = await api("state");
    setState(next);
    return next;
  };

  useEffect(() => {
    refresh()
      .then((next) => {
        const staffRole = next.user.role === "Petugas";
        const navList = staffRole
          ? ["Beranda", "Data masyarakat", "Asesmen", "Sinkronisasi", "Revisi alokasi", "Penyerahan", "Riwayat"]
          : ["Beranda", "Prioritas & alokasi", "Stok bantuan", "Distribusi", "Riwayat", "Laporan & arsip"];
        setPage(readHashPage(navList));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onEsc = (e) => {
      if (e.key === "Escape" && !busy) setModal(null);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [busy]);

  useEffect(() => {
    if (!state) return;
    const staffRole = state.user.role === "Petugas";
    const navList = staffRole
      ? ["Beranda", "Data masyarakat", "Asesmen", "Sinkronisasi", "Revisi alokasi", "Penyerahan", "Riwayat"]
      : ["Beranda", "Prioritas & alokasi", "Stok bantuan", "Distribusi", "Riwayat", "Laporan & arsip"];
    const onHashChange = () => setPage(readHashPage(navList));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [state]);

  if (loading) return <p className="loading-text">Memuat AidFlow…</p>;
  if (!state) {
    return (
      <Login
        done={async () => {
          await refresh();
          window.location.hash = "#/beranda";
          setPage("Beranda");
          setNotice("");
          setError("");
        }}
      />
    );
  }

  const staff = state.user.role === "Petugas";
  const helpers = createHelpers(state);
  const { person, item, lines, desc, remaining } = helpers;

  const nav = staff
    ? [
        "Beranda",
        "Data masyarakat",
        "Asesmen",
        "Sinkronisasi",
        "Revisi alokasi",
        "Penyerahan",
        "Riwayat",
      ]
    : [
        "Beranda",
        "Prioritas & alokasi",
        "Stok bantuan",
        "Distribusi",
        "Riwayat",
        "Laporan & arsip",
      ];

  const go = (targetPage, initialFilter = "") => {
    refresh().catch((e) => setError(e.message));
    const hash = PAGE_TO_HASH[targetPage] || "beranda";
    window.location.hash = "#/" + hash;
    setPage(targetPage);
    setPageFilter(initialFilter);
    setModal(null);
    setError("");
    setNotice("");
  };

  const openModal = (title, content) => {
    setError("");
    setModal({ title, content });
  };

  const runAction = async (action, data, successMessage = "Perubahan tersimpan.") => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const signature = JSON.stringify([state.user.login, action, data]);
      if (submissionRef.current.signature !== signature) {
        submissionRef.current = { signature, key: crypto.randomUUID() };
      }
      await api("action/" + action, {
        ...data,
        _request: submissionRef.current.key,
      });
      await refresh();
      setModal(null);
      submissionRef.current = {};
      setNotice(successMessage);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const openFormModal = (title, fields, action, data = {}, label = "Simpan", hint = "") =>
    openModal(
      title,
      <Form
        fields={fields}
        label={label}
        hint={hint}
        busy={busy}
        submit={(v) => runAction(action, { ...data, ...v })}
      />,
    );

  const openConfirmModal = (title, message, action, data) =>
    openModal(
      title,
      <>
        <p>{message}</p>
        <div className="actions">
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => runAction(action, data)}
          >
            {title}
          </button>
          <button type="button" disabled={busy} onClick={() => setModal(null)}>
            Batal
          </button>
        </div>
      </>,
    );

  const openEditablePerson = (p) =>
    openFormModal(
      p ? "Ubah identitas" : "Tambah masyarakat",
      [
        field("name", "Nama lengkap", "text", p?.name || ""),
        field("region", "Wilayah", "text", p?.region || "Sukamaju"),
        field("members", "Jumlah anggota keluarga", "number", p?.members || 1, {
          min: 1,
          max: 999,
        }),
        field("condition", "Kondisi terdampak", "text", p?.condition || "", {
          optional: true,
        }),
      ],
      "person-save",
      p ? { id: p.id } : {},
    );

  function openProfileModal(id) {
    const p = state.recipients.find((x) => x.id === id);
    if (!p) return;
    const personAssessments = state.assessments.filter((x) => x.person === id);
    openModal(
      p.name,
      <>
        <DetailGrid
          items={[
            ["ID Penerima", code("M", id)],
            ["Wilayah", p.region],
            ["Anggota keluarga", `${p.members} orang`],
            ["Status sinkron", <Badge s={p.synced ? "Tersinkron" : "Antrean"} />],
            ["Kondisi", p.condition || "—"],
          ]}
        />
        <h3>Riwayat asesmen ({personAssessments.length})</h3>
        {personAssessments.length ? (
          personAssessments.map((x) => (
            <p key={x.id}>
              {x.rice} kg beras · {x.water} dus air · <Badge s={x.state} />
            </p>
          ))
        ) : (
          <p className="hint">Belum ada asesmen untuk penerima ini.</p>
        )}
        <div className="actions">
          <button
            type="button"
            className="primary"
            onClick={() => openEditablePerson(p)}
          >
            Ubah identitas
          </button>
          <button
            type="button"
            onClick={() => openAssessmentForm(null, id)}
          >
            + Isi asesmen
          </button>
          <button
            type="button"
            onClick={() =>
              openConfirmModal(
                "Hapus data penerima",
                `Hapus ${p.name} dari daftar penerima? Data terkait akan diperiksa.`,
                "person-delete",
                { id },
              )
            }
          >
            Hapus data penerima
          </button>
        </div>
      </>,
    );
  }

  function openAssessmentForm(a, personId) {
    openModal(
      a ? "Ubah draf asesmen" : "Isi asesmen · " + person(personId),
      <Form
        hint="Skor prioritas dihitung otomatis: 50% Kerentanan + 30% Dampak + 20% Kebutuhan."
        fields={[
          count("risk", "Kerentanan (0–100)", a?.risk ?? 50, 100),
          count("impact", "Dampak (0–100)", a?.impact ?? 50, 100),
          count("need", "Kebutuhan (0–100)", a?.need ?? 50, 100),
          count("rice", "Kebutuhan beras (kg)", a?.rice ?? 0),
          count("water", "Kebutuhan air minum (dus)", a?.water ?? 0),
          field("save", "Simpan sebagai", "text", a?.state || "Antrean", {
            options: [
              ["Antrean", "Siap disinkronkan"],
              ["Draf", "Draf (masih bisa diubah)"],
            ],
          }),
        ]}
        busy={busy}
        submit={(v) => {
          if (Number(v.rice || 0) + Number(v.water || 0) <= 0) {
            setError("Isi minimal satu jenis bantuan (beras atau air minum > 0).");
            return;
          }
          runAction("assess-save", {
            ...v,
            person: personId,
            id: a?.id,
            draft: v.save === "Draf",
          });
        }}
      />,
    );
  }

  function openAssessmentDetail(id) {
    const a = state.assessments.find((x) => x.id === id);
    if (!a) return;
    openModal(
      "Hasil asesmen · " + person(a.person),
      <>
        <DetailGrid
          items={[
            ["Status", <Badge s={a.state} />],
            ["Kerentanan", `${a.risk} / 100`],
            ["Dampak", `${a.impact} / 100`],
            ["Kebutuhan", `${a.need} / 100`],
            ["Usulan beras", `${a.rice} kg`],
            ["Usulan air minum", `${a.water} dus`],
          ]}
        />
        {a.state === "Draf" && (
          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={() => openAssessmentForm(a, a.person)}
            >
              Ubah draf
            </button>
            <button
              type="button"
              onClick={() =>
                openConfirmModal(
                  "Hapus draf",
                  "Hapus draf asesmen ini secara permanen?",
                  "assess-delete",
                  { id },
                )
              }
            >
              Hapus draf
            </button>
          </div>
        )}
      </>,
    );
  }

  const pendingCount =
    state.recipients.filter((x) => !x.synced).length +
    state.assessments.filter((x) => x.state === "Antrean").length;
  const lowStock = state.stock.filter((x) => x.physical - x.reserved <= x.minimum);
  const readyAllocations = state.allocations.filter((a) =>
    ["Siap dikirim", "Sebagian", "Dijadwalkan ulang"].includes(a.state),
  );
  const revisionAllocations = state.allocations.filter(
    (a) => a.state === "Perlu revisi",
  );

  const openReviseForm = (a) => {
    const ls = lines(a);
    openFormModal(
      "Revisi alokasi · " + person(a.person),
      [
        count("rice", "Beras (kg)", ls.find((l) => l.item === 1)?.quantity || 0),
        count("water", "Air minum (dus)", ls.find((l) => l.item === 2)?.quantity || 0),
        field("reply", "Alasan perubahan"),
      ],
      "revise",
      { id: a.id },
      "Kirim revisi",
      a.note ? `Catatan Pengelola: "${a.note}"` : "",
    );
  };

  const openDeliverForm = (a) => {
    const remRice = remaining(a, 1);
    const remWater = remaining(a, 2);
    openModal(
      "Catat penyerahan · " + person(a.person),
      <Form
        hint="Isi jumlah yang diserahkan sekarang. Jika gagal/tidak bisa diserahkan, isi kedua jumlah dengan 0 lalu tulis alasannya."
        fields={[
          count("rice", `Beras diserahkan (maks ${remRice} kg)`, remRice, remRice),
          count("water", `Air diserahkan (maks ${remWater} dus)`, remWater, remWater),
          field(
            "day",
            "Tanggal penyerahan",
            "date",
            new Date().toLocaleDateString("sv-SE"),
          ),
          field("proof", "Referensi bukti serah terima (wajib jika jumlah > 0)", "text", "", {
            optional: true,
            placeholder: "Contoh: BAST-2026-12-01",
          }),
          field("reason", "Alasan gagal (wajib jika kedua jumlah = 0)", "text", "", {
            optional: true,
            placeholder: "Contoh: Akses jalan terputus",
          }),
        ]}
        label="Simpan penyerahan"
        busy={busy}
        submit={(v) => {
          const total = Number(v.rice || 0) + Number(v.water || 0);
          if (total > 0 && !String(v.proof || "").trim()) {
            setError("Referensi bukti serah terima wajib diisi jika ada barang yang diserahkan.");
            return;
          }
          if (total === 0 && !String(v.reason || "").trim()) {
            setError("Alasan gagal wajib diisi jika kedua jumlah bantuan adalah 0.");
            return;
          }
          runAction("deliver", { id: a.id, ...v });
        }}
      />,
    );
  };

  function openAllocationModal(id) {
    const a = state.allocations.find((x) => x.id === id);
    if (!a) return;
    const ls = lines(a);
    const followups = state.deliveries.filter((d) => d.allocation === id && d.followup);
    openModal(
      "Tinjau alokasi · " + person(a.person),
      <>
        <DetailGrid
          items={[
            ["Kode alokasi", code("AL", id)],
            ["Skor prioritas", a.score],
            ["Status", <Badge s={a.state} />],
            ["Usulan bantuan", desc(ls, "quantity")],
            ["Sudah diserahkan", desc(ls, "delivered")],
            ["Catatan Pengelola", a.note],
            ["Jawaban Petugas", a.reply],
          ]}
        />
        {followups.map((d) => (
          <p key={d.id}>
            <strong>Tindak lanjut Pengelola:</strong> {d.followup}
          </p>
        ))}
        <div className="actions">
          {!staff && ["Usulan", "Direvisi"].includes(a.state) && (
            <>
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() =>
                  runAction(
                    "approve",
                    { id },
                    "Alokasi disetujui. Stok sudah dicadangkan.",
                  )
                }
              >
                Setujui alokasi
              </button>
              <button
                type="button"
                onClick={() =>
                  openFormModal(
                    "Minta revisi · " + person(a.person),
                    [field("note", "Catatan untuk petugas")],
                    "request",
                    { id },
                    "Kirim permintaan",
                  )
                }
              >
                Minta revisi
              </button>
            </>
          )}
          {staff && a.state === "Perlu revisi" && (
            <button
              type="button"
              className="primary"
              onClick={() => openReviseForm(a)}
            >
              Kirim usulan revisi
            </button>
          )}
          {staff && readyAllocations.some((x) => x.id === id) && (
            <button
              type="button"
              className="primary"
              onClick={() => openDeliverForm(a)}
            >
              Catat penyerahan
            </button>
          )}
          {!staff &&
            ["Sebagian", "Gagal", "Dijadwalkan ulang"].includes(a.state) && (
              <button
                type="button"
                onClick={() =>
                  openConfirmModal(
                    "Batalkan sisa",
                    "Lepaskan reservasi untuk bantuan yang belum diserahkan?",
                    "cancel-rest",
                    { id },
                  )
                }
              >
                Batalkan sisa
              </button>
            )}
        </div>
      </>,
    );
  }

  function openTransactionModal(id) {
    const d = state.deliveries.find((x) => x.id === id);
    if (!d) return;
    const a = state.allocations.find((x) => x.id === d.allocation);
    openModal(
      "Rincian penyerahan · " + (a ? person(a.person) : "—"),
      <>
        <DetailGrid
          items={[
            ["Kode transaksi", code("DS", id)],
            ["Tanggal", d.day],
            ["Status", <Badge s={d.state} />],
            [
              "Jumlah barang",
              desc(
                state.delivery_items.filter((l) => l.delivery === id),
                "quantity",
              ),
            ],
            ["Bukti serah terima", d.proof],
            ["Penyebab kendala", d.reason],
            ["Tindak lanjut", d.followup],
          ]}
        />
        {!staff &&
          d.state === "Gagal" &&
          !d.followup &&
          a?.state === "Gagal" && (
            <div className="actions">
              <button
                type="button"
                className="primary"
                onClick={() =>
                  openFormModal(
                    "Jadwalkan ulang",
                    [field("followup", "Jadwal dan rencana untuk petugas")],
                    "follow",
                    { id },
                  )
                }
              >
                Tindak lanjut
              </button>
            </div>
          )}
      </>,
    );
  }

  function openReportPreview(data, period, region, archived = false) {
    const totals = state.stock
      .map(
        (x) =>
          `${x.name} ${data
            .filter((r) => r.item === x.name)
            .reduce((sum, r) => sum + r.quantity, 0)} ${x.unit}`,
      )
      .join(" · ");
    openModal(
      archived ? "Arsip laporan" : "Pratinjau laporan",
      <>
        <DetailGrid
          items={[
            ["Periode", period],
            ["Wilayah", region || "Semua wilayah"],
            ["Total tersalurkan", data.length ? totals : "—"],
          ]}
        />
        <Table
          heads={["Penerima", "Barang", "Diserahkan", "Status"]}
          rows={data.map((r, i) => [
            i,
            r.name,
            r.item,
            `${r.quantity} ${r.unit}`,
            <Badge s={r.state} />,
          ])}
          empty="Belum ada distribusi pada periode ini."
        />
        {!archived && !!data.length && (
          <div className="actions">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => runAction("archive", { period, region })}
            >
              Arsipkan laporan
            </button>
          </div>
        )}
      </>,
    );
  }

  const openReportForm = () =>
    openModal(
      "Susun laporan baru",
      <Form
        label="Lihat pratinjau"
        busy={busy}
        fields={[
          field(
            "period",
            "Periode",
            "month",
            new Date().toISOString().slice(0, 7),
          ),
          field("region", "Wilayah", "text", "", {
            options: [
              ["", "Semua wilayah"],
              ...[...new Set(state.recipients.map((p) => p.region))].map((x) => [
                x,
                x,
              ]),
            ],
          }),
        ]}
        submit={async (v) => {
          try {
            openReportPreview(
              await api("report?" + new URLSearchParams(v)),
              v.period,
              v.region,
            );
          } catch (e) {
            setError(e.message);
          }
        }}
      />,
    );

  const allocTable = (list) => (
    <Table
      heads={["Alokasi", "Penerima", "Skor", "Bantuan", "Status"]}
      rows={list
        .slice()
        .sort((a, b) => b.score - a.score)
        .map((a) => [
          a.id,
          code("AL", a.id),
          person(a.person),
          a.score,
          desc(lines(a), "quantity"),
          <Badge s={a.state} />,
        ])}
      renderExpanded={(id) => {
        const a = list.find((x) => x.id === id);
        if (!a) return null;
        return (
          <>
            <span className="expanded-hint">
              {a.note
                ? `Catatan: ${a.note}`
                : `Sudah diserahkan: ${desc(lines(a), "delivered")}`}
            </span>
            <div className="row-actions">
              <ActionButton
                label={staff ? "Detail" : "Tinjau"}
                onClick={() => openAllocationModal(a.id)}
              />
              {staff && readyAllocations.some((x) => x.id === a.id) && (
                <ActionButton
                  label="Catat penyerahan"
                  primary
                  onClick={() => openDeliverForm(a)}
                />
              )}
              {!staff && ["Usulan", "Direvisi"].includes(a.state) && (
                <>
                  <ActionButton
                    label="Setujui alokasi"
                    primary
                    onClick={() =>
                      runAction(
                        "approve",
                        { id: a.id },
                        "Alokasi disetujui. Stok sudah dicadangkan.",
                      )
                    }
                  />
                  <ActionButton
                    label="Minta revisi"
                    onClick={() =>
                      openFormModal(
                        "Minta revisi · " + person(a.person),
                        [field("note", "Catatan untuk petugas")],
                        "request",
                        { id: a.id },
                        "Kirim permintaan",
                      )
                    }
                  />
                </>
              )}
            </div>
          </>
        );
      }}
    />
  );

  const metrics = staff
    ? [
        ["Penerima terdata", state.recipients.length, "Data masyarakat"],
        ["Menunggu sinkronisasi", pendingCount, "Sinkronisasi"],
        ["Alokasi perlu revisi", revisionAllocations.length, "Revisi alokasi"],
      ]
    : [
        [
          "Alokasi perlu ditinjau",
          state.allocations.filter((a) =>
            ["Usulan", "Direvisi"].includes(a.state),
          ).length,
          "Prioritas & alokasi",
        ],
        [
          "Distribusi gagal",
          state.allocations.filter((a) => a.state === "Gagal").length,
          "Distribusi",
          "Gagal",
        ],
        ["Stok menipis", lowStock.length, "Stok bantuan"],
      ];

  const activeRegions = [...new Set(state.recipients.map((p) => p.region))];

  return (
    <div className="app">
      <aside>
        <b>AidFlow</b>
        <small>RUANG {state.user.role.toUpperCase()}</small>
        <nav>
          {nav.map((n) => (
            <button
              key={n}
              className={n === page ? "active" : ""}
              onClick={() => go(n)}
            >
              {n}
            </button>
          ))}
        </nav>
        <button
          className="logout"
          onClick={async () => {
            try {
              await api("logout", {});
              setModal(null);
              setState(null);
            } catch (e) {
              setError(e.message);
            }
          }}
        >
          Keluar
        </button>
      </aside>
      <main>
        <header>
          <div>
            AidFlow <span>/</span> {state.user.role} <span>/</span> {page}
          </div>
          <div className="header-right">
            <ActionButton
              label="Muat ulang"
              onClick={() =>
                refresh()
                  .then(() => setNotice("Data diperbarui."))
                  .catch((e) => setError(e.message))
              }
            />
            <em>{state.user.login}</em>
          </div>
        </header>
        <h1>
          {page === "Beranda"
            ? "Beranda " + state.user.role.toLowerCase()
            : page}
        </h1>
        {notice && (
          <p className="message" role="status">
            {notice}
          </p>
        )}
        {error && !modal && <p role="alert">{error}</p>}

        {page === "Beranda" && (
          <BerandaPage
            staff={staff}
            metrics={metrics}
            ready={readyAllocations}
            allocations={state.allocations}
            regions={activeRegions}
            go={go}
            allocTable={allocTable}
          />
        )}

        {page === "Data masyarakat" && (
          <DataMasyarakatPage
            state={state}
            onAdd={() => openEditablePerson(null)}
            onEdit={(p) => openEditablePerson(p)}
            onProfile={openProfileModal}
            onStartAssess={(personId) => openAssessmentForm(null, personId)}
            onDeletePerson={(p) =>
              openConfirmModal(
                "Hapus data penerima",
                `Hapus ${p.name} dari daftar penerima? Data terkait akan diperiksa.`,
                "person-delete",
                { id: p.id },
              )
            }
          />
        )}

        {page === "Asesmen" && (
          <AsesmenPage
            state={state}
            helpers={helpers}
            onStartAssess={(personId) => openAssessmentForm(null, personId)}
            onEditDraft={(a) => openAssessmentForm(a, a.person)}
            onDeleteDraft={(id) =>
              openConfirmModal(
                "Hapus draf",
                "Hapus draf asesmen ini?",
                "assess-delete",
                { id },
              )
            }
            onViewAssessment={openAssessmentDetail}
            onProfile={openProfileModal}
          />
        )}

        {page === "Sinkronisasi" && (
          <SinkronisasiPage
            state={state}
            helpers={helpers}
            pendingCount={pendingCount}
            busy={busy}
            onSync={(personId) =>
              runAction(
                "sync",
                personId ? { person: personId } : {},
                personId
                  ? `Data ${person(personId)} berhasil disinkronkan.`
                  : "Semua perubahan berhasil disinkronkan.",
              )
            }
          />
        )}

        {page === "Revisi alokasi" && (
          <RevisiAlokasiPage
            allocations={revisionAllocations}
            helpers={helpers}
            onReview={openAllocationModal}
            onRevise={openReviseForm}
          />
        )}

        {page === "Penyerahan" && (
          <PenyerahanPage
            allocations={readyAllocations}
            helpers={helpers}
            onReview={openAllocationModal}
            onDeliver={openDeliverForm}
          />
        )}

        {page === "Prioritas & alokasi" && (
          <PrioritasAlokasiPage
            state={state}
            helpers={helpers}
            busy={busy}
            onScore={(region) =>
              runAction(
                "score",
                { region },
                "Prioritas dihitung dari asesmen tersinkron.",
              )
            }
            onReview={openAllocationModal}
            onApprove={(id) =>
              runAction(
                "approve",
                { id },
                "Alokasi disetujui. Stok sudah dicadangkan.",
              )
            }
            onRequestRevision={(a) =>
              openFormModal(
                "Minta revisi · " + person(a.person),
                [field("note", "Catatan untuk petugas")],
                "request",
                { id: a.id },
                "Kirim permintaan",
              )
            }
          />
        )}

        {page === "Stok bantuan" && (
          <StokBantuanPage
            state={state}
            helpers={helpers}
            lowStock={lowStock}
            onReceiveStock={() =>
              openFormModal(
                "Catat stok masuk",
                [
                  field("item", "Barang", "text", 1, {
                    options: state.stock.map((x) => [
                      x.id,
                      `${x.name} (${x.unit})`,
                    ]),
                  }),
                  count("quantity", "Jumlah diterima", 1),
                  field("source", "Sumber / nomor surat jalan"),
                  field(
                    "day",
                    "Tanggal penerimaan",
                    "date",
                    new Date().toLocaleDateString("sv-SE"),
                  ),
                ],
                "receive",
              )
            }
            onViewItem={(id) => {
              const x = item(id);
              if (!x) return;
              openModal(
                x.name,
                <DetailGrid
                  items={[
                    ["Stok fisik", `${x.physical} ${x.unit}`],
                    ["Dicadangkan", `${x.reserved} ${x.unit}`],
                    ["Stok tersedia", `${x.physical - x.reserved} ${x.unit}`],
                    ["Ambang menipis", `${x.minimum} ${x.unit}`],
                  ]}
                />,
              );
            }}
          />
        )}

        {page === "Distribusi" && (
          <DistribusiPage
            state={state}
            helpers={helpers}
            initialFilter={pageFilter}
            onReviewAlloc={openAllocationModal}
            onCancelRest={(id) =>
              openConfirmModal(
                "Batalkan sisa",
                "Lepaskan reservasi untuk bantuan yang belum diserahkan?",
                "cancel-rest",
                { id },
              )
            }
            onOpenTransaction={openTransactionModal}
            onFollowup={(id) =>
              openFormModal(
                "Jadwalkan ulang",
                [field("followup", "Jadwal dan rencana untuk petugas")],
                "follow",
                { id },
              )
            }
          />
        )}

        {page === "Riwayat" && (
          <RiwayatPage
            state={state}
            helpers={helpers}
            onOpenTransaction={openTransactionModal}
          />
        )}

        {page === "Laporan & arsip" && (
          <LaporanArsipPage
            state={state}
            onNewReport={openReportForm}
            onOpenArchive={(arc) =>
              openReportPreview(
                JSON.parse(arc.snapshot),
                arc.period,
                arc.region,
                true,
              )
            }
          />
        )}
      </main>

      {modal && (
        <div
          className="backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setModal(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={modal.title}
            className="dialog"
          >
            <button
              className="close"
              aria-label="Tutup"
              disabled={busy}
              onClick={() => setModal(null)}
            >
              ×
            </button>
            <h2>{modal.title}</h2>
            {error && <p role="alert">{error}</p>}
            <fieldset disabled={busy}>{modal.content}</fieldset>
          </section>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
