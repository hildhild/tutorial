import { useEffect, useState } from "react";
import { api } from "../api";

type ExportInfo = {
  id: string;
  year: number;
  status: "pending" | "processing" | "done" | "failed";
  error: string | null;
  downloadUrl: string | null;
};

export function ExportsPage() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [exportId, setExportId] = useState<string | null>(null);
  const [info, setInfo] = useState<ExportInfo | null>(null);
  const [message, setMessage] = useState("");

  async function start() {
    setMessage("");
    setInfo(null);
    try {
      const res = await api<{ id: string }>("POST", "/exports", { year });
      setExportId(res.id);
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  useEffect(() => {
    if (!exportId) return;
    const load = () =>
      api<ExportInfo>("GET", `/exports/${exportId}`)
        .then(setInfo)
        .catch((err) => setMessage((err as Error).message));
    const onFinish = (e: Event) => {
      if ((e as CustomEvent<{ id: string }>).detail.id === exportId) load();
    };

    load();
    window.addEventListener("export.done", onFinish);
    window.addEventListener("export.failed", onFinish);
    return () => {
      window.removeEventListener("export.done", onFinish);
      window.removeEventListener("export.failed", onFinish);
    };
  }, [exportId]);

  return (
    <section>
      <div className="row">
        <label>
          Năm <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
        </label>
        <button onClick={start}>Xuất CSV</button>
      </div>
      {message && <p className="error">{message}</p>}
      {info && (
        <p>
          Trạng thái: <strong>{info.status}</strong>
          {info.status === "done" && info.downloadUrl && (
            <>
              {" "}
              · <a href={info.downloadUrl}>Tải file</a> (link hết hạn sau 5 phút)
            </>
          )}
          {info.status === "failed" && <span className="error"> · {info.error}</span>}
        </p>
      )}
    </section>
  );
}
