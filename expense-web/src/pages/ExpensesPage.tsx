import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { useAsync } from "../useAsync";

export type Expense = { id: number; amount: number; category: string; date: string; hasReceipt: boolean };
type ListResponse = { data: Expense[]; meta: { page: number; totalPages: number; total: number } };

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const empty = { amount: "", category: "food", date: today() };

export function ExpensesPage() {
  const [page, setPage] = useState(1);
  const [month, setMonth] = useState("");
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  const query = new URLSearchParams({ page: String(page), limit: "10", sort: "-date" });
  if (month) query.set("month", month);
  const list = useAsync(() => api<ListResponse>("GET", `/expenses?${query}`), query.toString());
  const { reload } = list;

  useEffect(() => {
    window.addEventListener("expense.created", reload);
    return () => window.removeEventListener("expense.created", reload);
  }, [reload]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    const body = { amount: Number(form.amount), category: form.category, date: form.date };
    try {
      if (editingId) await api("PUT", `/expenses/${editingId}`, body);
      else await api("POST", "/expenses", body);
      setForm(empty);
      setEditingId(null);
      list.reload();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function uploadReceipt(id: number, file: File) {
    setMessage("");
    try {
      const { key, uploadUrl } = await api<{ key: string; uploadUrl: string }>(
        "POST",
        `/expenses/${id}/receipt/upload-url`,
        { contentType: file.type, size: file.size },
      );
      const put = await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!put.ok) throw new Error(`Upload lên storage lỗi ${put.status}`);
      await api("PUT", `/expenses/${id}/receipt`, { key });
      list.reload();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  async function viewReceipt(id: number) {
    const { url } = await api<{ url: string }>("GET", `/expenses/${id}/receipt`);
    window.open(url, "_blank");
  }

  function edit(e: Expense) {
    setEditingId(e.id);
    setForm({ amount: String(e.amount), category: e.category, date: e.date });
  }

  async function remove(id: number) {
    if (!confirm("Xóa khoản chi này?")) return;
    await api("DELETE", `/expenses/${id}`);
    list.reload();
  }

  return (
    <section>
      <form onSubmit={save} className="row">
        <input
          type="number"
          placeholder="Số tiền"
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
          required
        />
        <input
          placeholder="Danh mục"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        />
        <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <button type="submit">{editingId ? "Lưu" : "Thêm"}</button>
        {editingId && (
          <button type="button" onClick={() => (setEditingId(null), setForm(empty))}>
            Hủy
          </button>
        )}
      </form>
      {message && <p className="error">{message}</p>}

      <div className="row">
        <label>
          Lọc tháng <input type="month" value={month} onChange={(e) => (setMonth(e.target.value), setPage(1))} />
        </label>
      </div>

      {list.error && <p className="error">{list.error}</p>}
      <table>
        <thead>
          <tr>
            <th>Ngày</th>
            <th>Danh mục</th>
            <th className="num">Số tiền</th>
            <th>Hóa đơn</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {list.data?.data.map((e) => (
            <tr key={e.id}>
              <td>{e.date}</td>
              <td>{e.category}</td>
              <td className="num">{e.amount.toLocaleString("vi-VN")}</td>
              <td className="actions">
                {e.hasReceipt && <button onClick={() => viewReceipt(e.id)}>Xem</button>}
                <label className="file">
                  {e.hasReceipt ? "Đổi" : "Tải lên"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={(ev) => {
                      const file = ev.target.files?.[0];
                      if (file) uploadReceipt(e.id, file);
                      ev.target.value = "";
                    }}
                  />
                </label>
              </td>
              <td className="actions">
                <button onClick={() => edit(e)}>Sửa</button>
                <button onClick={() => remove(e.id)}>Xóa</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {list.data && (
        <div className="row">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ←
          </button>
          <span>
            Trang {list.data.meta.page}/{Math.max(list.data.meta.totalPages, 1)} · {list.data.meta.total} khoản
          </span>
          <button disabled={page >= list.data.meta.totalPages} onClick={() => setPage(page + 1)}>
            →
          </button>
        </div>
      )}
    </section>
  );
}
