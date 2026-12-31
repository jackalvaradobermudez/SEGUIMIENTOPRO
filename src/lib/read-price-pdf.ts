import { parsePricePage, type ParsedPage, type PdfText } from '@/lib/price-list-pdf'

/** Abre un PDF en el navegador y devuelve los textos de cada página. El archivo no sale del computador. */
export async function readPdfTexts(file: File): Promise<PdfText[][]> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 })
  try {
    const document = await task.promise
    const pages: PdfText[][] = []
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number)
      const { height } = page.getViewport({ scale: 1 })
      const { items } = await page.getTextContent()
      pages.push(
        items.flatMap((item) =>
          'str' in item ? [{ text: item.str, x: item.transform[4], y: height - item.transform[5], width: item.width }] : [],
        ),
      )
    }
    return pages
  } finally {
    await task.destroy()
  }
}

/** Lee los productos de una lista de precios. */
export async function readPricePdf(file: File): Promise<ParsedPage[]> {
  return (await readPdfTexts(file)).map(parsePricePage)
}
