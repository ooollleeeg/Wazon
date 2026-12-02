import { useState } from 'react';
import { createReportWorkbook } from '../../utils/reportExport.js';
import './ExcelExportButton.css';

interface ExportColumn {
  path: string;
  label: string;
  header: string;
}

interface ExcelExportButtonProps {
  columns: ExportColumn[];
  records: Record<string, unknown>[];
  fileName: string;
  disabled?: boolean;
}

export default function ExcelExportButton({
  columns,
  records,
  fileName,
  disabled = false,
}: ExcelExportButtonProps) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const handleExport = async () => {
    if (disabled || records.length === 0) return;
    setExporting(true);
    setError('');
    try {
      const blob = await createReportWorkbook(columns, records);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeFileName = fileName.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-');
      link.href = url;
      link.download = `${safeFileName || 'Звіт'}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (exportError) {
      console.error('Помилка експорту звіту:', exportError);
      setError('Не вдалося створити файл Excel. Спробуйте ще раз.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className='excel-export-control'>
      <button
        type='button'
        className='excel-export-button'
        onClick={handleExport}
        disabled={disabled || records.length === 0 || exporting}
      >
        {exporting ? 'Створюємо файл…' : 'Завантажити Excel'}
      </button>
      {error && <span className='excel-export-error' role='alert'>{error}</span>}
    </div>
  );
}
