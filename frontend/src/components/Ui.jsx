import React, { useState } from "react";

export function Form({ fields, submit, label = "Simpan", busy = false, hint = "" }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      {hint && <p className="hint">{hint}</p>}
      {fields.map((f) => (
        <label key={f.key}>
          {f.label}
          {f.options ? (
            <select name={f.key} defaultValue={f.value}>
              {f.options.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          ) : (
            <input
              name={f.key}
              type={f.type}
              autoComplete={f.autoComplete}
              defaultValue={f.value}
              placeholder={f.placeholder}
              required={!f.optional}
              min={f.min}
              max={f.max}
              maxLength={f.maxLength || 250}
            />
          )}
        </label>
      ))}
      <button className="primary" disabled={busy}>
        {busy ? "Memproses…" : label}
      </button>
    </form>
  );
}

export function Table({
  heads,
  rows,
  onRow,
  renderExpanded,
  showArrow = false,
  empty = "Belum ada data.",
}) {
  const [expandedId, setExpandedId] = useState(null);
  const clickable = Boolean(renderExpanded || onRow);
  const hasArrow = showArrow || Boolean(onRow && !renderExpanded);

  const handleRowClick = (id) => {
    if (renderExpanded) {
      setExpandedId((prev) => (prev === id ? null : id));
    } else if (onRow) {
      onRow(id);
    }
  };

  return rows.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h}>{h}</th>
            ))}
            {hasArrow && <th aria-label="Aksi" />}
          </tr>
        </thead>
        <tbody>
          {rows.map(([id, ...cells]) => {
            const isExpanded = Boolean(renderExpanded && expandedId === id);
            return (
              <React.Fragment key={id}>
                <tr
                  className={
                    (clickable ? "linkrow " : "") + (isExpanded ? "row-active" : "")
                  }
                  tabIndex={clickable ? 0 : undefined}
                  aria-expanded={renderExpanded ? isExpanded : undefined}
                  onClick={(e) => {
                    if (!clickable) return;
                    if (e.target.closest("button, a, input, select")) return;
                    handleRowClick(id);
                  }}
                  onKeyDown={(e) => {
                    if (clickable && ["Enter", " "].includes(e.key)) {
                      if (e.target.closest("button")) return;
                      e.preventDefault();
                      handleRowClick(id);
                    }
                  }}
                >
                  {cells.map((c, i) => (
                    <td key={i}>{c}</td>
                  ))}
                  {hasArrow && (
                    <td className="row-chevron" aria-hidden="true">
                      &rsaquo;
                    </td>
                  )}
                </tr>
                {isExpanded && (
                  <tr className="expanded-row">
                    <td colSpan={heads.length + (hasArrow ? 1 : 0)}>
                      <div className="expanded-panel">{renderExpanded(id)}</div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="empty">{empty}</div>
  );
}

export function Card({ title, subtitle, action, children }) {
  return (
    <section className="card">
      {(title || subtitle || action) && (
        <div className="card-head">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p className="hint">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Badge({ s }) {
  const text = String(s || "");
  const tone = /gagal/i.test(text)
    ? "danger"
    : /revisi|Menipis|Sebagian|Antrean|Draf|Menunggu|Belum diisi/.test(text)
      ? "warm"
      : "";
  return <span className={`badge ${tone}`.trim()}>{s}</span>;
}

export function DetailGrid({ items }) {
  return (
    <div className="detail-grid">
      {items
        .filter(([, val]) => val !== undefined && val !== null && val !== "")
        .map(([label, val]) => (
          <div key={label} className="detail-item">
            <small>{label}</small>
            <div>{val}</div>
          </div>
        ))}
    </div>
  );
}

export function KeyValueList({ title, items, note }) {
  return (
    <section className="kv-section">
      {title && <h2>{title}</h2>}
      <div className="kv-list">
        {items.map(([label, val]) => (
          <div key={label} className="kv-row">
            <span className="kv-label">{label}</span>
            <span className="kv-val">{val}</span>
          </div>
        ))}
      </div>
      {note && <p className="sub-note">{note}</p>}
    </section>
  );
}

export function ActionButton({ label, onClick, primary = false, disabled = false }) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={"btn-sm " + (primary ? "primary" : "")}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {label}
    </button>
  );
}