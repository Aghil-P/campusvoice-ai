import { useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CallsTable, ErrorText, PageHeader, Panel, SimpleSelect, useFetch } from "../components";

const ALL = "all";
const STATUSES = [[ALL, "All statuses"], ["queued", "Queued"], ["ringing", "Ringing"], ["in-progress", "In progress"], ["ended", "Ended"], ["failed", "Failed"]];
const DIRECTIONS = [[ALL, "Incoming & outgoing"], ["inbound", "Incoming"], ["outbound", "Outgoing"]];

export default function Calls() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const direction = params.get("direction") || "";
  const query = new URLSearchParams(Object.entries({ status, direction }).filter(([, v]) => v));
  const { data, error } = useFetch(() => api.get(`/calls?${query}`), [status, direction], 8000);

  // Radix Select can't hold "", so "all" stands for "no filter".
  const setFilter = (key) => (value) => {
    const next = Object.fromEntries(query);
    if (value && value !== ALL) next[key] = value;
    else delete next[key];
    setParams(next);
  };

  return (
    <>
      <PageHeader
        title="Call History"
        description="Every incoming and outgoing call, with AI summaries."
        actions={
          <>
            <SimpleSelect className="w-[200px]" value={direction || ALL} onValueChange={setFilter("direction")} options={DIRECTIONS} />
            <SimpleSelect className="w-[170px]" value={status || ALL} onValueChange={setFilter("status")} options={STATUSES} />
          </>
        }
      />
      <ErrorText error={error} />
      <Panel contentClassName="px-3 sm:px-4"><CallsTable calls={data} /></Panel>
    </>
  );
}
