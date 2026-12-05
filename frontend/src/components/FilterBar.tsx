import { useState } from "react";
import type { StudentSearchParams } from "../api/client";

export default function FilterBar({ onChange }: { onChange: (params: StudentSearchParams) => void }) {
  const [search, setSearch] = useState("");
  const [className, setClassName] = useState("");
  const [minAttendanceBelow, setMinAttendanceBelow] = useState("");

  function apply() {
    onChange({
      search: search || undefined,
      class_name: className || undefined,
      min_attendance_below: minAttendanceBelow ? Number(minAttendanceBelow) : undefined,
    });
  }

  return (
    <div className="filter-bar">
      <label>
        Search
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Name or roll number"
          onKeyDown={(e) => e.key === "Enter" && apply()}
        />
      </label>
      <label>
        Class
        <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="e.g. 10" />
      </label>
      <label>
        Attendance below (%)
        <input
          type="number"
          value={minAttendanceBelow}
          onChange={(e) => setMinAttendanceBelow(e.target.value)}
          placeholder="75"
        />
      </label>
      <button className="secondary" onClick={apply}>
        Apply filters
      </button>
    </div>
  );
}
