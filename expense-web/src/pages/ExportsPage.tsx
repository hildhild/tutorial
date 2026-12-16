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
    let stopped = false;
    async function poll() {
      const data = await api<ExportInfo>("GET", `/exports/${exportId}`);
      if (stopped) return;
      setInfo(data);
      if (data.status === "pending" || data.status === "processing") setTimeout(poll, 1000);
    }
    poll().catch((err) => setMessage((err as Error).message));
    return () => {
      stopped = true;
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
