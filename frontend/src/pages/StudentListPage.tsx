import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, StudentSearchParams } from "../api/client";
import FilterBar from "../components/FilterBar";
import { AlertIcon, PlusIcon } from "../components/icons";
import { TableSkeleton } from "../components/Loading";
import PageHeader from "../components/PageHeader";
import StudentTable from "../components/StudentTable";
import type { Student } from "../types";

export default function StudentListPage() {
  const [students, setStudents] = useState<Student[] | null>(null);
  const [total, setTotal] = useState(0);
  const [params, setParams] = useState<StudentSearchParams>({});
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    setStudents(null);
    api
      .listStudents(params)
      .then((res) => {
        setStudents(res.items);
        setTotal(res.total);
        setError(null);
      })
      .catch(() => setError("Failed to load students. Is the backend running?"));
  }, [params]);

  function callFilteredNow() {
    if (params.min_attendance_below == null) return;
    navigate("/campaigns/new", {
      state: { filter: { min_attendance_below: params.min_attendance_below } },
    });
  }

  return (
    <div>
      <PageHeader
        title="Students"
        description={`${total} student${total === 1 ? "" : "s"} on record`}
        actions={
          params.min_attendance_below != null ? (
            <button onClick={callFilteredNow}>
              <PlusIcon width={14} height={14} /> Campaign for &lt;{params.min_attendance_below}% attendance
            </button>
          ) : undefined
        }
      />
      {error && (
        <div className="error-banner">
          <AlertIcon /> {error}
        </div>
      )}
      <FilterBar onChange={setParams} />
      {students === null ? <TableSkeleton rows={6} cols={5} /> : <StudentTable students={students} />}
    </div>
  );
}
