import type { Metadata } from "next";
import { Suspense } from "react";

import { DashboardSection } from "@/components/dashboard/shell";
import { SupplierManager } from "@/components/logistics/supplier-manager";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import { supplyCategories } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { recordTexts } from "@/lib/record-texts";
import { requireUser } from "@/lib/session";

import { createSupplier, deleteSupplier, updateSupplier } from "../actions";

type Props = PageProps<"/[lang]/dashboard/organizations/[id]/suppliers">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).suppliers.title };
}

async function Suppliers({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.suppliers;
  const { headers } = await requireUser(locale);
  const suppliers = await listAll(locale, (query) =>
    api.GET("/api/v1/organizations/{parent_id}/suppliers", {
      headers,
      params: { path: { parent_id: id }, query },
    }),
  );
  return (
    <DashboardSection id="suppliers" title={t.title} intro={t.intro}>
      <SupplierManager
        suppliers={suppliers}
        categories={supplyCategories.map((value) => ({
          value,
          label: dict.enums.supplyCategory[value],
        }))}
        onCreate={createSupplier.bind(null, id)}
        onUpdate={updateSupplier}
        onDelete={deleteSupplier}
        labels={{
          name: t.name,
          category: t.category,
          contactName: t.contactName,
          phone: t.phone,
          email: t.email,
          optional: dict.common.optional,
        }}
        texts={recordTexts(dict, {
          empty: t.empty,
          add: t.add,
          editTitle: t.editTitle,
          saved: t.saved,
          deleted: t.deleted,
        })}
        errors={dict.errors}
      />
    </DashboardSection>
  );
}

export default async function SuppliersPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Suppliers {...props} />
    </Suspense>
  );
}
