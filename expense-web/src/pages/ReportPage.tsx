import { useState } from "react";
import { api } from "../api";
import { useAsync } from "../useAsync";

type Report = { year: number; months: { month: string; count: number; total: number }[] };

export function ReportPage() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const report = useAsync(() => api<Report>("GET", `/reports/monthly?year=${year}`), String(year));
  const max = Math.max(1, ...(report.data?.months.map((m) => m.total) ?? []));

  return (
    <section>
      <div className="row">
        <button onClick={() => setYear(year - 1)}>←</button>
        <strong>{year}</strong>
        <button onClick={() => setYear(year + 1)}>→</button>
        <button onClick={report.reload}>Tải lại</button>
      </div>
      {report.error && <p className="error">{report.error}</p>}
      {report.data?.months.length === 0 && <p>Chưa có khoản chi nào trong năm này.</p>}
      <table>
        <tbody>
          {report.data?.months.map((m) => (
            <tr key={m.month}>
              <td>{m.month}</td>
              <td className="bar-cell">
                <div className="bar" style={{ width: `${(m.total / max) * 100}%` }} />
              </td>
              <td className="num">{m.total.toLocaleString("vi-VN")}</td>
              <td className="num">{m.count} khoản</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
