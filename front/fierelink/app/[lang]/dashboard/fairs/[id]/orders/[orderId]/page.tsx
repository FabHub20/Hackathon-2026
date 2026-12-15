import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { DashboardSection, DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { UploadForm } from "@/components/forms/upload-form";
import { OrderForm } from "@/components/logistics/order-form";
import { OrderLineManager } from "@/components/logistics/order-line-manager";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import { orderDocumentTypes } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatMoney, formatNumber, formatShortDate } from "@/lib/i18n/format";
import { orderTone } from "@/lib/order-status";
import { recordTexts } from "@/lib/record-texts";
import { expectData, requireUser } from "@/lib/session";

import {
  createOrderLine,
  deleteOrder,
  deleteOrderDocument,
  deleteOrderLine,
  updateOrder,
  updateOrderLine,
  uploadOrderDocument,
} from "../actions";
import { loadOrderContext, orderLabels } from "../context";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/orders/[orderId]">;

const documentFiles = "application/pdf,image/png,image/jpeg,image/webp";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).orders.orderPageTitle };
}

async function OrderFile({ params }: Props) {
  const [{ id, orderId }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.orders;
  const { headers } = await requireUser(locale);
  const order = expectData(
    await api.GET("/api/v1/orders/{item_id}", { headers, params: { path: { item_id: orderId } } }),
    locale,
  );
  const path = { parent_id: orderId };
  const [context, lines, documents] = await Promise.all([
    loadOrderContext(id, locale, headers, dict),
    listAll(locale, (query) => api.GET("/api/v1/orders/{parent_id}/order-lines", { headers, params: { path, query } })),
    listAll(locale, (query) =>
      api.GET("/api/v1/orders/{parent_id}/order-documents", { headers, params: { path, query } }),
    ),
  ]);
  const linesTotal = lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unit_price), 0);
  const supplier = context.suppliers.find((candidate) => candidate.id === order.supplier_id);

  return (
    <>
      <BackLink href={`/${locale}/dashboard/fairs/${id}/orders`}>{t.backToOrders}</BackLink>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-bold text-text-dark">{order.title}</h2>
        <StatusBadge tone={orderTone[order.status]}>{dict.enums.orderStatus[order.status]}</StatusBadge>
      </div>
      {supplier && (supplier.phone || supplier.email) && (
        <p className="mb-8 text-lg">
          {fill(t.supplierContact, { name: supplier.contact_name ?? supplier.name })}{" "}
          {supplier.phone && (
            <a href={`tel:${supplier.phone.replace(/[^+\d]/g, "")}`} className="font-semibold underline">
              {supplier.phone}
            </a>
          )}
          {supplier.phone && supplier.email && " · "}
          {supplier.email && (
            <a href={`mailto:${supplier.email}`} className="font-semibold underline">
              {supplier.email}
            </a>
          )}
        </p>
      )}

      <DashboardSection id="order-lines" title={t.linesTitle} intro={fill(t.linesTotal, { total: formatMoney(linesTotal, locale) })}>
        <OrderLineManager
          lines={lines.map((line) => ({
            ...line,
            summary: fill(t.lineSummary, {
              quantity: formatNumber(line.quantity, locale),
              unit: line.unit ?? "",
              price: formatMoney(line.unit_price, locale),
              total: formatMoney(Number(line.quantity) * Number(line.unit_price), locale),
            }),
          }))}
          onCreate={createOrderLine.bind(null, orderId)}
          onUpdate={updateOrderLine}
          onDelete={deleteOrderLine}
          labels={{
            label: t.lineLabel,
            quantity: t.quantity,
            unit: t.unit,
            unitHint: t.unitHint,
            unitPrice: t.unitPrice,
            optional: dict.common.optional,
          }}
          texts={recordTexts(dict, {
            empty: t.noLines,
            add: t.addLine,
            editTitle: t.editLine,
            saved: t.lineSaved,
            deleted: t.lineDeleted,
          })}
          errors={dict.errors}
        />
      </DashboardSection>

      <DashboardSection id="order-documents" title={t.documentsTitle} intro={t.documentsIntro}>
        {documents.length === 0 ? (
          <EmptyState message={t.noDocuments} />
        ) : (
          <ul className="space-y-4">
            {documents.map((document) => {
              const name = dict.enums.orderDocumentType[document.type];
              return (
                <li key={document.id}>
                  <DetailCard
                    title={name}
                    actions={
                      <>
                        <a
                          href={`/api/order-documents/${document.id}`}
                          className="inline-flex min-h-12 items-center text-lg font-semibold text-primary underline"
                        >
                          {fill(t.download, { name })}
                        </a>
                        <ConfirmActionButton
                          action={deleteOrderDocument.bind(null, document.id)}
                          label={dict.records.delete}
                          accessibleLabel={`${dict.records.delete} : ${name}`}
                          question={fill(dict.records.deleteQuestion, { name })}
                          confirmLabel={dict.records.confirmDelete}
                          cancelLabel={dict.records.cancel}
                          pendingLabel={dict.common.sending}
                          errors={dict.errors}
                          errorTitle={dict.common.errorSummary}
                        />
                      </>
                    }
                  >
                    <p className="text-base">{fill(t.addedOn, { date: formatShortDate(document.created_at, locale) })}</p>
                  </DetailCard>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-8">
          <DetailCard title={t.uploadTitle}>
            <UploadForm
              action={uploadOrderDocument.bind(null, orderId)}
              fileId="order-document-file"
              fileLabel={dict.access.file}
              fileHint={dict.access.fileHint}
              accept={documentFiles}
              submitLabel={t.upload}
              pendingLabel={dict.common.sending}
              doneMessage={t.uploaded}
              errors={dict.errors}
              errorTitle={dict.common.errorSummary}
              documentType={{
                label: t.documentType,
                options: orderDocumentTypes.map((value) => ({ value, label: dict.enums.orderDocumentType[value] })),
                optional: dict.common.optional,
              }}
            />
          </DetailCard>
        </div>
      </DashboardSection>

      <DashboardSection id="order-details" title={t.detailsTitle}>
        <OrderForm
          action={updateOrder.bind(null, orderId)}
          order={order}
          {...context.formOptions}
          labels={orderLabels(dict)}
          errors={dict.errors}
          errorTitle={dict.common.errorSummary}
          submitLabel={dict.common.save}
          pendingLabel={dict.common.sending}
          doneMessage={t.orderSaved}
        />
      </DashboardSection>

      <DashboardSection id="order-delete" title={t.deleteTitle} intro={t.deleteIntro}>
        <ConfirmActionButton
          action={deleteOrder.bind(null, id, locale, orderId)}
          label={t.deleteOrder}
          question={fill(dict.records.deleteQuestion, { name: order.title })}
          confirmLabel={dict.records.confirmDelete}
          cancelLabel={dict.records.cancel}
          pendingLabel={dict.common.sending}
          errors={dict.errors}
          errorTitle={dict.common.errorSummary}
        />
      </DashboardSection>
    </>
  );
}

export default async function OrderPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <OrderFile {...props} />
    </Suspense>
  );
}
