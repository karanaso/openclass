import { Search } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { searchStudents } from "@/server/services/student-directory";
import { requireTeacher } from "@/server/auth/guard";
import { Button } from "@/components/ui/button";
import { StudentDirectoryTable } from "@/components/admin/student-directory-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const dynamic = "force-dynamic";

export default async function StudentsDirectoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  const { q } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("admin");
  const session = await requireTeacher();

  const query = typeof q === "string" ? q.trim() : "";
  const students = query ? await searchStudents(session.userId, query) : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t("studentsTitle")}</h1>
        <p className="mt-1 text-muted-foreground">{t("studentsSubtitle")}</p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <form method="get" className="flex flex-wrap items-end gap-2" data-testid="student-directory-search">
            <div className="min-w-56 flex-1 space-y-1">
              <label htmlFor="student-search" className="text-xs font-medium text-muted-foreground">
                {t("studentSearchLabel")}
              </label>
              <Input
                id="student-search"
                name="q"
                defaultValue={query}
                placeholder={t("studentSearchPlaceholder")}
                autoFocus
                data-testid="student-search-input"
              />
            </div>
            <Button type="submit" data-testid="student-search-submit">
              <Search className="h-4 w-4" aria-hidden />
              {t("studentSearchAction")}
            </Button>
          </form>
        </CardContent>
      </Card>

      {!query ? (
        <p className="rounded-2xl border border-dashed bg-card p-10 text-center text-muted-foreground">
          {t("studentSearchEmpty")}
        </p>
      ) : students.length === 0 ? (
        <p
          className="rounded-2xl border border-dashed bg-card p-10 text-center text-muted-foreground"
          data-testid="student-search-empty"
        >
          {t("studentSearchNoResults")}
        </p>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{t("studentsTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <StudentDirectoryTable students={students} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
