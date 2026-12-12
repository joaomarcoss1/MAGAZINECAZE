export const fiscalFilesBucket = "fiscal-files";

export type CustomerInvoice = {
  id: string;
  order_number: string;
  kind: "nfe" | "nfse" | "nfsen";
  number: string;
  pdf_path: string;
  xml_path: string;
  published_at: string;
};

export type CustomerInvoiceStatus = Omit<CustomerInvoice, "pdf_path" | "xml_path"> & { cancelled: boolean };
