"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useState } from "react";

// "Modifica" (2026-12-23): the posters of La mia lista are clean until the user wants to take films out.
const EditContext = createContext<{ editing: boolean; setEditing: (editing: boolean) => void }>({ editing: false, setEditing: () => {} });

export function ListEdit({ children }: { children: React.ReactNode }) {
  const [editing, setEditing] = useState(false);
  return <EditContext.Provider value={{ editing, setEditing }}>{children}</EditContext.Provider>;
}

export function ListEditButton() {
  const t = useTranslations("List");
  const { editing, setEditing } = useContext(EditContext);
  return (
    <button type="button" onClick={() => setEditing(!editing)} className={`min-h-11 text-small font-semibold hover:underline ${editing ? "text-pistachio" : "text-ink"}`}>
      {editing ? t("editDone") : t("edit")}
    </button>
  );
}

export function useListEditing() {
  return useContext(EditContext).editing;
}
