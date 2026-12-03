export async function api(path, body) {
  const opts =
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        };
  const res = await fetch("/api/" + path, opts);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Permintaan gagal. Cek koneksi backend.",
    );
  }
  return res.json();
}

export const code = (prefix, id) => prefix + "-" + String(id).padStart(3, "0");

export const field = (key, label, type = "text", value = "", extra = {}) => ({
  key,
  label,
  type,
  value,
  ...extra,
});

export const count = (key, label, value = 0, max = 1000000, extra = {}) =>
  field(key, label, "number", value, { min: 0, max, ...extra });

export function createHelpers(state) {
  const users = state.recipients;
  const stock = state.stock;

  const person = (id) => users.find((p) => p.id === id)?.name || "—";
  const personObj = (id) => users.find((p) => p.id === id);
  const item = (id) => stock.find((x) => x.id === id);
  const lines = (a) => state.allocation_items.filter((x) => x.allocation === a.id);

  const desc = (ls, key) =>
    ls
      .map((l) => {
        const it = item(l.item);
        return it ? `${it.name} ${l[key]} ${it.unit}` : `${l[key]}`;
      })
      .join(" · ");

  const remaining = (a, itemId) => {
    const l = lines(a).find((x) => x.item === itemId);
    return l ? l.quantity - l.delivered : 0;
  };

  const remainingDesc = (a) =>
    lines(a)
      .map((l) => {
        const it = item(l.item);
        const rem = l.quantity - l.delivered;
        return it ? `${it.name} ${rem} ${it.unit}` : `${rem}`;
      })
      .join(" · ");

  return { person, personObj, item, lines, desc, remaining, remainingDesc };
}
