import { useState, type FormEvent } from "react";
import { api, login } from "../api";

export function AuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function submit(e: FormEvent, mode: "login" | "register") {
    e.preventDefault();
    setMessage("");
    try {
      if (mode === "register") await api("POST", "/auth/register", { email, password });
      await login(email, password);
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <main className="narrow">
      <h1>Expense API</h1>
      <form onSubmit={(e) => submit(e, "login")}>
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          type="password"
          placeholder="Mật khẩu (ít nhất 8 ký tự)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <div className="row">
          <button type="submit">Đăng nhập</button>
          <button type="button" onClick={(e) => submit(e, "register")}>
            Đăng ký
          </button>
        </div>
      </form>
      {message && <p className="error">{message}</p>}
    </main>
  );
}
