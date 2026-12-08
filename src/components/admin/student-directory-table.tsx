"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { StudentDirectoryRow } from "@/server/services/student-directory";
import { Badge } from "@/components/ui/badge";

export function StudentDirectoryTable({ students }: { students: StudentDirectoryRow[] }) {
  const t = useTranslations("admin");
  const results = useTranslations("results");

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b text-xs uppercase text-muted-foreground">
          <tr>
            <th className="py-2 pr-3">{results("student")}</th>
            <th className="py-2 pr-3">{results("studentId")}</th>
            <th className="py-2 pr-3">{results("school")}</th>
            <th className="py-2 pr-3">{results("attempts")}</th>
            <th className="py-2 pr-3">{t("studentSearchLessons")}</th>
            <th className="py-2 pr-3">{results("average")}</th>
            <th className="py-2 pr-3">{t("classResults")}</th>
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr key={student.key} className="border-b last:border-0" data-testid="student-directory-row">
              <td className="py-2 pr-3 font-medium">{student.name}</td>
              <td className="py-2 pr-3 font-mono text-xs">{student.studentId ?? "—"}</td>
              <td className="py-2 pr-3">{student.school}</td>
              <td className="py-2 pr-3">{student.attempts}</td>
              <td className="py-2 pr-3">{student.lessons}</td>
              <td className="py-2 pr-3">
                <Badge variant={(student.average ?? 0) >= 60 ? "success" : "warning"}>
                  {student.average === null ? "—" : `${student.average}%`}
                </Badge>
              </td>
              <td className="py-2 pr-3">
                <div className="flex flex-wrap gap-2">
                  {student.classes.map((classroom) => (
                    <Link
                      key={classroom.id}
                      href={`/admin/classes/${classroom.id}/results${
                        student.studentId ? `?studentId=${encodeURIComponent(student.studentId)}` : ""
                      }`}
                      className="text-primary hover:underline"
                    >
                      {classroom.name}
                    </Link>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
