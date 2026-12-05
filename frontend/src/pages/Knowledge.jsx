import { useState } from "react";
import { api } from "../api";
import { ErrorText, formatDate, useFetch } from "../components";

export default function Knowledge() {
  const { data: docs, error, reload } = useFetch(() => api.get("/knowledge"), []);
  const [uploading, setUploading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);

  const upload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setUploading(true);
    setActionError("");
    try {
      await api.upload("/knowledge", fd);
      reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const remove = async (d) => {
    if (!confirm(`Remove ${d.filename} from the knowledge base?`)) return;
    await api.del(`/knowledge/${d.id}`);
    reload();
  };

  const search = async () => setResults(await api.post("/knowledge/search", { query }));

  return (
    <>
      <div className="page-head">
        <h1>Knowledge Base</h1>
        <label className="button">
          {uploading ? "Indexing…" : "Upload PDF / TXT / MD"}
          <input type="file" accept=".pdf,.txt,.md" hidden onChange={upload} disabled={uploading} />
        </label>
      </div>
      <p className="muted">The voice assistant answers general questions (policies, rules, calendar, notices) from these documents.</p>
      <ErrorText error={error || actionError} />

      <div className="card">
        <table>
          <thead><tr><th>Document</th><th>Chunks</th><th>Uploaded</th><th></th></tr></thead>
          <tbody>
            {docs?.map((d) => (
              <tr key={d.id}>
                <td>{d.filename}</td><td>{d.chunk_count}</td><td>{formatDate(d.uploaded_at)}</td>
                <td><button className="link danger" onClick={() => remove(d)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {docs?.length === 0 && <p className="muted">No documents yet.</p>}
      </div>

      <div className="card">
        <h3>Test a question</h3>
        <div className="row add-row">
          <input style={{ flex: 1 }} placeholder="What is the minimum attendance required?" value={query}
            onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} />
          <button onClick={search} disabled={!query}>Search</button>
        </div>
        {results?.map((r, i) => (
          <div key={i} className="result">
            <div className="muted small">{r.source} · relevance {r.score}</div>
            <p>{r.text}</p>
          </div>
        ))}
        {results?.length === 0 && <p className="muted">No matching content.</p>}
      </div>
    </>
  );
}
