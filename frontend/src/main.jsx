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
  prioritas: "Prioritas dan rekomendasi",
  stok: "Stok bantuan",
  distribusi: "Distribusi",
  riwayat: "Riwayat",
  laporan: "Arsip laporan",
};

const PAGE_TO_HASH = Object.fromEntries(
  Object.entries(ROUTE_MAP).map(([hash, label]) => [label, hash]),
);

const PETUGAS_CUSTOM_HEADERS = new Set([
  "Data masyarakat",
  "Asesmen",
  "Sinkronisasi",
  "Revisi alokasi",
  "Penyerahan",
  "Riwayat",
]);

const PENGELOLA_CUSTOM_HEADERS = new Set([
  "Prioritas dan rekomendasi",
  "Stok bantuan",
  "Distribusi",
  "Arsip laporan",
]);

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
  const [pageDetail, setPageDetail] = useState(null);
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
          : ["Beranda", "Prioritas dan rekomendasi", "Stok bantuan", "Distribusi", "Arsip laporan"];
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
      : ["Beranda", "Prioritas dan rekomendasi", "Stok bantuan", "Distribusi", "Arsip laporan"];
    const onHashChange = () => {
      setPage(readHashPage(navList));
      setPageDetail(null);
    };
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
          setPageDetail(null);
          setNotice("");
          setError("");
        }}
      />
    );
  }

  const staff = state.user.role === "Petugas";
  const helpers = createHelpers(state);
  const { person, lines, desc, remaining } = helpers;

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
        "Prioritas dan rekomendasi",
        "Stok bantuan",
        "Distribusi",
        "Arsip laporan",
      ];

  const go = (targetPage, initialFilter = "", detail = null) => {
    refresh().catch((e) => setError(e.message));
    const hash = PAGE_TO_HASH[targetPage] || "beranda";
    window.location.hash = "#/" + hash;
    setPage(targetPage);
    setPageFilter(initialFilter);
    setPageDetail(detail);
    setModal(null);
    setError("");
    setNotice("");
  };

  const openModal = (title, content) => {
    setError("");
    setModal({ title, content });
  };

  const runAction = async (
    action,
    data,
    successMessage = "Perubahan tersimpan.",
    afterSuccess,
  ) => {
    if (busy) return false;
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
      afterSuccess?.();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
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

  const openConfirmModal = (title, message, action, data, afterSuccess) =>
    openModal(
      title,
      <>
        <p>{message}</p>
        <div className="actions">
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => runAction(action, data, "Perubahan tersimpan.", afterSuccess)}
          >
            {title}
          </button>
          <button type="button" disabled={busy} onClick={() => setModal(null)}>
            Batal
          </button>
        </div>
      </>,
    );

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
    openModal(
      "Revisi alokasi · " + person(a.person),
      <>
        <p className="hint" style={{ marginBottom: 4 }}>
          <strong>Catatan pengelola</strong>
        </p>
        <p style={{ marginTop: 0, marginBottom: 16 }}>
          {a.note || "Periksa kembali jumlah bantuan sesuai hasil kunjungan."}
        </p>
        <Form
          fields={[
            count("rice", "Usulan beras baru (kg)", ls.find((l) => l.item === 1)?.quantity || 0),
            count("water", "Usulan air minum baru (dus)", ls.find((l) => l.item === 2)?.quantity || 0),
            field("reply", "Alasan perubahan", "text", a.reply || "", {
              placeholder: "Contoh: Penyesuaian anggota keluarga di lapangan",
            }),
          ]}
          label="Kirim revisi"
          busy={busy}
          submit={(v) => runAction("revise", { id: a.id, ...v }, "Usulan revisi terkirim.")}
        />
      </>,
    );
  };

  const openCompleteDeliverModal = (a) => {
    const remRice = remaining(a, 1);
    const remWater = remaining(a, 2);
    const todayIso = new Date().toLocaleDateString("sv-SE");
    openModal(
      "Penyerahan lengkap",
      <>
        <p>
          {person(a.person)} menerima beras {remRice} kg dan air {remWater} dus.
        </p>
        <Form
          fields={[
            field("day", "Tanggal penyerahan", "date", todayIso),
            field("proof", "Referensi bukti serah terima", "text", "", {
              placeholder: "Contoh: BAST-2026-12-01",
            }),
          ]}
          label="Lihat riwayat"
          busy={busy}
          submit={(v) => {
            if (!String(v.proof || "").trim()) {
              setError("Referensi bukti serah terima wajib diisi.");
              return;
            }
            runAction(
              "deliver",
              { id: a.id, rice: remRice, water: remWater, ...v },
              "Penyerahan lengkap tercatat.",
              () => go("Riwayat"),
            );
          }}
        />
      </>,
    );
  };

  const openPartialDeliverModal = (a) => {
    const remRice = remaining(a, 1);
    const remWater = remaining(a, 2);
    const todayIso = new Date().toLocaleDateString("sv-SE");
    openModal(
      "Penyerahan sebagian",
      <>
        <p>
          Stok berkurang sesuai jumlah yang diserahkan untuk {person(a.person)}.
        </p>
        <Form
          fields={[
            count("rice", `Beras diserahkan (maks ${remRice} kg)`, remRice, remRice),
            count("water", `Air diserahkan (maks ${remWater} dus)`, remWater, remWater),
            field("day", "Tanggal penyerahan", "date", todayIso),
            field("proof", "Referensi bukti serah terima", "text", "", {
              placeholder: "Contoh: BAST-2026-12-01",
            }),
          ]}
          label="Simpan penyerahan"
          busy={busy}
          submit={(v) => {
            const total = Number(v.rice || 0) + Number(v.water || 0);
            if (total <= 0) {
              setError("Untuk penyerahan sebagian, isi minimal satu bantuan > 0.");
              return;
            }
            if (!String(v.proof || "").trim()) {
              setError("Referensi bukti serah terima wajib diisi.");
              return;
            }
            runAction(
              "deliver",
              { id: a.id, ...v },
              "Penyerahan sebagian tercatat.",
              () => setPageDetail(null),
            );
          }}
        />
      </>,
    );
  };

  const openFailDeliverModal = (a) => {
    const todayIso = new Date().toLocaleDateString("sv-SE");
    openModal(
      "Catat penyebab kegagalan",
      <>
        <p>Jumlah diserahkan · 0 ({person(a.person)})</p>
        <Form
          fields={[
            field("reason", "Penyebab kegagalan", "text", "", {
              placeholder: "Contoh: Penerima tidak berada di lokasi / stok tidak cukup",
            }),
            field("day", "Tanggal kunjungan", "date", todayIso),
          ]}
          label="Simpan kegagalan"
          busy={busy}
          submit={(v) => {
            if (!String(v.reason || "").trim()) {
              setError("Penyebab kegagalan wajib diisi.");
              return;
            }
            runAction(
              "deliver",
              { id: a.id, rice: 0, water: 0, day: v.day, reason: v.reason },
              "Kegagalan penyerahan tercatat.",
              () => setPageDetail(null),
            );
          }}
        />
      </>,
    );
  };

  const openApproveWithModal = async (a) => {
    const ls = lines(a);
    const ok = await runAction(
      "approve",
      { id: a.id },
      "Alokasi disetujui. Stok sudah dicadangkan.",
    );
    if (ok) {
      openModal(
        "Alokasi disetujui",
        <>
          <p>
            {person(a.person)} · {desc(ls, "quantity")}
          </p>
          <p className="hint" style={{ marginBottom: 18 }}>
            Stok dicadangkan. Stok fisik berkurang saat diserahkan.
          </p>
          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={() => go("Distribusi")}
            >
              Pantau distribusi
            </button>
          </div>
        </>,
      );
    }
  };

  const openRequestRevisionModal = (a) => {
    openModal(
      "Minta revisi · " + person(a.person),
      <Form
        fields={[
          field("note", "Catatan untuk petugas", "text", "", {
            placeholder: "Masukkan revisi distribusi kepada petugas",
          }),
        ]}
        label="Kirim permintaan"
        busy={busy}
        submit={(v) =>
          runAction("request", { id: a.id, ...v }, "Permintaan revisi dikirim.")
        }
      />,
    );
  };

  const openReviewRevisionModal = (a) => {
    const ls = lines(a);
    openModal(
      "Tinjau revisi · " + person(a.person),
      <>
        <p style={{ marginBottom: 6 }}>
          Usulan baru: <strong>{desc(ls, "quantity")}</strong>
        </p>
        <p style={{ marginTop: 0, marginBottom: 18 }}>
          Alasan: {a.reply || "—"}
        </p>
        <div className="actions">
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => openApproveWithModal(a)}
          >
            Setujui revisi
          </button>
          <button
            type="button"
            className="btn-outline"
            disabled={busy}
            onClick={() => openRequestRevisionModal(a)}
          >
            Minta revisi
          </button>
        </div>
      </>,
    );
  };

  const openFilterDistribusiModal = (current, onPick) => {
    const opts = [
      ["", "Semua"],
      ["Siap dikirim", "Siap dikirim"],
      ["Selesai", "Selesai"],
      ["Gagal", "Gagal"],
    ];
    openModal(
      "Filter distribusi",
      <div className="filter-grid">
        {opts.map(([val, lbl]) => (
          <button
            key={lbl}
            type="button"
            className={current === val ? "primary" : "btn-outline"}
            onClick={() => {
              onPick(val);
              setModal(null);
            }}
          >
            {lbl}
          </button>
        ))}
      </div>,
    );
  };

  const openAllocReadyModal = (a) => {
    const ls = lines(a);
    openModal(
      "Alokasi siap dikirim",
      <>
        <p>
          <strong>
            {code("AL", a.id)} · {person(a.person)}
          </strong>
        </p>
        <p>{desc(ls, "quantity")} telah dicadangkan.</p>
        <p className="hint">Status: {a.state}</p>
        {["Sebagian", "Dijadwalkan ulang"].includes(a.state) && (
          <div className="actions" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="btn-outline"
              onClick={() =>
                openConfirmModal(
                  "Batalkan sisa",
                  "Lepaskan reservasi untuk bantuan yang belum diserahkan?",
                  "cancel-rest",
                  { id: a.id },
                )
              }
            >
              Batalkan sisa
            </button>
          </div>
        )}
      </>,
    );
  };

  const openDeliveryDetailModal = (d) => {
    const a = state.allocations.find((x) => x.id === d.allocation);
    const items = state.delivery_items.filter((l) => l.delivery === d.id);
    openModal(
      `Rincian penerimaan · ${a ? person(a.person) : "—"}`,
      <>
        <p>
          <strong>
            {a ? code("M", a.person) : "—"} · {code("DS", d.id)}
          </strong>
        </p>
        <p>{desc(items, "quantity") || "—"}</p>
        <p className="hint">
          Status: {d.state}
          {d.proof ? ` · Bukti: ${d.proof}` : ""}
        </p>
      </>,
    );
  };

  const openSaveFollowupWithModal = async (d, followup, onDone) => {
    const al = state.allocations.find((a) => a.id === d.allocation);
    const ok = await runAction(
      "follow",
      { id: d.id, followup },
      "Tindak lanjut tersimpan.",
    );
    if (ok) {
      openModal(
        "Tindak lanjut tersimpan",
        <>
          <p>
            <strong>
              {code("DS", d.id)} · {al ? person(al.person) : "—"}
            </strong>
          </p>
          <p>{followup}</p>
          <div className="actions" style={{ marginTop: 18 }}>
            <button
              type="button"
              className="primary"
              onClick={() => {
                setModal(null);
                onDone?.();
              }}
            >
              Daftar distribusi
            </button>
          </div>
        </>,
      );
    }
  };

  const openPeriodReportModal = (onSelectArchive) => {
    openModal(
      "Pilih periode laporan",
      <Form
        label="Buka arsip periode"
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
            const rows = await api("report?" + new URLSearchParams(v));
            if (!rows.length) {
              setModal(null);
              onSelectArchive({
                empty: true,
                period: v.period,
                region: v.region,
              });
              return;
            }
            const existing = state.report_archives.find(
              (a) => a.period === v.period && a.region === (v.region || ""),
            );
            if (!existing) {
              await runAction(
                "archive",
                { period: v.period, region: v.region || "" },
                "Laporan otomatis diarsipkan.",
              );
            } else {
              setModal(null);
            }
            onSelectArchive({
              id: existing?.id,
              period: v.period,
              region: v.region || "",
              rows,
            });
          } catch (e) {
            setError(e.message);
          }
        }}
      />,
    );
  };

  const openArchiveRecipientDetail = (entry) => {
    const rec = state.recipients.find((p) => p.name === entry.name);
    openModal(
      `Rincian penerimaan · ${entry.name}`,
      <>
        <p>
          <strong>
            {rec ? code("M", rec.id) : "—"} · {code("DS", entry.deliveryId)}
          </strong>
        </p>
        <p>
          Beras {entry.rice} kg dan air {entry.water} dus
        </p>
        <p className="hint">Status: {entry.state}</p>
      </>,
    );
  };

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
      </>,
    );
  }

  const activeRegions = [...new Set(state.recipients.map((p) => p.region))];
  const reviewCount = state.allocations.filter((a) =>
    ["Usulan", "Direvisi"].includes(a.state),
  ).length;
  const failedCount = state.allocations.filter((a) => a.state === "Gagal").length;
  const lowStockLabel = lowStock.length
    ? lowStock.map((x) => x.name).join(", ")
    : "Aman";

  const metrics = staff
    ? [
        ["Penerima terdata", `${state.recipients.length} keluarga`, "Data masyarakat"],
        ["Menunggu sinkronisasi", `${pendingCount} perubahan`, "Sinkronisasi"],
        ["Alokasi perlu revisi", `${revisionAllocations.length} catatan`, "Revisi alokasi"],
      ]
    : [
        [
          "Alokasi perlu ditinjau",
          `${reviewCount} usulan`,
          "Prioritas dan rekomendasi",
        ],
        [
          "Distribusi gagal",
          `${failedCount} kasus`,
          "Distribusi",
          "Gagal",
        ],
        [
          "Stok menipis",
          lowStockLabel,
          "Stok bantuan",
          "",
          lowStock.length === 1 ? { itemId: lowStock[0].id } : null,
        ],
      ];

  const showShellHeading = !(
    (staff && PETUGAS_CUSTOM_HEADERS.has(page)) ||
    (!staff && PENGELOLA_CUSTOM_HEADERS.has(page))
  );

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
            AidFlow <span>/</span> {state.user.role}
            {showShellHeading && (
              <>
                {" "}
                <span>/</span> {page}
              </>
            )}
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
        {showShellHeading && (
          <h1>
            {page === "Beranda"
              ? "Beranda " + state.user.role.toLowerCase()
              : page}
          </h1>
        )}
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
            assessments={state.assessments}
            recipients={state.recipients}
            deliveries={state.deliveries}
            stock={state.stock}
            lowStock={lowStock}
            helpers={helpers}
            regions={activeRegions}
            go={go}
          />
        )}

        {page === "Data masyarakat" && (
          <DataMasyarakatPage
            state={state}
            onOpenAddPerson={(defaultRegion) =>
              openFormModal(
                "Tambah masyarakat",
                [
                  field("name", "Nama penerima", "text", "", {
                    placeholder: "Isi nama lengkap penerima",
                  }),
                  field("region", "Wilayah", "text", defaultRegion || "Sukamaju", {
                    placeholder: "Contoh: Desa Sukamaju",
                  }),
                  count("members", "Jumlah anggota", 1, 999),
                  field("condition", "Kondisi", "text", "", {
                    optional: true,
                    placeholder: "Isi kondisi masyarakat",
                  }),
                ],
                "person-save",
                {},
                "Simpan data",
              )
            }
            onOpenEditPerson={(p) =>
              openFormModal(
                `Ubah identitas · ${p.name}`,
                [
                  field("region", "Wilayah", "text", p.region, {
                    placeholder: "Contoh: Desa Sukamaju",
                  }),
                  count("members", "Jumlah anggota", p.members, 999),
                  field("condition", "Kondisi", "text", p.condition || "", {
                    optional: true,
                    placeholder: "Isi kondisi masyarakat",
                  }),
                ],
                "person-save",
                { id: p.id, name: p.name },
                "Simpan perubahan",
              )
            }
            onDeletePerson={(p, onDeleted) =>
              openConfirmModal(
                "Hapus data penerima",
                `Hapus ${p.name} dari daftar penerima? Data terkait akan diperiksa.`,
                "person-delete",
                { id: p.id },
                onDeleted,
              )
            }
          />
        )}

        {page === "Asesmen" && (
          <AsesmenPage
            state={state}
            initialDetail={pageDetail}
            onClearDetail={() => setPageDetail(null)}
            onBackHome={() => go("Beranda")}
            onOpenAssessForm={(a, personId) => openAssessmentForm(a, personId)}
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
            onRevise={openReviseForm}
          />
        )}

        {page === "Penyerahan" && (
          <PenyerahanPage
            allocations={readyAllocations}
            helpers={helpers}
            initialDetail={pageDetail}
            onClearDetail={() => setPageDetail(null)}
            onBackHome={() => go("Beranda")}
            onOpenCompleteModal={openCompleteDeliverModal}
            onOpenPartialModal={openPartialDeliverModal}
            onOpenFailModal={openFailDeliverModal}
          />
        )}

        {page === "Prioritas dan rekomendasi" && (
          <PrioritasAlokasiPage
            state={state}
            helpers={helpers}
            initialDetail={pageDetail}
            onClearDetail={() => setPageDetail(null)}
            onBackHome={() => go("Beranda")}
            busy={busy}
            onScore={(region) =>
              runAction(
                "score",
                { region },
                "Prioritas dihitung dari asesmen tersinkron.",
              )
            }
            onApproveWithModal={openApproveWithModal}
            onRequestRevision={openRequestRevisionModal}
            onReviewRevisionModal={openReviewRevisionModal}
          />
        )}

        {page === "Stok bantuan" && (
          <StokBantuanPage
            state={state}
            helpers={helpers}
            lowStock={lowStock}
            initialDetail={pageDetail}
            onClearDetail={() => setPageDetail(null)}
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
                {},
                "Simpan penerimaan",
              )
            }
          />
        )}

        {page === "Distribusi" && (
          <DistribusiPage
            state={state}
            helpers={helpers}
            initialFilter={pageFilter}
            initialDetail={pageDetail}
            onClearDetail={() => setPageDetail(null)}
            onBackHome={() => go("Beranda")}
            busy={busy}
            onOpenFilterModal={openFilterDistribusiModal}
            onOpenAllocReadyModal={openAllocReadyModal}
            onOpenDeliveryModal={openDeliveryDetailModal}
            onSaveFollowup={openSaveFollowupWithModal}
            onOpenTransaction={openTransactionModal}
          />
        )}

        {page === "Riwayat" && (
          <RiwayatPage
            state={state}
            helpers={helpers}
            staff={staff}
            onOpenTransaction={openTransactionModal}
          />
        )}

        {page === "Arsip laporan" && (
          <LaporanArsipPage
            state={state}
            onOpenPeriodModal={openPeriodReportModal}
            onOpenRecipientDetail={openArchiveRecipientDetail}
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
