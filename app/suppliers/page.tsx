"use client";

import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useAutopilot } from "../context/autopilot-context";
import {
  Search,
  Globe,
  ExternalLink,
  ShieldCheck,
  Info,
  Plus,
  Trash2,
  Calculator,
  ClipboardList,
  Copy,
  FileDown,
  ClipboardCopy,
  Printer,
} from "lucide-react";



const emptyQuote = {
  company: "",
  country: "China",
  platform: "Alibaba",
  product: "",
  currency: "USD",
  unitPrice: "",
  minimumOrder: "1",
  shipping: "0",
  taxes: "0",
  deliveryEstimate: "",
  incoterm: "",
  paymentTerms: "",
  sourceUrl: "",
  notes: "",
};

const money = (value: number, currency: string) =>
  new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);

export default function SuppliersPage() {
  const [product, setProduct] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [country, setCountry] = useState("Qualquer país");
  const [market, setMarket] = useState("Moçambique");
  const { state, addSupplierQuote, updateSupplierQuote, removeSupplierQuote } = useAutopilot();
  const quotes = state.supplierQuotes;
  const [form, setForm] = useState(emptyQuote);
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [quoteSearch, setQuoteSearch] = useState("");
  const [quoteCountryFilter, setQuoteCountryFilter] = useState("Todos os países");
  const [quoteCurrencyFilter, setQuoteCurrencyFilter] = useState("Todas as moedas");
  const [pendingDeleteQuoteId, setPendingDeleteQuoteId] = useState<string | null>(null);
  const [copiedQuoteId, setCopiedQuoteId] = useState<string | null>(null);
  const [comparisonCopied, setComparisonCopied] = useState(false);
  const autoSelectionAttempted = useRef(false);
  const quoteFormSectionRef = useRef<HTMLElement | null>(null);

  // Pré-visualiza os custos da cotação antes de a guardar.
  const quotePreview = useMemo(() => {
    const unitPrice = Number(form.unitPrice);
    const minimumOrder = Number(form.minimumOrder);
    const shipping = Number(form.shipping);
    const taxes = Number(form.taxes);
    const valuesArePresent = [form.unitPrice, form.minimumOrder, form.shipping, form.taxes]
      .every((value) => value.trim().length > 0);
    const valuesAreValid = valuesArePresent &&
      Number.isFinite(unitPrice) && unitPrice >= 0 &&
      Number.isInteger(minimumOrder) && minimumOrder >= 1 &&
      Number.isFinite(shipping) && shipping >= 0 &&
      Number.isFinite(taxes) && taxes >= 0;

    if (!valuesAreValid) return null;

    const goods = unitPrice * minimumOrder;
    const total = goods + shipping + taxes;
    return { goods, shipping, taxes, total, perUnit: total / minimumOrder };
  }, [form.unitPrice, form.minimumOrder, form.shipping, form.taxes]);

  // Se existir apenas um produto no Research AI, liga-o automaticamente uma vez.
  useEffect(() => {
    if (state.products.length === 0) {
      autoSelectionAttempted.current = false;
      return;
    }
    if (state.products.length !== 1 || autoSelectionAttempted.current) return;

    const onlyProduct = state.products[0];
    if (!onlyProduct) return;

    autoSelectionAttempted.current = true;
    setSelectedProductId(onlyProduct.id);
    setProduct(onlyProduct.name);
    setForm((current) => ({ ...current, product: onlyProduct.name }));
  }, [state.products]);

  const ready = product.trim().length > 0;
  const searchText = [
    product.trim(),
    country !== "Qualquer país" ? country : "",
    market ? `for export to ${market}` : "",
  ].filter(Boolean).join(" ");

  const externalSearch = (base: string) =>
    `${base}${encodeURIComponent(searchText)}`;

  const platforms = [
    {
      name: "Alibaba",
      description: "Produtos por grosso e fabricantes internacionais.",
      url: externalSearch("https://www.alibaba.com/trade/search?SearchText="),
    },
    {
      name: "Global Sources",
      description: "Pesquisa de fornecedores e fabricantes internacionais.",
      url: externalSearch("https://www.google.com/search?q=site%3Aglobalsources.com+"),
    },
    {
      name: "Made-in-China",
      description: "Fabricantes e produtos para comércio internacional.",
      url: externalSearch("https://www.google.com/search?q=site%3Amade-in-china.com+"),
    },
  ];

  const comparison = useMemo(() => {
    const groupKey = (quote: (typeof quotes)[number]) => [
      quote.product.trim().toLocaleLowerCase("pt-PT"),
      quote.currency.trim().toUpperCase(),
      quote.minimumOrder,
    ].join("::");

    const unitLandedCost = (quote: (typeof quotes)[number]) =>
      (quote.unitPrice * quote.minimumOrder + quote.shipping + quote.taxes) /
      quote.minimumOrder;

    return [...quotes].sort((a, b) => {
      const groupOrder = groupKey(a).localeCompare(groupKey(b), "pt-PT");
      if (groupOrder !== 0) return groupOrder;
      return unitLandedCost(a) - unitLandedCost(b);
    });
  }, [quotes]);

  const quoteCountries = useMemo(
    () => [...new Set(quotes.map((quote) => quote.country))].sort((a, b) => a.localeCompare(b, "pt-PT")),
    [quotes]
  );
  const quoteCurrencies = useMemo(
    () => [...new Set(quotes.map((quote) => quote.currency.toUpperCase()))].sort(),
    [quotes]
  );

  const filteredComparison = useMemo(() => {
    const term = quoteSearch.trim().toLocaleLowerCase("pt-PT");
    return comparison.filter((quote) => {
      const matchesText = !term ||
        [quote.company, quote.product, quote.country, quote.platform]
          .some((value) => value.toLocaleLowerCase("pt-PT").includes(term));
      const matchesCountry = quoteCountryFilter === "Todos os países" || quote.country === quoteCountryFilter;
      const matchesCurrency = quoteCurrencyFilter === "Todas as moedas" ||
        quote.currency.toUpperCase() === quoteCurrencyFilter;
      return matchesText && matchesCountry && matchesCurrency;
    });
  }, [comparison, quoteSearch, quoteCountryFilter, quoteCurrencyFilter]);

  // Só existe um vencedor quando há pelo menos duas propostas no mesmo grupo.
  const comparisonGroupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const quote of comparison) {
      const key = [
          quote.product.trim().toLocaleLowerCase("pt-PT"),
        quote.currency.trim().toUpperCase(),
        quote.minimumOrder,
      ].join("::");
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [comparison]);

  function addQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const unitPrice = Number(form.unitPrice);
    const minimumOrder = Number(form.minimumOrder);
    const shipping = Number(form.shipping);
    const taxes = Number(form.taxes);

    if (!form.company.trim() || !form.product.trim() ||
        !Number.isFinite(unitPrice) || unitPrice < 0 ||
        !Number.isInteger(minimumOrder) || minimumOrder < 1 ||
        !Number.isFinite(shipping) || shipping < 0 ||
        !Number.isFinite(taxes) || taxes < 0) return;

    const quote = {
      id: editingQuoteId || `quote-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productId: selectedProductId || undefined,
      company: form.company.trim(),
      country: form.country,
      platform: form.platform,
      product: form.product.trim(),
      currency: form.currency,
      unitPrice,
      minimumOrder,
      shipping,
      taxes,
      deliveryEstimate: form.deliveryEstimate.trim(),
      incoterm: form.incoterm.trim(),
      paymentTerms: form.paymentTerms.trim(),
      sourceUrl: form.sourceUrl.trim(),
      notes: form.notes.trim(),
    };

    if (editingQuoteId) {
      updateSupplierQuote(editingQuoteId, quote);
      setEditingQuoteId(null);
      setForm(emptyQuote);
      setSelectedProductId("");
      setProduct("");
      return;
    }

    addSupplierQuote(quote);
    // Mantém o produto para registar várias propostas do mesmo artigo sem voltar a preenchê-lo.
    setForm((current) => ({ ...emptyQuote, product: current.product.trim() }));
  }

  function startEditingQuote(quote: (typeof quotes)[number]) {
    setEditingQuoteId(quote.id);
    setSelectedProductId(quote.productId || "");
    setProduct(quote.product);
    setForm({
      company: quote.company,
      country: quote.country,
      platform: quote.platform,
      product: quote.product,
      currency: quote.currency,
      unitPrice: String(quote.unitPrice),
      minimumOrder: String(quote.minimumOrder),
      shipping: String(quote.shipping),
      taxes: String(quote.taxes),
      deliveryEstimate: quote.deliveryEstimate || "",
      incoterm: quote.incoterm || "",
      paymentTerms: quote.paymentTerms || "",
      sourceUrl: quote.sourceUrl || "",
      notes: quote.notes,
    });
    quoteFormSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startQuoteFromExisting(quote: (typeof quotes)[number]) {
    // Usa a proposta como modelo, sem alterar nem duplicar automaticamente a cotação guardada.
    setEditingQuoteId(null);
    setSelectedProductId(quote.productId || "");
    setProduct(quote.product);
    setForm({
      company: "",
      country: quote.country,
      platform: quote.platform,
      product: quote.product,
      currency: quote.currency,
      unitPrice: String(quote.unitPrice),
      minimumOrder: String(quote.minimumOrder),
      shipping: String(quote.shipping),
      taxes: String(quote.taxes),
      deliveryEstimate: quote.deliveryEstimate || "",
      incoterm: quote.incoterm || "",
      paymentTerms: quote.paymentTerms || "",
      sourceUrl: quote.sourceUrl || "",
      notes: quote.notes,
    });
    quoteFormSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function exportQuotes() {
    if (filteredComparison.length === 0) return;
    const columns = [
      "Fornecedor", "Produto", "País", "Plataforma", "Moeda",
      "Preço unitário", "MOQ", "Transporte", "Impostos / taxas",
      "Custo total estimado", "Custo estimado por unidade",
      "Diferença por unidade vs. menor proposta", "Diferença percentual vs. menor proposta",
      "Menor custo comparável por unidade", "É a proposta mais económica?", "Dados comerciais completos",
      "Prazo de entrega", "Incoterm", "Pagamento", "Link da proposta", "Notas",
    ];
    const escapeCsv = (value: string | number) =>
      '"' + String(value).replace(/"/g, '""') + '"';
    const rows = filteredComparison.map((quote) => {
      const total = quote.unitPrice * quote.minimumOrder + quote.shipping + quote.taxes;
      const perUnit = total / quote.minimumOrder;
      const comparableQuotes = comparison.filter((item) =>
        item.product.trim().toLocaleLowerCase("pt-PT") === quote.product.trim().toLocaleLowerCase("pt-PT") &&
        item.currency.trim().toUpperCase() === quote.currency.trim().toUpperCase() &&
        item.minimumOrder === quote.minimumOrder
      );
      const lowestUnitCost = Math.min(...comparableQuotes.map((item) =>
        (item.unitPrice * item.minimumOrder + item.shipping + item.taxes) / item.minimumOrder
      ));
      const hasComparableQuotes = comparableQuotes.length > 1;
      const difference = hasComparableQuotes ? perUnit - lowestUnitCost : null;
      const percentage = hasComparableQuotes && lowestUnitCost > 0
        ? (difference! / lowestUnitCost) * 100
        : null;
      const commercialFieldsCompleted = [
        quote.deliveryEstimate, quote.incoterm, quote.paymentTerms, quote.sourceUrl,
      ].filter((value) => Boolean(value?.trim())).length;
      return [
        quote.company, quote.product, quote.country, quote.platform, quote.currency,
        quote.unitPrice, quote.minimumOrder, quote.shipping, quote.taxes,
        total.toFixed(2), perUnit.toFixed(2),
        difference === null ? "" : difference.toFixed(2),
        percentage === null ? "" : percentage.toFixed(1) + "%",
        hasComparableQuotes ? lowestUnitCost.toFixed(2) : "",
        hasComparableQuotes && Math.abs(difference!) < 0.000001 ? "Sim" : "Não",
        commercialFieldsCompleted + "/4",
        quote.deliveryEstimate || "", quote.incoterm || "", quote.paymentTerms || "", quote.sourceUrl || "", quote.notes,
      ];
    });
    const csv = "\uFEFF" + [columns, ...rows].map((row) => row.map(escapeCsv).join(";")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "propostas-fornecedores.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }


  async function copyFilteredComparison() {
    if (filteredComparison.length === 0) return;
    const lines = [
      "COMPARAÇÃO DE PROPOSTAS — SUPPLIER AI",
      `Propostas incluídas: ${filteredComparison.length}`,
      "Comparação de custos apenas entre propostas com o mesmo produto, moeda e MOQ.",
      "",
    ];
    for (const quote of filteredComparison) {
      const goods = quote.unitPrice * quote.minimumOrder;
      const total = goods + quote.shipping + quote.taxes;
      const perUnit = total / quote.minimumOrder;
      const comparableQuotes = comparison.filter((item) =>
        item.product.trim().toLocaleLowerCase("pt-PT") === quote.product.trim().toLocaleLowerCase("pt-PT") &&
        item.currency.trim().toUpperCase() === quote.currency.trim().toUpperCase() &&
        item.minimumOrder === quote.minimumOrder
      );
      const lowest = comparableQuotes.length > 1
        ? Math.min(...comparableQuotes.map((item) =>
            (item.unitPrice * item.minimumOrder + item.shipping + item.taxes) / item.minimumOrder
          ))
        : null;
      const difference = lowest === null ? null : perUnit - lowest;
      const percentage = lowest !== null && lowest > 0 && difference !== null
        ? difference / lowest * 100
        : null;
      const result = lowest === null
        ? "Sem comparação com outras propostas"
        : Math.abs(difference ?? 0) < 0.000001
          ? "Menor custo estimado neste grupo"
          : `${money(difference ?? 0, quote.currency)} por unidade acima da menor proposta${percentage === null ? "" : ` (${percentage.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}%)`}`;
      lines.push(
        `Fornecedor: ${quote.company}`,
        `Produto: ${quote.product}`,
        `País / plataforma: ${quote.country} / ${quote.platform}`,
        `Custo total estimado: ${money(total, quote.currency)}`,
        `Custo estimado por unidade: ${money(perUnit, quote.currency)}`,
        `Menor custo comparável por unidade: ${lowest === null ? "Sem comparação" : money(lowest, quote.currency)}`,
        `Resultado: ${result}`,
        `MOQ: ${quote.minimumOrder}`,
        "—",
      );
    }
    lines.push("Nota: os dados são declarados e não foram verificados pelo Autopilot.");
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setComparisonCopied(true);
      window.setTimeout(() => setComparisonCopied(false), 2500);
    } catch {
      setComparisonCopied(false);
      window.alert("Não foi possível copiar automaticamente. Verifica as permissões do navegador e tenta novamente.");
    }
  }

  function printFilteredQuotes() {
    if (filteredComparison.length === 0) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      window.alert("O navegador bloqueou a janela de impressão. Permite pop-ups para este site e tenta novamente.");
      return;
    }

    const escapeHtml = (value: string | number) =>
      String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    const rows = filteredComparison.map((quote) => {
      const total = quote.unitPrice * quote.minimumOrder + quote.shipping + quote.taxes;
      const perUnit = total / quote.minimumOrder;
      const comparableQuotes = comparison.filter((item) =>
        item.product.trim().toLocaleLowerCase("pt-PT") === quote.product.trim().toLocaleLowerCase("pt-PT") &&
        item.currency.trim().toUpperCase() === quote.currency.trim().toUpperCase() &&
        item.minimumOrder === quote.minimumOrder
      );
      const lowestUnitCost = Math.min(...comparableQuotes.map((item) =>
        (item.unitPrice * item.minimumOrder + item.shipping + item.taxes) / item.minimumOrder
      ));
      const difference = perUnit - lowestUnitCost;
      const percentage = lowestUnitCost > 0 ? (difference / lowestUnitCost) * 100 : 0;
      const comparisonLabel = comparableQuotes.length < 2
        ? "Sem comparação"
        : Math.abs(difference) < 0.000001
          ? "Mais económica"
          : `${money(difference, quote.currency)} (+${percentage.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}%) acima`;
      return `<tr>
        <td>${escapeHtml(quote.company)}</td>
        <td>${escapeHtml(quote.product)}</td>
        <td>${escapeHtml(quote.country)}</td>
        <td>${escapeHtml(quote.currency)}</td>
        <td>${escapeHtml(money(quote.unitPrice, quote.currency))}</td>
        <td>${escapeHtml(quote.minimumOrder)}</td>
        <td>${escapeHtml(money(quote.shipping, quote.currency))}</td>
        <td>${escapeHtml(money(quote.taxes, quote.currency))}</td>
        <td>${escapeHtml(money(total, quote.currency))}</td>
        <td>${escapeHtml(money(perUnit, quote.currency))}</td>
        <td>${escapeHtml(comparableQuotes.length > 1 ? money(lowestUnitCost, quote.currency) : "—")}</td>
        <td>${escapeHtml(comparisonLabel)}</td>
      </tr>`;
    }).join("");

    printWindow.document.write(`<!doctype html>
<html lang="pt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Comparação de propostas - Supplier AI</title>
<style>
  body { font-family: Arial, sans-serif; color: #172033; margin: 24px; line-height: 1.4; }
  h1 { margin-bottom: 4px; font-size: 22px; }
  .muted { color: #5b6473; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 9px; }
  th, td { border: 1px solid #d8dee8; padding: 6px; text-align: left; vertical-align: top; }
  th { background: #f3f6fa; }
  .notice { margin-top: 20px; padding: 10px; border: 1px solid #d6a23a; background: #fff9e9; font-size: 11px; }
  @media print { body { margin: 10mm; } }
</style>
</head>
<body>
  <p class="muted">AI BUSINESS AUTOPILOT · SUPPLIER AI</p>
  <h1>Comparação de propostas</h1>
  <p class="muted">Gerado em ${escapeHtml(new Date().toLocaleString("pt-PT"))} · ${filteredComparison.length} proposta(s) incluída(s), respeitando os filtros aplicados.</p>
  <table>
    <thead><tr><th>Fornecedor</th><th>Produto</th><th>País</th><th>Moeda</th><th>Preço/un.</th><th>MOQ</th><th>Transporte</th><th>Impostos</th><th>Total estimado</th><th>Custo/un. estimado</th><th>Menor custo comparável/un.</th><th>Comparação com menor proposta</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <p class="notice"><strong>Importante:</strong> as comparações só são feitas entre propostas com o mesmo produto, moeda e MOQ. Os valores e condições foram registados pelo utilizador e não foram verificados pelo Autopilot. Custos aduaneiros adicionais, qualidade, identidade do fornecedor e condições comerciais devem ser confirmados diretamente.</p>
  <script>window.onload = () => { window.focus(); window.print(); };</script>
</body>
</html>`);
    printWindow.document.close();
  }
  async function copyQuoteSummary(quote: (typeof quotes)[number]) {
    const total = quote.unitPrice * quote.minimumOrder + quote.shipping + quote.taxes;
    const perUnit = total / quote.minimumOrder;
    const comparableQuotes = comparison.filter((item) =>
      item.product.trim().toLocaleLowerCase("pt-PT") === quote.product.trim().toLocaleLowerCase("pt-PT") &&
      item.currency.trim().toUpperCase() === quote.currency.trim().toUpperCase() &&
      item.minimumOrder === quote.minimumOrder
    );
    const lowestUnitCost = comparableQuotes.length > 0
      ? Math.min(...comparableQuotes.map((item) =>
          (item.unitPrice * item.minimumOrder + item.shipping + item.taxes) / item.minimumOrder
        ))
      : null;
    const difference = lowestUnitCost === null ? null : perUnit - lowestUnitCost;
    const percentage = lowestUnitCost !== null && lowestUnitCost > 0 && difference !== null
      ? (difference / lowestUnitCost) * 100
      : null;
    const comparisonSummary = comparableQuotes.length < 2
      ? "Sem comparação — não existem outras propostas com o mesmo produto, moeda e MOQ."
      : difference !== null && Math.abs(difference) < 0.000001
        ? "Esta proposta tem o menor custo estimado neste grupo."
        : `${money(difference ?? 0, quote.currency)} por unidade acima da proposta mais económica${percentage === null ? "." : ` (${percentage.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}%).`}`;
    const summary = [
      `Fornecedor: ${quote.company}`,
      `Produto: ${quote.product}`,
      `País de origem: ${quote.country}`,
      `Plataforma: ${quote.platform}`,
      `Preço unitário: ${money(quote.unitPrice, quote.currency)}`,
      `Quantidade mínima (MOQ): ${quote.minimumOrder}`,
      `Transporte: ${money(quote.shipping, quote.currency)}`,
      `Impostos/taxas: ${money(quote.taxes, quote.currency)}`,
      `Custo total estimado: ${money(total, quote.currency)}`,
      `Custo estimado por unidade: ${money(perUnit, quote.currency)}`,
      `Menor custo comparável por unidade: ${lowestUnitCost === null || comparableQuotes.length < 2 ? "Sem comparação" : money(lowestUnitCost, quote.currency)}`,
      `Resultado da comparação: ${comparisonSummary}`,
      `Prazo declarado: ${quote.deliveryEstimate || "Por preencher"}`,
      `Incoterm: ${quote.incoterm || "Por preencher"}`,
      `Condições de pagamento: ${quote.paymentTerms || "Por preencher"}`,
      `Link da proposta: ${quote.sourceUrl || "Por preencher"}`,
      `Notas: ${quote.notes || "Sem notas"}`,
      "Nota: a comparação considera apenas o mesmo produto, moeda e MOQ. Dados declarados pelo utilizador/fornecedor e ainda não verificados pelo Autopilot.",
    ].join("\\n");

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedQuoteId(quote.id);
    } catch {
      setCopiedQuoteId(null);
      window.alert("Não foi possível copiar automaticamente. Verifica as permissões do navegador e tenta novamente.");
    }
  }
  function printQuoteSummary(quote: (typeof quotes)[number]) {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      window.alert("O navegador bloqueou a janela de impressão. Permite pop-ups para este site e tenta novamente.");
      return;
    }

    const total = quote.unitPrice * quote.minimumOrder + quote.shipping + quote.taxes;
    const perUnit = total / quote.minimumOrder;
    const comparableQuotes = comparison.filter((item) =>
      item.product.trim().toLocaleLowerCase("pt-PT") === quote.product.trim().toLocaleLowerCase("pt-PT") &&
      item.currency.trim().toUpperCase() === quote.currency.trim().toUpperCase() &&
      item.minimumOrder === quote.minimumOrder
    );
    const lowestUnitCost = Math.min(...comparableQuotes.map((item) =>
      (item.unitPrice * item.minimumOrder + item.shipping + item.taxes) / item.minimumOrder
    ));
    const comparisonStatus = comparableQuotes.length < 2
      ? "Sem comparação — não existem outras propostas com o mesmo produto, moeda e MOQ."
      : Math.abs(perUnit - lowestUnitCost) < 0.000001
        ? "Esta é a proposta com menor custo estimado neste grupo."
        : money(perUnit - lowestUnitCost, quote.currency) + " por unidade acima da proposta mais económica (" +
          ((perUnit - lowestUnitCost) / lowestUnitCost * 100).toLocaleString("pt-PT", { maximumFractionDigits: 1 }) + "%).";
    const escapeHtml = (value: string) =>
      value.replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    const row = (label: string, value: string) =>
      `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value || "Por preencher")}</td></tr>`;
    const safeSourceUrl = quote.sourceUrl || "";
    const sourceLink = /^https?:\/\//i.test(safeSourceUrl)
      ? `<p><strong>Link da proposta:</strong> <a href="${escapeHtml(safeSourceUrl)}">${escapeHtml(safeSourceUrl)}</a></p>`
      : "";

    printWindow.document.write(`<!doctype html>
<html lang="pt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Proposta - ${escapeHtml(quote.company)}</title>
<style>
  body { font-family: Arial, sans-serif; color: #172033; margin: 36px; line-height: 1.45; }
  h1 { margin-bottom: 4px; font-size: 24px; }
  .muted { color: #5b6473; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; margin: 22px 0; }
  th, td { border: 1px solid #d8dee8; padding: 10px; text-align: left; vertical-align: top; }
  th { width: 38%; background: #f3f6fa; }
  .total { font-size: 18px; font-weight: bold; }
  .notice { margin-top: 24px; padding: 12px; border: 1px solid #d6a23a; background: #fff9e9; font-size: 12px; }
  @media print { body { margin: 16mm; } a { color: #172033; } }
</style>
</head>
<body>
  <p class="muted">AI BUSINESS AUTOPILOT · SUPPLIER AI</p>
  <h1>Resumo da proposta</h1>
  <p class="muted">Gerado em ${escapeHtml(new Date().toLocaleString("pt-PT"))}</p>
  <table>
    ${row("Fornecedor", quote.company)}
    ${row("Produto", quote.product)}
    ${row("País de origem", quote.country)}
    ${row("Plataforma", quote.platform)}
    ${row("Moeda", quote.currency)}
    ${row("Preço por unidade", money(quote.unitPrice, quote.currency))}
    ${row("Quantidade mínima (MOQ)", String(quote.minimumOrder))}
    ${row("Custo dos produtos", money(quote.unitPrice * quote.minimumOrder, quote.currency))}
    ${row("Transporte", money(quote.shipping, quote.currency))}
    ${row("Impostos / taxas", money(quote.taxes, quote.currency))}
    ${row("Custo total estimado", money(total, quote.currency))}
    ${row("Custo estimado por unidade", money(perUnit, quote.currency))}
    ${row("Menor custo comparável por unidade", comparableQuotes.length > 1 ? money(lowestUnitCost, quote.currency) : "Sem comparação")}
    ${row("Resultado da comparação", comparisonStatus)}
    ${row("Prazo de entrega declarado", quote.deliveryEstimate || "")}
    ${row("Incoterm declarado", quote.incoterm || "")}
    ${row("Condições de pagamento", quote.paymentTerms || "")}
    ${row("Notas", quote.notes || "Sem notas")}
  </table>
  ${sourceLink}
  <p class="notice"><strong>Importante:</strong> esta proposta contém valores e condições registados pelo utilizador. O Autopilot não verificou a identidade do fornecedor, a autenticidade da proposta, a qualidade do produto, os prazos, os custos aduaneiros nem as condições comerciais.</p>
  <script>window.onload = () => { window.focus(); window.print(); };</script>
</body>
</html>`);
    printWindow.document.close();
  }

  function cancelEditingQuote() {
    setEditingQuoteId(null);
    setForm(emptyQuote);
    setSelectedProductId("");
    setProduct("");
  }

  return (
    <main className="min-h-screen bg-slate-950 p-4 text-white sm:p-8">
      <div className="mx-auto max-w-5xl space-y-7">
        <header className="flex items-center gap-3">
          <div className="rounded-2xl bg-cyan-500/15 p-3 text-cyan-300">
            <Globe size={30} />
          </div>
          <div>
            <p className="text-sm text-cyan-300">AI BUSINESS AUTOPILOT</p>
            <h1 className="text-3xl font-bold">Supplier AI</h1>
            <p className="mt-1 text-sm text-slate-400">
              Pesquisa e compara propostas de fornecedores.
            </p>
          </div>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-7">
          <h2 className="text-xl font-semibold">Encontrar fornecedores</h2>
          <p className="mt-2 text-sm text-slate-400">
            Seleciona um produto do Research AI para reutilizar o seu nome, ou escreve uma pesquisa independente.
          </p>

          <div className="mt-5">
            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Importar produto do Research AI</span>
              <select
                value={selectedProductId}
                disabled={state.products.length === 0}
                onChange={(event) => {
                  const id = event.target.value;
                  const selected = state.products.find((item) => item.id === id);
                  setSelectedProductId(id);
                  if (selected) {
                    setProduct(selected.name);
                    setForm((current) => ({ ...current, product: selected.name }));
                  }
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">
                  {state.products.length > 0
                    ? "Selecionar produto existente..."
                    : "Nenhum produto disponível no Autopilot"}
                </option>
                {state.products.map((item) => (
                  <option key={item.id} value={item.id}>{item.name} — {item.market}</option>
                ))}
              </select>
            </label>
            {state.products.length === 0 ? (
              <p className="mt-2 text-xs text-amber-300">
                Ainda não recebemos produtos guardados. Volta ao Research AI, adiciona um produto e aguarda a confirmação de gravação antes de regressar.
                <a href="/research" className="ml-1 text-cyan-300 underline">Abrir Research AI</a>
              </p>
            ) : (
              <p className="mt-2 text-xs text-emerald-300">
                {state.products.length === 1
                  ? "O único produto disponível foi selecionado automaticamente e está ligado à futura cotação."
                  : `${state.products.length} produto(s) disponível(is). Seleciona um para preencher o nome e ligar a futura cotação.`}
              </p>
            )}
            {selectedProductId && (
              <span className="mt-2 block text-xs text-emerald-300">
                Produto ligado ao Research AI. Confirma especificações e custos com o fornecedor.
              </span>
            )}
          </div>

          <form className="mt-5 space-y-4" onSubmit={(event) => event.preventDefault()}>
            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Produto que pretendes comprar</span>
              <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3">
                <Search size={18} className="text-slate-400" />
                <input
                  value={product}
                  onChange={(event) => {
                    setProduct(event.target.value);
                    setSelectedProductId("");
                    setForm((current) => ({ ...current, product: event.target.value }));
                  }}
                  placeholder="Ex.: organizadores inteligentes para casa"
                  className="w-full bg-transparent py-3 outline-none"
                />
              </div>
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">País de origem pretendido</span>
                <select value={country} onChange={(event) => setCountry(event.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3">
                  {["Qualquer país", "China", "Moçambique", "África do Sul", "Brasil", "Portugal", "Índia", "Turquia", "Alemanha", "Estados Unidos"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Mercado onde pretendes vender</span>
                <select value={market} onChange={(event) => setMarket(event.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3">
                  {["Moçambique", "Brasil", "Portugal", "África do Sul", "Europa", "Estados Unidos", "Global"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
            </div>
          </form>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Pesquisar nas plataformas</h2>
          {!ready && <p className="text-sm text-amber-300">Escreve primeiro o nome de um produto.</p>}
          {platforms.map((platform) => (
            <article key={platform.name} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-semibold">{platform.name}</h3>
                <p className="mt-1 text-sm text-slate-400">{platform.description}</p>
              </div>
              <a href={ready ? platform.url : undefined} target="_blank" rel="noopener noreferrer"
                aria-disabled={!ready} onClick={(event) => { if (!ready) event.preventDefault(); }}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${ready ? "bg-cyan-500 text-slate-950 hover:bg-cyan-400" : "cursor-not-allowed bg-slate-800 text-slate-500"}`}>
                Pesquisar <ExternalLink size={16} />
              </a>
            </article>
          ))}
        </section>

        <section ref={quoteFormSectionRef} className="scroll-mt-6 rounded-2xl border border-cyan-500/25 bg-slate-900 p-5 sm:p-7">
          <div className="flex items-center gap-2">
            <ClipboardList className="text-cyan-300" size={22} />
            <h2 className="text-xl font-semibold">{editingQuoteId ? "Editar proposta" : "Registar proposta para comparação"}</h2>
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Introduz os valores que recebeste diretamente do fornecedor. O Autopilot não recolhe nem confirma estes dados.
          </p>

          <form onSubmit={addQuote} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Nome da empresa fornecedora</span>
                <input required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })}
                  placeholder="Nome indicado pelo fornecedor" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3" />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Produto / modelo cotado</span>
                <input
                  required
                  value={form.product}
                  onChange={(e) => {
                    const nextProduct = e.target.value;
                    setForm((current) => ({ ...current, product: nextProduct }));
                    const linkedProduct = state.products.find((item) => item.id === selectedProductId);
                    if (
                      linkedProduct &&
                      nextProduct.trim().toLocaleLowerCase("pt-PT") !==
                        linkedProduct.name.trim().toLocaleLowerCase("pt-PT")
                    ) {
                      setSelectedProductId("");
                    }
                  }}
                  placeholder="Produto e especificação"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">País de origem</span>
                <select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3">
                  {["China", "Moçambique", "África do Sul", "Brasil", "Portugal", "Índia", "Turquia", "Alemanha", "Estados Unidos", "Outro / não confirmado"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Plataforma de origem</span>
                <select value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3">
                  {["Alibaba", "Global Sources", "Made-in-China", "Contacto direto", "Outra"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Preço por unidade</span>
                <input required type="number" min="0" step="0.01" value={form.unitPrice}
                  onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} placeholder="Ex.: 4.50"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3" />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Moeda dos valores</span>
                <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3">
                  {["USD", "EUR", "MZN", "ZAR", "CNY"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Quantidade mínima (MOQ)</span>
                <input required type="number" min="1" step="1" value={form.minimumOrder}
                  onChange={(e) => setForm({ ...form, minimumOrder: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3" />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Transporte total estimado</span>
                <input required type="number" min="0" step="0.01" value={form.shipping}
                  onChange={(e) => setForm({ ...form, shipping: e.target.value })} placeholder="0"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3" />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Impostos / taxas estimados</span>
                <input required type="number" min="0" step="0.01" value={form.taxes}
                  onChange={(e) => setForm({ ...form, taxes: e.target.value })} placeholder="0"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3" />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Prazo de entrega declarado</span>
                <input value={form.deliveryEstimate} onChange={(e) => setForm({ ...form, deliveryEstimate: e.target.value })}
                  placeholder="Ex.: 15–25 dias" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3" />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Incoterm</span>
                <select value={form.incoterm} onChange={(e) => setForm({ ...form, incoterm: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3">
                  <option value="">Não informado</option>
                  {["EXW", "FCA", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DDP"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm text-slate-300">Condições de pagamento</span>
                <input value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                  placeholder="Ex.: 30% sinal / 70% antes do envio" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3" />
              </label>
            </div>
            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Link da proposta / página do fornecedor (opcional)</span>
              <input type="url" value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                placeholder="https://..." className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3" />
              <span className="mt-1 block text-xs text-slate-500">Guarda o endereço da página ou documento online onde recebeste esta proposta.</span>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Notas (certificados, prazo, condições, etc.)</span>
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={3} placeholder="Regista o que o fornecedor declarou e o que ainda falta confirmar."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3" />
            </label>
            {quotePreview && (
              <div className="rounded-xl border border-cyan-500/30 bg-slate-950 p-4" aria-live="polite">
                <h3 className="font-semibold text-cyan-300">Pré-visualização do custo</h3>
                <p className="mt-1 text-xs text-slate-400">Estimativa calculada automaticamente com os valores que introduziste.</p>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div><p className="text-slate-400">Produtos</p><p className="mt-1 font-semibold">{money(quotePreview.goods, form.currency)}</p></div>
                  <div><p className="text-slate-400">Transporte</p><p className="mt-1 font-semibold">{money(quotePreview.shipping, form.currency)}</p></div>
                  <div><p className="text-slate-400">Impostos / taxas</p><p className="mt-1 font-semibold">{money(quotePreview.taxes, form.currency)}</p></div>
                  <div><p className="text-slate-400">Total estimado</p><p className="mt-1 font-semibold text-cyan-300">{money(quotePreview.total, form.currency)}</p></div>
                </div>
                <p className="mt-3 text-sm text-slate-300">Custo estimado por unidade: <strong>{money(quotePreview.perUnit, form.currency)}</strong></p>
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 font-semibold text-slate-950 hover:bg-cyan-400">
                <Plus size={18} /> {editingQuoteId ? "Guardar alterações" : "Adicionar à comparação"}
              </button>
              {editingQuoteId && (
                <button type="button" onClick={cancelEditingQuote} className="rounded-xl border border-slate-700 px-5 py-3 font-semibold text-slate-200 hover:bg-slate-800">
                  Cancelar edição
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="text-cyan-300" size={22} />
            <h2 className="text-xl font-semibold">Comparação de propostas</h2>
          </div>
          {comparison.length > 0 && (
            <div className="space-y-2">
              <label htmlFor="quote-search" className="block text-sm text-slate-300">Pesquisar propostas guardadas</label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3">
                <Search size={18} className="text-slate-400" />
                <input
                  id="quote-search"
                  type="search"
                  value={quoteSearch}
                  onChange={(event) => setQuoteSearch(event.target.value)}
                  placeholder="Fornecedor, produto, país ou plataforma..."
                  className="w-full bg-transparent py-3 outline-none"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm text-slate-300">
                  <span className="mb-2 block">Filtrar por país de origem</span>
                  <select
                    value={quoteCountryFilter}
                    onChange={(event) => setQuoteCountryFilter(event.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-3"
                  >
                    <option>Todos os países</option>
                    {quoteCountries.map((item) => <option key={item}>{item}</option>)}
                  </select>