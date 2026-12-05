import { Link } from "react-router-dom";
import type { Student } from "../types";
import { EmptyState } from "./Loading";

export default function StudentTable({ students }: { students: Student[] }) {
  if (students.length === 0) {
    return (
      <div className="table-wrap">
        <EmptyState title="No students found" description="Try adjusting your search or filters." />
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Roll No.</th>
            <th>Name</th>
            <th>Class</th>
            <th>Section</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id}>
              <td className="text-secondary">{s.roll_number}</td>
              <td style={{ fontWeight: 600 }}>
                <Link to={`/students/${s.id}`}>
                  {s.first_name} {s.last_name}
                </Link>
              </td>
              <td>{s.class_name}</td>
              <td>{s.section}</td>
              <td>
                <Link to={`/students/${s.id}`}>View &rarr;</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
