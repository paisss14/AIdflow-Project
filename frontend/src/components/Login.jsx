import React, { useState } from "react";
import { api, field } from "../api";
import { Form } from "./Ui";

export function Login({ done }) {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(v) {
    setBusy(true);
    setErr("");
    try {
      await api("login", v);
      await done();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <aside>
        <b>AidFlow</b>
        <div>
          <small>Sistem distribusi</small>
          <h1>Bantuan masyarakat</h1>
        </div>
      </aside>
      <article>
        <div>
          <h1>Masuk ke ruang kerja</h1>
          <p>Gunakan ID akun dan kata sandi yang sudah diberikan.</p>
          {err && <p role="alert">{err}</p>}
          <Form
            fields={[
              field("login", "ID akun", "text", "", {
                autoComplete: "username",
                placeholder: "Contoh: PTG-001 atau PGL-001",
              }),
              field("password", "Kata sandi", "password", "", {
                autoComplete: "current-password",
              }),
            ]}
            submit={send}
            label="Masuk"
            busy={busy}
          />
        </div>
      </article>
    </main>
  );
}
