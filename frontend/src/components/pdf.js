// Turns a part of the page (an HTML element) into a PDF file and downloads it.
// Example: downloadPdf(document.getElementById('task-pdf'), 'my-task.pdf')
export async function downloadPdf(element, fileName) {
  // The PDF library is big, so it is loaded only when a file is downloaded.
  const html2pdf = (await import('html2pdf.js')).default

  await html2pdf()
    .set({
      margin: [12, 12, 14, 12],
      filename: fileName,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'], avoid: ['.pdf-avoid'] },
    })
    .from(element)
    .save()
}

// "Build a Laravel API" -> "build-a-laravel-api"
export function fileNameFrom(text) {
  return String(text || 'file')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}
