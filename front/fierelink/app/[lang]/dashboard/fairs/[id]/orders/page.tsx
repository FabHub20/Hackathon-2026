import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { type Column, DataTable } from "@/components/dashboard/data-table";
import { DashboardSection, EmptyState, StatCard, StatGrid, StatusBadge } from "@/components/dashboard/shell";
import { OrderForm } from "@/components/logistics/order-form";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import type { Schemas } from "@/lib/api/types";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { formatMoney, formatShortDate } from "@/lib/i18n/format";
import { orderTone } from "@/lib/order-status";
import { requireUser } from "@/lib/session";

import { createOrder } from "./actions";
import { loadOrderContext, orderLabels } from "./context";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/orders">;

const awaitingDelivery = new Set(["ordered", "confirmed"]);

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).orders.title };
}

async function Orders({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.orders;
  const { headers } = await requireUser(locale);
  const [context, orders] = await Promise.all([
    loadOrderContext(id, locale, headers, dict),
    listAll(locale, (query) =>
      api.GET("/api/v1/fairs/{parent_id}/orders", { headers, params: { path: { parent_id: id }, query } }),
    ),
  ]);
  const supplierName = new Map(context.suppliers.map((supplier) => [supplier.id, supplier.name]));
  const live = orders.filter((order) => order.status !== "cancelled");
  const budget = live.reduce((sum, order) => sum + Number(order.total_amount ?? 0), 0);
  const day = (value: string | null) => (value ? formatShortDate(value, locale) : "—");

  const columns: Column<Schemas["OrderRead"]>[] = [
    {
      key: "title",
      header: t.orderTitle,
      isRowHeader: true,
      cell: (order) => (
        <Link href={`/${locale}/dashboard/fairs/${id}/orders/${order.id}`} className="text-primary underline">
          {order.title}
        </Link>
      ),
    },
    {
      key: "supplier",
      header: t.supplier,
      cell: (order) => (order.supplier_id ? supplierName.get(order.supplier_id) : t.noSupplier),
    },
    { key: "category", header: t.category, cell: (order) => dict.enums.supplyCategory[order.category] },
    {
      key: "status",
      header: t.status,
      cell: (order) => <StatusBadge tone={orderTone[order.status]}>{dict.enums.orderStatus[order.status]}</StatusBadge>,
    },
    { key: "delivery", header: t.deliveryAt, cell: (order) => day(order.delivery_at) },
    { key: "return", header: t.returnAt, cell: (order) => day(order.return_at) },
    {
      key: "total",
      header: t.total,
      cell: (order) => (order.total_amount ? formatMoney(order.total_amount, locale) : "—"),
    },
  ];

  return (
    <>
      <DashboardSection id="orders" title={t.title} intro={t.intro}>
        <StatGrid wideValues>
          <StatCard
            label={t.statToOrder}
            value={orders.filter((order) => order.status === "to_order").length}
            tone="warning"
          />
          <StatCard
            label={t.statAwaitingDelivery}
            value={orders.filter((order) => awaitingDelivery.has(order.status)).length}
          />
          <StatCard
            label={t.statToReturn}
            value={orders.filter((order) => order.status === "delivered" && order.return_at).length}
          />
          <StatCard label={t.statBudget} value={formatMoney(budget, locale)} tone="accent" />
        </StatGrid>
        <div className="mt-6">
          {orders.length === 0 ? (
            <EmptyState message={t.empty} />
          ) : (
            <DataTable id="orders-table" caption={t.title} columns={columns} rows={orders} rowKey={(order) => order.id} />
          )}
        </div>
      </DashboardSection>
      <DashboardSection id="new-order" title={t.newOrder} intro={context.suppliers.length === 0 ? t.noSuppliersYet : undefined}>
        <OrderForm
          action={createOrder.bind(null, id, locale)}
          {...context.formOptions}
          labels={orderLabels(dict)}
          errors={dict.errors}
          errorTitle={dict.common.errorSummary}
          submitLabel={t.createOrder}
          pendingLabel={dict.common.sending}
        />
      </DashboardSection>
    </>
  );
}

export default async function OrdersPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Orders {...props} />
    </Suspense>
  );
}
